/*
 * Tutto – die App: Startseite, Lobby, und was um den Spieltisch herum passiert (js/spieltisch.js zeigt ihn).
 *
 * Auf dem Handy liegt (localStorage):
 *   tutto.ich       {id, name} – die Kennung gibt sich das Handy einmal selbst
 *   tutto.tisch     {code} – der Online-Tisch, an dem man zuletzt saß
 *   tutto.ort       'start' | 'tisch' | 'training' – wohin die App nach dem Neuladen zurückgeht
 *   tutto.einst     {tempo, vib}
 *   tutto.training  das angefangene Trainingsspiel, tutto.coach sein Verlauf und die Bilanz
 *   tutto.app       'installiert' | 'spaeter' – ob die Startseite das Installieren noch anbietet
 */
import { $, toast, oeffne, schliesse, TEST } from './dom.js';
import { tisch } from './spieltisch.js';
import { OnlineSitzung, TrainingSitzung } from './sitzung.js';
import { server, neuerCode, neueKennung, codeAus, einladung, Netzfehler } from './netz.js';
import { saubererName, chefPlatz } from './tisch.js';
import { MAX_PLAETZE, MIN_PLAETZE, setzeZufall } from './spiel.js';

/** Dieselbe Fassung steht als VERSION in sw.js (tests/test-app.mjs vergleicht beide). */
export const FASSUNG = 't2';

const speicher = {
  lies(key) { try { const t = localStorage.getItem(key); return t ? JSON.parse(t) : null; } catch { return null; } },
  schreib(key, wert) { try { localStorage.setItem(key, JSON.stringify(wert)); } catch { /* ohne Speicher geht es auch */ } },
  weg(key) { try { localStorage.removeItem(key); } catch { /* nichts wegzuräumen */ } },
};

const gemerkt = speicher.lies('tutto.ich');
const ich = gemerkt && /^[a-z0-9]{8,40}$/.test(gemerkt.id || '') ? { id: gemerkt.id, name: saubererName(gemerkt.name) } : { id: neueKennung(), name: '' };
speicher.schreib('tutto.ich', ich);
const einst = Object.assign({ tempo: 'normal', vib: 'an' }, speicher.lies('tutto.einst'));

let S = null;                 // die laufende Sitzung
let ansicht = 'start';
let eingeladen = '';          // Code aus einer Einladung, solange der Name noch fehlt
let umbenennen = false;
let setztSich = 0;            // > 0: Die App nimmt gerade von selbst Platz (der Name ist bekannt)

// ---------- Ansichten ----------

function zeigeAnsicht(name) {
  ansicht = name;
  for (const a of ['start', 'lobby', 'spiel']) $(`s-${a}`).hidden = a !== name;
  renderInstallieren();
  window.scrollTo(0, 0);
  wachBleiben();
}

function meldung(text) {
  const el = $('start-meldung');
  el.hidden = !text;
  el.textContent = text || '';
}

function merkeName(wert) {
  ich.name = saubererName(wert);
  speicher.schreib('tutto.ich', ich);
  if (ich.name) speicherBehalten();
  return ich.name;
}

/** Den Browser bitten, den Speicher dieser App nicht von sich aus zu leeren. Installierte Apps bekommen das ohne Rückfrage. */
function speicherBehalten() {
  // Firefox fragt dafür den Nutzer – das wäre hier nur eine Störung.
  if (!navigator.storage || !navigator.storage.persist || /Firefox/.test(navigator.userAgent)) return;
  navigator.storage.persist().catch(() => {});
}

/** Der Name steht fest: als Zeile zeigen statt als leeres Feld – man sieht, dass er gemerkt ist. */
function renderName(bearbeiten) {
  const fest = !!ich.name && !bearbeiten;
  $('name-zeile').hidden = !fest;
  $('name-feld').hidden = fest;
  $('name-anzeige').textContent = ich.name;
  if (document.activeElement !== $('name')) $('name').value = ich.name;
}

function renderStart() {
  renderName(false);
  renderInstallieren();
  const t = speicher.lies('tutto.tisch');
  $('start-zurueck').hidden = !(t && t.code) && !eingeladen;
  $('start-zurueck-titel').textContent = eingeladen ? 'Du bist eingeladen' : 'Dein Tisch läuft noch';
  $('start-zurueck-text').textContent = eingeladen ? 'Trag unten deinen Namen ein, dann geht es an den Tisch.' : 'Du kannst jederzeit zurück an den Tisch.';
  $('start-zurueck-knopf').textContent = eingeladen ? 'An den Tisch' : 'Zurück an den Tisch';
  $('start-vergessen').hidden = !!eingeladen;
  const tr = speicher.lies('tutto.training');
  $('training-knopf').textContent = tr && tr.stand && tr.stand.phase === 'spiel' && tr.stand.spiel && tr.stand.spiel.zugNr > 1 ? 'Training fortsetzen' : 'Training starten';
  $('fassung').textContent = `Fassung ${FASSUNG}.`;
}

function zurStartseite() {
  beendeSitzung();
  speicher.schreib('tutto.ort', 'start');
  schliesse();
  zeigeAnsicht('start');
  renderStart();
}

function beendeSitzung() {
  if (!S) return;
  S.ende();
  S = null;
  tisch.verbirg();
}

// ---------- Sitzungen ----------

const H = {
  einst,
  merke: () => speicher.schreib('tutto.einst', einst),
  speicher,
  ich: () => ich,
  teilen,
  zurStartseite,
  verlassen,
};

function zeigeNachStand() {
  if (!S || !S.stand) return;
  if (S.stand.phase === 'lobby') {
    if (ansicht !== 'lobby') { tisch.verbirg(); schliesse(); umbenennen = false; zeigeAnsicht('lobby'); }
    renderLobby();
  } else if (ansicht !== 'spiel') {
    zeigeAnsicht('spiel');
    tisch.zeige(S, H);
  }
}

function verdrahte(s) {
  s.an('stand', () => {
    if (S !== s) return;
    const vorher = ansicht;
    zeigeNachStand();
    if (ansicht === 'spiel' && vorher === 'spiel') tisch.stand();
  });
  s.an('bilder', (bilder, info) => { if (S === s && ansicht === 'spiel') tisch.bilder(bilder, info); });
  s.an('sprung', () => { if (S === s && ansicht === 'spiel') tisch.sprung(); });
  s.an('anwesend', () => {
    if (S !== s) return;
    if (ansicht === 'lobby') renderLobby(); else if (ansicht === 'spiel') tisch.anwesend();
  });
  s.an('status', (st) => {
    if (S !== s) return;
    if (st === 'weg') speicher.weg('tutto.tisch');
    if (st === 'veraltet') neueFassungHolen();
    if (ansicht === 'lobby') renderLobby(); else if (ansicht === 'spiel') tisch.status();
  });
}

/**
 * An einen Online-Tisch gehen (neu: ihn erst aufmachen). Wer einen Namen hat, wird dabei nicht gefragt – auch
 * nicht für den Augenblick, in dem die Lobby schon steht und der Platz noch unterwegs ist.
 */
async function anTisch(code, neu) {
  if (ich.name) setztSich++;
  const mitNamen = !!ich.name;
  try { await geheAnTisch(code, neu); } finally {
    if (mitNamen) setztSich--;
    if (S && ansicht === 'lobby') renderLobby();
  }
}

async function geheAnTisch(code, neu) {
  beendeSitzung();
  meldung('');
  const s = new OnlineSitzung({ code, ich, server, tempo: TEST && TEST.takt ? TEST.takt : 1 });
  S = s;
  verdrahte(s);
  try {
    if (neu) await s.oeffneNeu();
    else if (!(await s.oeffne())) {
      beendeSitzung();
      speicher.weg('tutto.tisch');
      zurStartseite();
      meldung('Diesen Tisch gibt es nicht mehr. Mach einen neuen auf oder lass dir eine neue Einladung schicken.');
      return;
    }
  } catch (e) {
    beendeSitzung();
    zeigeAnsicht('start');
    renderStart();
    meldung(e instanceof Netzfehler ? 'Keine Verbindung zum Server. Zusammen spielen geht nur mit Internet, das Training auch ohne.' : `Das hat nicht geklappt: ${e.message}`);
    return;
  }
  if (S !== s) return;
  if (s.status === 'veraltet' || !s.stand) {
    beendeSitzung();
    zeigeAnsicht('start');
    renderStart();
    meldung('An diesem Tisch läuft eine neuere Fassung der App. Lade die Seite einmal neu.');
    neueFassungHolen();
    return;
  }
  speicher.schreib('tutto.tisch', { code });
  speicher.schreib('tutto.ort', 'tisch');
  if (!history.state || !history.state.tutto) history.pushState({ tutto: 'tisch' }, '');
  // Wer mit Namen in die Lobby kommt, sitzt gleich mit am Tisch.
  if (s.stand.phase === 'lobby' && s.lage.platz < 0 && ich.name) {
    try { await s.tu({ art: 'beitreten', name: ich.name }); } catch (e) { toast(e.message); }
  }
  if (S === s) zeigeNachStand();
}

function starteTraining() {
  beendeSitzung();
  meldung('');
  const s = new TrainingSitzung({
    ich: { id: ich.id, name: 'Du' },
    speicher: { lies: () => speicher.lies('tutto.training'), schreib: (d) => speicher.schreib('tutto.training', d) },
  });
  S = s;
  verdrahte(s);
  speicher.schreib('tutto.ort', 'training');
  if (!history.state || !history.state.tutto) history.pushState({ tutto: 'training' }, '');
  zeigeAnsicht('spiel');
  tisch.zeige(s, H);
  s.start();
}

async function verlassen() {
  const s = S;
  if (s && s.art === 'online' && s.stand && s.lage.platz >= 0) {
    // Kurz versuchen, den Platz freizugeben; ohne Netz geht es auch so zurück.
    await Promise.race([s.tu({ art: 'verlassen' }).catch(() => {}), new Promise((r) => setTimeout(r, 2500))]);
  }
  speicher.weg('tutto.tisch');
  zurStartseite();
}

async function teilen(linkEl) {
  if (!S || S.art !== 'online') return;
  const url = einladung(S.code, location.href);
  if (linkEl) { linkEl.hidden = false; linkEl.textContent = url; }
  if (navigator.share) {
    try { await navigator.share({ title: 'Tutto', text: 'Komm an meinen Tutto-Tisch:', url }); return; } catch (e) {
      if (e && e.name === 'AbortError') return;
    }
  }
  try { await navigator.clipboard.writeText(url); toast('Einladung kopiert. Füg sie in eine Nachricht ein.'); } catch { toast('Schick den Link, der jetzt unter dem Knopf steht.'); }
}

// ---------- Lobby ----------

function renderLobby() {
  if (!S || !S.stand) return;
  const st = S.stand, l = S.lage, n = st.plaetze.length, chef = chefPlatz(st);
  const chefName = chef >= 0 ? st.plaetze[chef].name : '';
  $('lobby-titel').textContent = l.chef ? 'Dein Tisch' : (chefName ? `Tisch von ${chefName}` : 'Der Tisch');
  const band = $('lobby-band');
  const bandText = { offline: 'Keine Verbindung. Ich versuche es weiter.', einrichtung: 'Der Server ist gerade nicht bereit. Ich versuche es weiter.', weg: 'Diesen Tisch gibt es nicht mehr.', veraltet: 'Am Tisch läuft eine neuere Fassung der App. Lade die Seite neu.' }[S.status] || '';
  band.hidden = !bandText;
  band.textContent = bandText;

  const sitzt = l.platz >= 0;
  const kommt = !sitzt && setztSich > 0;        // der eigene Platz ist gerade unterwegs
  $('lobby-beitreten').hidden = (sitzt && !umbenennen) || kommt;
  $('lobby-beitreten').querySelector('h2').textContent = sitzt ? 'Dein Name' : 'Setz dich dazu';
  $('lobby-beitreten-form').querySelector('button').textContent = sitzt ? 'Speichern' : 'Mitspielen';
  if (document.activeElement !== $('lobby-name')) $('lobby-name').value = sitzt ? st.plaetze[l.platz].name : ich.name;

  const liste = $('lobby-plaetze');
  liste.textContent = '';
  st.plaetze.forEach((p, i) => {
    const li = document.createElement('li');
    const weg = p.art === 'mensch' && !S.istDa(p.id);
    li.dataset.weg = String(weg);
    li.innerHTML = '<i class="punkt"></i><span class="wer"><b></b><small></small></span>';
    li.querySelector('.punkt').style.setProperty('--farbe', `var(--p${i})`);
    li.querySelector('b').textContent = p.name;
    const info = [];
    if (i === l.platz) info.push('du');
    if (p.chef) info.push('Gastgeber');
    if (p.art === 'bot') info.push('Bot');
    else if (weg) info.push('gerade nicht da');
    if (p.siege) info.push(`${p.siege} ${p.siege === 1 ? 'Sieg' : 'Siege'}`);
    li.querySelector('small').textContent = info.join(' · ');
    const k = document.createElement('button');
    k.type = 'button'; k.className = 'textknopf';
    if (i === l.platz) { k.textContent = 'Umbenennen'; k.dataset.was = 'umbenennen'; li.appendChild(k); } else if (l.chef) { k.textContent = 'Entfernen'; k.dataset.was = 'entfernen'; k.dataset.platz = String(i); li.appendChild(k); }
    liste.appendChild(li);
  });
  if (n < MAX_PLAETZE) {
    const li = document.createElement('li');
    li.innerHTML = '<span class="leer"></span>';
    li.querySelector('.leer').textContent = n === MAX_PLAETZE - 1 ? 'Noch ein Platz frei.' : `Noch ${MAX_PLAETZE - n} Plätze frei.`;
    liste.appendChild(li);
  }
  $('lobby-bot').hidden = !l.chef;
  $('lobby-bot').disabled = n >= MAX_PLAETZE;
  $('lobby-start').hidden = !l.chef;
  $('lobby-start').disabled = n < MIN_PLAETZE;
  let hinweis = '';
  if (l.chef) hinweis = n < MIN_PLAETZE ? 'Zu zweit geht es los: Lade jemanden ein oder setz einen Bot dazu.' : 'Wer anfängt, wird ausgelost.';
  else if (sitzt) hinweis = chefName ? `Gleich geht es los: ${chefName} startet das Spiel.` : 'Der Gastgeber ist nicht mehr am Tisch.';
  else if (kommt) hinweis = 'Einen Moment, du setzt dich an den Tisch.';
  $('lobby-hinweis').textContent = hinweis;
  $('lobby-verlassen').hidden = !sitzt;
}

const lobbyTu = (a) => S.tu(a).catch((e) => toast(e.message));

$('lobby-plaetze').addEventListener('click', (ev) => {
  const k = ev.target.closest('[data-was]');
  if (!k || !S) return;
  if (k.dataset.was === 'entfernen') lobbyTu({ art: 'entfernen', platz: Number(k.dataset.platz) });
  else { umbenennen = !umbenennen; renderLobby(); if (umbenennen) $('lobby-name').focus(); }
});
$('lobby-beitreten-form').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  if (!S) return;
  const name = merkeName($('lobby-name').value);
  if (!name) { toast('Bitte gib einen Namen ein.'); $('lobby-name').focus(); return; }
  $('lobby-name').blur();
  umbenennen = false;
  await lobbyTu({ art: S.lage.platz >= 0 ? 'name' : 'beitreten', name });
  if (S && ansicht === 'lobby') renderLobby();
});
$('lobby-einladen').addEventListener('click', () => teilen($('lobby-link')));
$('lobby-bot').addEventListener('click', () => lobbyTu({ art: 'bot' }));
$('lobby-start').addEventListener('click', () => lobbyTu({ art: 'start' }));
$('lobby-verlassen').addEventListener('click', verlassen);
$('lobby-zurueck').addEventListener('click', zurStartseite);

// ---------- Startseite ----------

// Schon beim Tippen merken: Wer danach gleich auf eine Einladung tippt, soll nicht noch einmal gefragt werden.
$('name').addEventListener('input', () => { merkeName($('name').value); });
$('name').addEventListener('change', () => { $('name').value = merkeName($('name').value); });
// Das Feld bleibt stehen, bis die Startseite das nächste Mal gezeichnet wird: Würde es beim Verlassen sofort
// zur Zeile, rutschte der Knopf darunter genau in dem Moment weg, in dem man ihn antippt.
$('name').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') $('name').blur(); });
$('name-aendern').addEventListener('click', () => { renderName(true); $('name').focus(); $('name').select(); });
function nameOderBitte() {
  const name = merkeName($('name').value);
  if (!name) { meldung('Trag erst deinen Namen ein – so sehen dich die anderen am Tisch.'); $('name').focus(); }
  return name;
}
$('tisch-neu').addEventListener('click', () => { if (nameOderBitte()) anTisch(neuerCode(), true); });
$('tisch-code-knopf').addEventListener('click', () => {
  const form = $('tisch-code-form');
  form.hidden = !form.hidden;
  $('tisch-code-knopf').setAttribute('aria-expanded', String(!form.hidden));
  if (!form.hidden) $('tisch-code').focus();
});
$('tisch-code-form').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const code = codeAus($('tisch-code').value);
  if (!code) { meldung('Das ist keine Einladung. Füg den ganzen Link ein, den du bekommen hast.'); return; }
  if (nameOderBitte()) { $('tisch-code').value = ''; anTisch(code, false); }
});
$('start-zurueck-knopf').addEventListener('click', () => {
  if (eingeladen) {
    if (!nameOderBitte()) return;
    const code = eingeladen;
    eingeladen = '';
    anTisch(code, false);
    return;
  }
  const t = speicher.lies('tutto.tisch');
  if (t && t.code) anTisch(t.code, false);
});
$('start-vergessen').addEventListener('click', () => { speicher.weg('tutto.tisch'); renderStart(); });
$('training-knopf').addEventListener('click', starteTraining);

/**
 * Eine Einladung steht hinter dem # der Adresse (…#tisch=abcd-efgh-jkmn). Sie wird gleich herausgenommen, damit
 * sie nicht liegen bleibt. #training kommt vom Kurzbefehl am App-Symbol (langer Druck) und startet das Training.
 */
function einladungAusAdresse() {
  if (location.hash === '#training') {
    history.replaceState(history.state, '', location.pathname + location.search);
    starteTraining();
    return true;
  }
  const code = /tisch=/.test(location.hash) ? codeAus(location.hash) : '';
  if (!code) return false;
  history.replaceState(history.state, '', location.pathname + location.search);
  if (ich.name) anTisch(code, false);
  else { beendeSitzung(); eingeladen = code; zeigeAnsicht('start'); renderStart(); $('name').focus(); }
  return true;
}
window.addEventListener('hashchange', einladungAusAdresse);
window.addEventListener('popstate', () => { if (ansicht !== 'start') zurStartseite(); });

// ---------- Rund ums Gerät ----------

/** Solange ein Tisch offen ist, bleibt der Bildschirm an – das Handy liegt beim Spielen ja nur da. */
let wachSperre = null;
async function wachBleiben() {
  const soll = ansicht !== 'start' && !document.hidden;
  try {
    if (soll && !wachSperre && navigator.wakeLock) {
      wachSperre = await navigator.wakeLock.request('screen');
      wachSperre.addEventListener('release', () => { wachSperre = null; });
    } else if (!soll && wachSperre) { const w = wachSperre; wachSperre = null; await w.release(); }
  } catch { wachSperre = null; }
}
document.addEventListener('visibilitychange', () => {
  if (S) S.schlafen(document.hidden);
  wachBleiben();
});
window.addEventListener('online', () => { if (S && S.wecke) S.wecke(); });

// Als App aufs Handy. Läuft die Seite im Browser, bietet die Startseite oben das Installieren an (ein schmales
// Band; nach „Später“ nur noch ein Textknopf unten) und die Lobby einen Textknopf. Wo der Browser es selbst kann
// (Chrome und Samsung Internet auf Android), geht sein eigener Dialog auf – der Browser gibt ihn erst frei, wenn
// man die Seite angetippt und eine halbe Minute offen hatte. Bis dahin und überall sonst zeigt ein Blatt die
// Schritte (iPhone: über Teilen). Läuft sie schon als App, ist davon nichts zu sehen; ist sie installiert und
// die Seite geht trotzdem im Browser auf, auch nicht. tutto.app merkt sich das: 'installiert' oder 'spaeter'.
// Entfernt jemand die App, meldet sich der Browser wieder mit beforeinstallprompt – dann gilt das Angebot wieder.
let installFrage = null;
const laeuftAlsApp = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const istApple = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function renderInstallieren() {
  const stand = speicher.lies('tutto.app');
  const anbieten = !laeuftAlsApp() && stand !== 'installiert';
  $('app-band').hidden = !anbieten || stand === 'spaeter' || !!eingeladen;
  $('start-installieren').hidden = !anbieten || !$('app-band').hidden;
  $('lobby-installieren').hidden = !anbieten;
  $('inst-jetzt').hidden = !installFrage;
}
async function installieren() {
  if (!installFrage) {
    $('inst-android').hidden = istApple();
    $('inst-ios').hidden = !istApple() && /Android/.test(navigator.userAgent);
    $('inst-jetzt').hidden = true;
    oeffne('blatt-installieren');
    return;
  }
  const frage = installFrage;
  installFrage = null;                       // der Browser lässt jede Frage nur einmal stellen
  schliesse();
  renderInstallieren();
  try {
    await frage.prompt();
    const antwort = await frage.userChoice;
    if (antwort && antwort.outcome === 'accepted') merkeApp('installiert');
  } catch { /* dann eben über das Menü des Browsers */ }
}
function merkeApp(stand) {
  speicher.schreib('tutto.app', stand);
  renderInstallieren();
}
window.addEventListener('beforeinstallprompt', (ev) => {
  ev.preventDefault();                       // nicht von selbst aufgehen lassen, sondern am eigenen Knopf
  installFrage = ev;
  // Der Browser bietet es an, also ist die App (nicht mehr) installiert.
  if (speicher.lies('tutto.app') === 'installiert') speicher.weg('tutto.app');
  renderInstallieren();
});
for (const id of ['installieren', 'start-installieren', 'lobby-installieren', 'inst-jetzt']) $(id).addEventListener('click', installieren);
$('app-band-spaeter').addEventListener('click', () => merkeApp('spaeter'));
window.addEventListener('appinstalled', () => {
  installFrage = null;
  merkeApp('installiert');
  schliesse();
  toast('Installiert. Tutto liegt jetzt bei deinen Apps.');
});
if (laeuftAlsApp()) speicher.schreib('tutto.app', 'installiert');

// Offline-Betrieb, nur über http(s). Nach einer neuen Fassung einmal neu laden – aber nur, wenn vorher schon der
// eigene Worker die Seite hatte (beim allerersten Besuch gibt es noch keinen, ein Neuladen brächte nichts).
// Die App kommt danach dort wieder an, wo man war (tutto.ort).
function neueFassungHolen() {
  if ('serviceWorker' in navigator) navigator.serviceWorker.getRegistration().then((r) => r && r.update()).catch(() => {});
}
if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !(TEST && TEST.ohneWorker)) {
  const eigenerWorker = new URL('./sw.js', location.href).href;
  const hatteWorker = navigator.serviceWorker.controller?.scriptURL === eigenerWorker;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hatteWorker) return;
    try {
      if (sessionStorage.getItem('tutto.neugeladen')) return;
      sessionStorage.setItem('tutto.neugeladen', '1');
    } catch { return; }
    location.reload();
  });
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => { /* dann ohne Offline-Betrieb */ });
  });
}

// Tests geben Karten und Würfe vor: window.__TUTTO_TEST.zufall(f) ersetzt den Zufall des Geräts.
if (TEST) TEST.zufall = setzeZufall;

// ---------- Los ----------

if (ich.name) speicherBehalten();
renderStart();
if (!einladungAusAdresse()) {
  const ort = speicher.lies('tutto.ort');
  const t = speicher.lies('tutto.tisch');
  if (ort === 'tisch' && t && t.code && ich.name) anTisch(t.code, false);
  else if (ort === 'training') starteTraining();
}
