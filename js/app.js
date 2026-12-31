/*
 * Tutto – die App: Startseite, Lobby, und was um den Spieltisch herum passiert (js/spieltisch.js zeigt ihn).
 *
 * Auf dem Handy liegt (localStorage):
 *   tutto.ich       {id, name} – die Kennung gibt sich das Handy einmal selbst
 *   tutto.tisch     {code} – der Online-Tisch, an dem man zuletzt saß ({offen: true, z}: Einladung, die seit z auf Netz wartet)
 *   tutto.eingeladen {code, z} – eine Einladung, für die noch der Name fehlt (gilt eine Stunde, seit t10)
 *   tutto.ort       'start' | 'tisch' | 'training' – wohin die App nach dem Neuladen zurückgeht
 *   tutto.einst     {tempo, vib, stufe, bots} – stufe und bots: gegen wen man allein spielt
 *   tutto.training  das angefangene Spiel gegen Bots, tutto.coach sein Verlauf und die Bilanz
 *   tutto.app       'installiert' | 'spaeter' – ob die Startseite das Installieren noch anbietet
 *   tutto.tutorial  'fertig' | 'weg' – das Tutorial ist durchgespielt oder wurde abgewinkt
 *   tutto.fassung   die Fassung, die zuletzt lief (liest index.html, bevor irgendetwas startet)
 *   tutto.da        1, sobald die App einmal offen war (der allererste Besuch bekommt keine Frage zu Tobi)
 *   tutto.statistik jede Partie, die zu Ende ging (js/statistik.js)
 *   tutto.freunde   die Freundesliste, wie sie zuletzt war, und der geheime Schlüssel dazu (js/freunde.js)
 *   tutto.melden    was für Tobis Übersicht gemerkt ist und ob man „Okay“ gesagt hat (js/melden.js)
 */
import { $, toast, oeffne, schliesse, blattOffen, beiBlatt, wuerfelSVG, ruhig, rolleAugen, avatar, TEST } from './dom.js';
import { tisch } from './spieltisch.js';
import { OnlineSitzung, TrainingSitzung, TutorialSitzung, istTrainingsStand } from './sitzung.js';
import { server, neuerCode, neueKennung, codeAus, einladung, freundAus, freundesLink, Netzfehler } from './netz.js';
import { saubererName, chefPlatz, BOT_STUFEN, STUFEN_NAME, stufeVon } from './tisch.js';
import { MAX_PLAETZE, MIN_PLAETZE, setzeZufall, raenge } from './spiel.js';
import { auswahlen, positionenFuer } from './logik.js';
import { auswahlText, zahlDE } from './coach.js';
import { ABLAUF } from './tutorial.js';
import { melden } from './melden.js';
import { statistik } from './statistik.js';
import { freunde } from './freunde.js';
import { profil } from './profil.js';

/** Dieselbe Fassung steht als VERSION in sw.js und ganz oben in index.html (tests/test-app.mjs vergleicht alle drei). */
export const FASSUNG = 't11';

const speicher = {
  lies(key) { try { const t = localStorage.getItem(key); return t ? JSON.parse(t) : null; } catch { return null; } },
  schreib(key, wert) { try { localStorage.setItem(key, JSON.stringify(wert)); } catch { /* ohne Speicher geht es auch */ } },
  weg(key) { try { localStorage.removeItem(key); } catch { /* nichts wegzuräumen */ } },
};

/**
 * Tobis Geräte. Tobi, 30.12.2026: „Lass den Coach nur bei mir einbauen, nicht bei den anderen.“ Erkannt wird er
 * daran, dass auf dem Gerät seine Übersicht „Meine Apps“ angemeldet ist: Sie liegt unter derselben Adresse
 * (finanzdienste.github.io) und merkt sich ihr Passwort im gemeinsamen Speicher – erst nachdem der Server es
 * angenommen hat (apps.pass.v1, Repo Finanzdienste/Apps js/app.js; „Abmelden“ dort nimmt es wieder weg). Tutto
 * sieht nur nach, ob dort etwas liegt, und fasst es sonst nicht an.
 */
const TOBIS_ZEICHEN = 'apps.pass.v1';
const beiTobi = () => { try { return !!localStorage.getItem(TOBIS_ZEICHEN); } catch { return false; } };

speicher.schreib('tutto.fassung', FASSUNG);
const gemerkt = speicher.lies('tutto.ich');
const ich = gemerkt && /^[a-z0-9]{8,40}$/.test(gemerkt.id || '') ? { id: gemerkt.id, name: saubererName(gemerkt.name) } : { id: neueKennung(), name: '' };
speicher.schreib('tutto.ich', ich);
// Bei Tobi steht die Stufe von sich aus auf Schwer: Der Coach rechnet gegen einen perfekten Gegner, und nur dann
// steht die Gewinnchance in der Kopfzeile (js/spieltisch.js mitChance).
const einst = Object.assign({ tempo: 'normal', vib: 'an', stufe: beiTobi() ? 'schwer' : 'mittel', bots: 1 }, speicher.lies('tutto.einst'));
if (!BOT_STUFEN.includes(einst.stufe)) einst.stufe = 'mittel';
if (![1, 2, 3].includes(einst.bots)) einst.bots = 1;
/** Der allererste Besuch auf diesem Gerät: Da fragt die App noch nicht nach Tobi (siehe „Was Tobi sieht“). */
const erstesMal = !speicher.lies('tutto.da');
speicher.schreib('tutto.da', 1);

let S = null;                 // die laufende Sitzung
let wartet = null;            // der Online-Tisch, der weiterläuft, während jemand aus der Lobby das Tutorial spielt
let ansicht = 'start';
let eingeladen = '';          // Code aus einer Einladung, solange der Name noch fehlt
let umbenennen = false;
let setztSich = 0;            // > 0: Die App nimmt gerade von selbst Platz (der Name ist bekannt)
let nachholen = '';           // Code eines Tischs, an den es geht, sobald wieder Netz da ist

// ---------- Ansichten ----------

/** Wo man gerade ist, für Tobis Übersicht: Das Tutorial zählt wie der Ort, von dem es losging (es ist keine Partie). */
const ortFuerMelden = (name) => {
  if (name !== 'spiel') return name;
  if (S && S.art === 'training') return 'training';
  if (S && S.art === 'tutorial') return wartet ? 'lobby' : 'start';
  return 'tisch';
};

const TIEFE = { start: 0, lobby: 1, spiel: 2 };
function zeigeAnsicht(name) {
  const vorher = ansicht;
  ansicht = name;
  for (const a of ['start', 'lobby', 'spiel']) {
    const el = $(`s-${a}`);
    el.hidden = a !== name;
    el.classList.remove('vor', 'zurueck');
  }
  // Tiefer in die App hinein (an den Tisch) kommt die neue Seite von rechts, zurück von links.
  if (name !== vorher && !ruhig()) $(`s-${name}`).classList.add(TIEFE[name] > TIEFE[vorher] ? 'vor' : 'zurueck');
  window.scrollTo(0, 0);
  leisteFaerben();
  renderInstallieren();
  melden.ort(ortFuerMelden(name));
  if (name !== 'spiel') setTimeout(frageWennFrei, TEST ? 30 : 1200);
  wachBleiben();
  profil.zeichne();
  if (name !== vorher) freunde.abgleich();
}

/** Die Leiste des Handys oben (Uhr, Akku) hat die Farbe, die darunter anfängt: auf der Startseite der Filz. */
function leisteFaerben() {
  const stil = window.getComputedStyle(document.documentElement);
  const farbe = stil.getPropertyValue(ansicht === 'start' ? '--filz' : '--bg').trim();
  if (farbe) for (const m of document.querySelectorAll('meta[name="theme-color"]')) m.setAttribute('content', farbe);
}
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', leisteFaerben);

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

/** Das angefangene Spiel gegen Bots, wenn es sich weiterspielen lässt: {runde, bots, stufe} – sonst null. */
function laufendesTraining() {
  const tr = speicher.lies('tutto.training');
  if (!tr || !istTrainingsStand(tr.stand) || tr.stand.phase !== 'spiel' || tr.stand.spiel.ende || !(tr.stand.spiel.zugNr > 1)) return null;
  const bots = tr.stand.plaetze.slice(1);
  return { runde: tr.stand.spiel.runde, bots: bots.length, stufe: stufeVon(bots[0]) };
}
const gegnerText = (g) => `${g.bots === 1 ? 'einen Bot' : `${g.bots} Bots`} auf ${STUFEN_NAME[g.stufe]}`;

/** Hat auf diesem Gerät noch nie gespielt und das Tutorial weder gemacht noch abgewinkt. */
const kenntTuttoNicht = () => !speicher.lies('tutto.tutorial') && !speicher.lies('tutto.training') && !speicher.lies('tutto.coach');

function renderStart() {
  renderName(false);
  renderInstallieren();
  // Vom Coach steht nur auf Tobis Geräten etwas da.
  for (const el of document.querySelectorAll('[data-coach]')) el.hidden = !beiTobi();
  renderTobi();
  const t = speicher.lies('tutto.tisch');
  $('start-zurueck').hidden = !(t && t.code) && !eingeladen;
  const offen = !eingeladen && !!t && !!t.offen;       // eine Einladung, die noch auf Netz wartet (nach drei Stunden: auf einen Tipp)
  $('start-zurueck-titel').textContent = eingeladen ? 'Du bist eingeladen' : (offen ? 'Deine Einladung wartet' : 'Dein Tisch läuft noch');
  $('start-zurueck-text').textContent = eingeladen ? 'Ein Name noch, dann sitzt du mit am Tisch.' : (offen ? (gehtVonSelbst(t) ? 'Sobald du Internet hast, geht es an den Tisch.' : 'Tipp auf „An den Tisch“, wenn du noch mitspielen möchtest.') : 'Du kannst jederzeit zurück an den Tisch.');
  $('start-zurueck-knopf').textContent = eingeladen || offen ? 'An den Tisch' : 'Zurück an den Tisch';
  $('start-vergessen').textContent = eingeladen ? 'Nicht jetzt' : 'Vergessen';
  // Wer eingeladen ist, hat hier genau eins zu tun: Das Feld für den Namen steht bei der Einladung, und „Tisch
  // aufmachen“ ist weg – sonst tippt man nach dem Namen auf den falschen Knopf und sitzt allein an einem neuen Tisch.
  if (eingeladen) {
    $('start-zurueck').insertBefore($('name-feld'), $('start-zurueck-reihe'));
    $('start-zurueck').appendChild($('start-meldung'));
  } else {
    $('name-zeile').after($('name-feld'));
    $('start-zusammen').appendChild($('start-meldung'));
  }
  $('start-zusammen').hidden = !!eingeladen;
  // Wer eingeladen ist, soll erst an den Tisch – dort bietet ihm die Lobby das Tutorial an.
  $('start-neu').hidden = !!ich.name || !kenntTuttoNicht() || !!eingeladen;
  const tr = laufendesTraining();
  $('bots-knopf-klein').textContent = tr ? `Weiterspielen, Runde ${tr.runde}` : 'Allein, auch ohne Internet';
  profil.zeichne();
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
  if (wartet) { wartet.ende(); wartet = null; }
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
  coach: beiTobi,
  melde: (was, mehr) => melden.tu(was, mehr),
  zaehle: (was) => melden.zaehle(was),
  ich: () => ich,
  einladen: () => oeffne('blatt-einladen'),
  /** Partien und Siege gegen Bots, für das Menü. */
  gegenBots: () => statistik.summen().b,
  bots: () => oeffne('blatt-bots'),
  /** Wartet in der Lobby ein Tisch, bis das Tutorial vorbei ist? */
  tischWartet: () => !!wartet,
  /** Das Tutorial ist vorbei. wie: 'bots' (durchgespielt, jetzt gegen einen Bot), 'start' (durchgespielt), 'weg' (abgebrochen). */
  tutorialVorbei(wie) {
    if (wie !== 'weg' || !speicher.lies('tutto.tutorial')) speicher.schreib('tutto.tutorial', wie === 'weg' ? 'weg' : 'fertig');
    if (wartet) { zurueckAnTisch(); return; }
    zurStartseite();
    if (wie === 'bots') oeffne('blatt-bots');
  },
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

/**
 * Für Tobis Übersicht (js/melden.js): Eine Partie am Online-Tisch beginnt oder endet. Gemeldet wird nur, wer mit
 * am Tisch sitzt, je Partie einmal, und nur das Eigene – Platz und Punkte, nicht die der anderen.
 */
function meldeTisch(s) {
  const st = s.stand;
  if (s.art !== 'online' || !st) return;
  const vorher = s.phaseVorher;
  s.phaseVorher = st.phase;
  const platz = s.lage.platz;
  if (platz < 0 || !st.spiel) return;
  // Wer eine Partie gespielt hat, muss nicht mehr gefragt werden, ob er Tutto kennt.
  if (!speicher.lies('tutto.tutorial')) speicher.schreib('tutto.tutorial', 'weg');
  const n = st.plaetze.length, bots = st.plaetze.filter((p) => p.art === 'bot').length;
  const amTisch = `${n} am Tisch${bots ? `, davon ${bots} ${bots === 1 ? 'Bot' : 'Bots'}` : ''}`;
  const schluessel = (was) => `${s.code.slice(-4)}|${st.partie}|${was}`;
  if (st.phase === 'spiel' && vorher && vorher !== 'spiel' && melden.einmal(schluessel('start'))) melden.tu('partie_start', amTisch);
  if (st.phase === 'ende' && st.spiel.ende && melden.einmal(schluessel('ende'))) {
    const punkte = st.spiel.stand;
    const rang = raenge(punkte, st.spiel.ende.sieger)[platz];
    const aus = rang === 1 ? 'gewonnen' : `Platz ${rang} von ${n}`;
    melden.tu('partie_ende', `${aus} · ${punkte[platz].toLocaleString('de-DE')} Punkte · ${amTisch} · ${st.spiel.runde} ${st.spiel.runde === 1 ? 'Runde' : 'Runden'}`);
  }
}

/** Für die Statistik (js/statistik.js): Was an diesem Tisch zu Ende ging, zählt auf diesem Handy genau einmal. */
function zaehlePartien(s) {
  if (s.art === 'tutorial' || !s.stand || !statistik.zaehle(s.stand, s.code || '', ich.id)) return;
  profil.zeichne();
  freunde.abgleich();                          // die Freunde sehen den neuen Stand
}

function verdrahte(s) {
  // Zuerst zählen, dann zeichnen: Das Ergebnis nennt schon die neuen Zahlen.
  s.an('stand', () => zaehlePartien(s));
  s.an('bilder', (bilder, info) => {
    if (!info || !info.eigen || s.art === 'tutorial') return;
    statistik.zug(s.stand, s.code || '', ich.id, bilder);
    zaehlePartien(s);
  });
  s.an('stand', () => {
    if (wartet === s && s.stand.phase !== 'lobby') {
      // Mitten im Tutorial geht es am Tisch los: hin da.
      zurueckAnTisch();
      toast('Es geht los!');
      if (einst.vib !== 'aus' && navigator.vibrate) { try { navigator.vibrate(140); } catch { /* egal */ } }
      meldeTisch(s);
      return;
    }
    if (S !== s) return;
    meldeTisch(s);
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
    if (S !== s && wartet !== s) return;
    if (st === 'weg') speicher.weg('tutto.tisch');
    if (st === 'veraltet') neueFassungHolen();
    if (S !== s) return;                       // das Tutorial läuft noch; die Lobby sagt es danach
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
    speicher.weg('tutto.eingeladen');          // erst jetzt: Lädt die App dazwischen neu, geht es danach trotzdem hin
    if (mitNamen) setztSich--;
    if (S && ansicht === 'lobby') renderLobby();
  }
}

/**
 * Ohne Netz an einen Tisch: Die Einladung geht nicht verloren. Sie steht auf der Startseite, und sobald der Server
 * wieder antwortet, geht es von selbst an den Tisch – solange man auf der Startseite ist und nichts anderes tut. Das
 * gilt auch nach dem Neuladen (seit t10), aber nur drei Stunden: Wer die App am nächsten Tag öffnet, will nicht
 * plötzlich an einem alten Tisch sitzen.
 */
let nachholUhr = 0;
function gehtVonSelbst(t) { return !!t && !!t.offen && Date.now() - (t.z || 0) < 3 * 3600000; }
function merkeFuerSpaeter(code) {
  const t = speicher.lies('tutto.tisch');
  if (!t || t.code !== code) speicher.schreib('tutto.tisch', { code, offen: true, z: Date.now() });
  nachholen = code;
  clearInterval(nachholUhr);
  nachholUhr = setInterval(holeNach, TEST ? 150 : 8000);
}
async function holeNach() {
  if (!nachholen) { clearInterval(nachholUhr); return; }
  const beschaeftigt = () => S || ansicht !== 'start' || document.hidden || blattOffen() || /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || '');
  if (beschaeftigt() || !ich.name) return;
  const code = nachholen;
  try { await server.lesen(code, ich.id, 0, 0); } catch { return; }
  if (nachholen === code && !beschaeftigt()) anTisch(code, false);
}

async function geheAnTisch(code, neu) {
  beendeSitzung();
  nachholen = '';
  meldung('');
  const s = new OnlineSitzung({ code, ich, server, tempo: TEST && TEST.takt ? TEST.takt : 1, freund: () => freunde.nr });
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
    const wartetAufNetz = e instanceof Netzfehler && !neu;
    if (wartetAufNetz) merkeFuerSpaeter(code);
    zeigeAnsicht('start');
    renderStart();
    if (wartetAufNetz) meldung('Keine Verbindung. Sobald du Internet hast, geht es von selbst an den Tisch. Gegen Bots kannst du auch jetzt spielen.');
    else meldung(e instanceof Netzfehler ? 'Keine Verbindung zum Server. Zusammen spielen geht nur mit Internet, gegen Bots auch ohne.' : `Das hat nicht geklappt: ${e.message}`);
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
  freunde.amTisch();
  if (!history.state || !history.state.tutto) history.pushState({ tutto: 'tisch' }, '');
  if (neu) melden.tu('tisch_neu');
  // Wer mit Namen in die Lobby kommt, sitzt gleich mit am Tisch.
  if (s.stand.phase === 'lobby' && s.lage.platz < 0 && ich.name) {
    try { await s.tu({ art: 'beitreten', name: ich.name }); melden.tu('tisch_dazu'); } catch (e) { toast(e.message); }
  }
  if (S === s) zeigeNachStand();
}

/**
 * Allein gegen Bots (im Code von Anfang an „Training“). neu: ein neues Spiel mit der eingestellten Stufe und
 * Zahl der Bots; sonst geht das angefangene weiter, so wie es war.
 */
function starteTraining(neu) {
  beendeSitzung();
  nachholen = '';
  schliesse();
  meldung('');
  const s = new TrainingSitzung({
    ich: { id: ich.id, name: 'Du' },
    speicher: { lies: () => speicher.lies('tutto.training'), schreib: (d) => speicher.schreib('tutto.training', d) },
    stufe: einst.stufe, bots: einst.bots,
  });
  S = s;
  verdrahte(s);
  speicher.schreib('tutto.ort', 'training');
  if (!history.state || !history.state.tutto) history.pushState({ tutto: 'training' }, '');
  zeigeAnsicht('spiel');
  tisch.zeige(s, H, { neu: !!neu });
  if (neu) s.neuesSpiel(); else s.start();
}

/**
 * Die geführte erste Runde (js/tutorial.js). Nichts davon wird gemerkt; neu laden führt dorthin, wo man vorher war.
 * Aus der Lobby heraus läuft der Tisch im Hintergrund weiter (wartet): Die anderen sehen einen weiter dort sitzen,
 * und startet die Partie, holt die App einen zurück.
 */
function starteTutorial() {
  if (S && S.art === 'online' && S.stand && S.stand.phase === 'lobby' && ansicht === 'lobby') { wartet = S; S = null; } else beendeSitzung();
  nachholen = '';
  schliesse();
  meldung('');
  const s = new TutorialSitzung({ ich: { id: ich.id, name: 'Du' }, ablauf: ABLAUF });
  S = s;
  verdrahte(s);
  if (!wartet) speicher.schreib('tutto.ort', 'start');
  if (!history.state || !history.state.tutto) history.pushState({ tutto: 'tutorial' }, '');
  zeigeAnsicht('spiel');
  tisch.zeige(s, H);
  s.start();
}

/** Aus dem Tutorial zurück an den Tisch, der so lange gewartet hat: in die Lobby oder gleich in die Partie. */
function zurueckAnTisch() {
  const s = wartet;
  wartet = null;
  S.ende();
  tisch.verbirg();
  S = s;
  schliesse();
  umbenennen = false;
  const lobby = s.stand.phase === 'lobby';
  if (!lobby) ansicht = 'lobby';               // damit der Tisch hereinkommt wie aus der Lobby
  zeigeAnsicht(lobby ? 'lobby' : 'spiel');
  if (lobby) renderLobby(); else tisch.zeige(s, H);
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

// ---------- Freunde einladen ----------

// Tobi, 30.12.2026: „Lass mal in die app noch ne Knopf einbauen "Einen Freund einladen" oder so mit dem sie ihre
// Freunde per WhatsApp einladen können.“ Ein Blatt, zwei Fälle: Sitzt man an einem Tisch (Lobby oder Partie),
// geht der Link dieses Tischs hinaus – wer ihn antippt, sitzt mit am Tisch. Von der Startseite aus geht die
// Adresse der App hinaus, seit t10 mit dem eigenen Freundeslink: Wer ihn antippt, hat die App und wird gefragt, ob er
// in die Freundesliste möchte (js/freunde.js). Wer gleich zusammen spielen will, macht von dort mit einem Tipp einen
// Tisch auf und hat das Blatt mit dessen Link vor sich. WhatsApp bekommt den fertigen Text über wa.me (README „Freunde einladen“);
// „Anders teilen“ nimmt das Teilen-Menü des Handys, „Link kopieren“ geht immer, auch ohne Netz.
const appAdresse = () => location.href.split('#')[0].split('?')[0];
function einladungJetzt() {
  if (S && S.art === 'online') {
    return {
      titel: 'Freunde einladen', url: einladung(S.code, location.href),
      text: 'Komm an meinen Tutto-Tisch. Einfach antippen und mitspielen:',
      wozu: 'Wer den Link antippt, sitzt gleich mit an diesem Tisch.',
    };
  }
  // Der Freundeslink braucht einen Namen: Der andere soll sehen, wer ihn einlädt.
  const alsFreund = !!ich.name && !!freunde.link;
  return {
    titel: 'Freunde einladen', url: alsFreund ? freundesLink(freunde.link, location.href) : appAdresse(),
    text: 'Lust auf eine Runde Tutto? Das Würfelspiel läuft direkt im Handy, ohne Anmeldung:',
    wozu: alsFreund ? 'Wer den Link antippt, hat die App und kann in deine Freundesliste. Dann seht ihr gegenseitig eure Siege und wer gerade da ist.' : 'Wer den Link antippt, hat die App und kann losspielen.',
    alsFreund,
  };
}
/** Der Link geht hinaus: Ab jetzt muss der Server wissen, wessen Freundeslink das ist. */
const linkGehtHinaus = () => { if (einladungJetzt().alsFreund) freunde.linkVerschickt(); };
beiBlatt('blatt-einladen', () => {
  const e = einladungJetzt();
  $('einladen-h').textContent = e.titel;
  $('einladen-wozu').textContent = e.wozu;
  $('einladen-text').textContent = e.text;
  $('einladen-link').textContent = e.url;
  $('einladen-whatsapp').href = `https://wa.me/?text=${encodeURIComponent(`${e.text} ${e.url}`)}`;
  $('einladen-teilen').hidden = !navigator.share;
  $('einladen-gleich').hidden = !!(S && S.art === 'online');
  profil.einladen();
});
$('einladen-tisch').addEventListener('click', async () => {
  schliesse();
  if (!nameOderBitte()) return;
  await anTisch(neuerCode(), true);
  if (S && S.art === 'online' && ansicht === 'lobby') oeffne('blatt-einladen');
});
$('einladen-whatsapp').addEventListener('click', () => { linkGehtHinaus(); setTimeout(schliesse, 300); });
$('einladen-teilen').addEventListener('click', async () => {
  const e = einladungJetzt();
  linkGehtHinaus();
  try { await navigator.share({ title: 'Tutto', text: e.text, url: e.url }); schliesse(); } catch (err) {
    if (!err || err.name !== 'AbortError') toast('Teilen geht hier nicht. Nimm „Link kopieren“.');
  }
});
$('einladen-kopieren').addEventListener('click', async () => {
  const e = einladungJetzt();
  linkGehtHinaus();
  try { await navigator.clipboard.writeText(e.url); schliesse(); toast('Link kopiert. Füg ihn in eine Nachricht ein.'); } catch { toast('Kopieren geht hier nicht. Halt den Link oben gedrückt.'); }
});
$('einladen-knopf').addEventListener('click', () => oeffne('blatt-einladen'));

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
  const lobbyKennt = new Set((liste.dataset.wer || '').split(' ').filter(Boolean));
  liste.dataset.wer = st.plaetze.map((p) => p.id).join(' ');
  liste.textContent = '';
  st.plaetze.forEach((p, i) => {
    const li = document.createElement('li');
    const weg = p.art === 'mensch' && !S.istDa(p.id);
    li.dataset.weg = String(weg);
    li.innerHTML = '<span class="wer"><b></b><small></small></span>';
    li.prepend(avatar(p, i));
    // Wer gerade erst dazugekommen ist, springt an seinen Platz.
    if (lobbyKennt.size && !lobbyKennt.has(p.id)) li.classList.add('neu');
    li.querySelector('b').textContent = p.name;
    const info = [];
    if (i === l.platz) info.push('du');
    if (p.chef) info.push('Gastgeber');
    if (p.art === 'bot') info.push(`Bot, spielt ${STUFEN_NAME[stufeVon(p)].toLowerCase()}`);
    else if (weg) info.push('gerade nicht da');
    if (p.siege) info.push(`${p.siege} ${p.siege === 1 ? 'Sieg' : 'Siege'}`);
    li.querySelector('small').textContent = info.join(' · ');
    const k = document.createElement('button');
    k.type = 'button'; k.className = 'textknopf';
    if (i === l.platz) { k.textContent = 'Umbenennen'; k.dataset.was = 'umbenennen'; li.appendChild(k); }
    // Der Gastgeber stellt einen Bot über ein Blatt ein (Stufe, vom Tisch nehmen); Menschen nimmt er direkt weg.
    else if (l.chef && p.art === 'bot') { k.textContent = 'Ändern'; k.dataset.was = 'stufe'; k.dataset.platz = String(i); k.setAttribute('aria-label', `${p.name} ändern`); li.appendChild(k); }
    else if (l.chef) { k.textContent = 'Entfernen'; k.dataset.was = 'entfernen'; k.dataset.platz = String(i); li.appendChild(k); }
    liste.appendChild(li);
  });
  if (n < MAX_PLAETZE) {
    const li = document.createElement('li');
    li.innerHTML = '<i class="avatar leer" aria-hidden="true"></i><span class="leer frei"></span>';
    li.querySelector('.frei').textContent = n === MAX_PLAETZE - 1 ? 'Noch ein Platz frei.' : `Noch ${MAX_PLAETZE - n} Plätze frei.`;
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
  // Wer noch nie gespielt hat, kann beim Warten das Tutorial spielen.
  $('lobby-neu').hidden = !sitzt || !kenntTuttoNicht();
  $('lobby-neu-text').textContent = l.chef ? 'Die erste Runde spielst du geführt. Dein Tisch bleibt so lange offen.' : 'Die erste Runde spielst du geführt. Startet das Spiel, holt dich die App zurück an den Tisch.';
}

const lobbyTu = (a) => S.tu(a).catch((e) => toast(e.message));

$('lobby-plaetze').addEventListener('click', (ev) => {
  const k = ev.target.closest('[data-was]');
  if (!k || !S) return;
  if (k.dataset.was === 'entfernen') lobbyTu({ art: 'entfernen', platz: Number(k.dataset.platz) });
  else if (k.dataset.was === 'stufe') { stufePlatz = Number(k.dataset.platz); oeffne('blatt-stufe'); }
  else { umbenennen = !umbenennen; renderLobby(); if (umbenennen) $('lobby-name').focus(); }
});

// Ein Bot am Tisch: wie stark er spielt, oder weg mit ihm. Nur der Gastgeber, nur in der Lobby.
let stufePlatz = -1;
const STUFEN_TEXT = {
  leicht: 'Zockt viel zu lange und würfelt sich oft um seine Punkte.',
  mittel: 'Spielt ordentlich, riskiert aber gern etwas zu viel.',
  schwer: 'Rechnet jede Entscheidung durch und macht kaum Fehler.',
};
/** Die drei Stufen als Auswahl. aktiv: die gerade gewählte. */
function zeigeStufen(el, aktiv) {
  el.textContent = '';
  for (const st of BOT_STUFEN) {
    const k = document.createElement('button');
    k.type = 'button'; k.className = 'stufe'; k.dataset.stufe = st;
    k.setAttribute('role', 'radio'); k.setAttribute('aria-checked', String(st === aktiv));
    // Ein, zwei, drei Augen: Je mehr, desto stärker.
    k.innerHTML = `${wuerfelSVG(BOT_STUFEN.indexOf(st) + 1)}<b></b><small></small>`;
    k.querySelector('b').textContent = STUFEN_NAME[st];
    k.querySelector('small').textContent = STUFEN_TEXT[st];
    el.appendChild(k);
  }
}
beiBlatt('blatt-stufe', () => {
  const p = S && S.stand ? S.stand.plaetze[stufePlatz] : null;
  if (!p || p.art !== 'bot') { setTimeout(schliesse, 0); return; }
  $('stufe-h').textContent = p.name;
  zeigeStufen($('stufe-stufen'), stufeVon(p));
});
$('stufe-stufen').addEventListener('click', (ev) => {
  const k = ev.target.closest('[data-stufe]');
  if (!k || !S) return;
  schliesse();
  lobbyTu({ art: 'stufe', platz: stufePlatz, stufe: k.dataset.stufe });
});
$('stufe-entfernen').addEventListener('click', () => {
  if (!S) return;
  schliesse();
  lobbyTu({ art: 'entfernen', platz: stufePlatz });
});
$('lobby-beitreten-form').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  if (!S) return;
  const name = merkeName($('lobby-name').value);
  if (!name) { toast('Bitte gib einen Namen ein.'); $('lobby-name').focus(); return; }
  $('lobby-name').blur();
  umbenennen = false;
  const dazu = S.lage.platz < 0;
  let geklappt = true;
  await S.tu({ art: dazu ? 'beitreten' : 'name', name }).catch((e) => { geklappt = false; toast(e.message); });
  if (geklappt && dazu) melden.tu('tisch_dazu');
  if (S && ansicht === 'lobby') renderLobby();
});
$('lobby-einladen').addEventListener('click', () => oeffne('blatt-einladen'));
$('lobby-bot').addEventListener('click', () => lobbyTu({ art: 'bot' }));
$('lobby-start').addEventListener('click', () => lobbyTu({ art: 'start' }));
$('lobby-verlassen').addEventListener('click', verlassen);
$('lobby-zurueck').addEventListener('click', zurStartseite);

// ---------- Startseite ----------

// Schon beim Tippen merken: Wer danach gleich auf eine Einladung tippt, soll nicht noch einmal gefragt werden.
$('name').addEventListener('input', () => { merkeName($('name').value); });
$('name').addEventListener('change', () => {
  $('name').value = merkeName($('name').value);
  const tun = nachDemNamen;
  if (ich.name && tun) { nachDemNamen = null; meldung(''); tun(); } else if (ich.name) freunde.abgleich();
});
// Das Feld bleibt stehen, bis die Startseite das nächste Mal gezeichnet wird: Würde es beim Verlassen sofort
// zur Zeile, rutschte der Knopf darunter genau in dem Moment weg, in dem man ihn antippt.
$('name').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { $('name').blur(); if (eingeladen) $('start-zurueck-knopf').click(); } });
$('name-aendern').addEventListener('click', () => { renderName(true); $('name').focus(); $('name').select(); });
/** Was gleich weitergeht, sobald der Name dasteht: ein Ja zu einer Freundschaft, nach dem die App erst fragen musste. */
let nachDemNamen = null;
function mitNamen(tun) {
  if (ich.name) { tun(); return; }
  schliesse();
  if (ansicht !== 'start') return;
  nachDemNamen = tun;
  nameOderBitte();
}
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
  const zeichen = freundAus($('tisch-code').value);
  if (zeichen) { $('tisch-code').value = ''; $('tisch-code').blur(); meldung(''); oeffneFreundeslink(zeichen); return; }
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
$('start-vergessen').addEventListener('click', () => {
  if (eingeladen) { eingeladen = ''; speicher.weg('tutto.eingeladen'); } else speicher.weg('tutto.tisch');
  nachholen = '';
  meldung('');
  renderStart();
});

// ---------- Gegen Bots ----------

// Tobi, 30.12.2026: „Und man soll natürlich auch gegen bots auf verschiedener schwierigkeitsstufe usw spielen
// können.“ Ein Blatt für beides: wie stark die Bots spielen (js/bot.js) und wie viele es sind. Es geht von der
// Startseite auf und aus dem Menü eines laufenden Spiels. Was man wählt, merkt sich das Gerät (tutto.einst).
function renderBots() {
  zeigeStufen($('bots-stufen'), einst.stufe);
  for (const k of document.querySelectorAll('[data-bots]')) k.setAttribute('aria-pressed', String(Number(k.dataset.bots) === einst.bots));
  const tr = laufendesTraining();
  $('bots-weiter').hidden = !tr || ansicht === 'spiel';
  if (tr) $('bots-weiter-klein').textContent = `Runde ${tr.runde} gegen ${gegnerText(tr)}`;
  // Ohne angefangenes Spiel ist „Spiel starten“ der eine große Knopf; sonst steht er als zweiter darunter.
  $('bots-start').textContent = tr ? 'Neues Spiel' : 'Spiel starten';
  $('bots-start').classList.toggle('haupt', !tr || ansicht === 'spiel');
  $('bots-frage').hidden = !tr;
  $('bots-coach').hidden = !beiTobi() || einst.bots !== 1;
}
beiBlatt('blatt-bots', renderBots);
$('bots-stufen').addEventListener('click', (ev) => {
  const k = ev.target.closest('[data-stufe]');
  if (!k) return;
  einst.stufe = k.dataset.stufe;
  speicher.schreib('tutto.einst', einst);
  renderBots();
});
for (const k of document.querySelectorAll('[data-bots]')) {
  k.addEventListener('click', () => { einst.bots = Number(k.dataset.bots); speicher.schreib('tutto.einst', einst); renderBots(); });
}
$('bots-knopf').addEventListener('click', () => oeffne('blatt-bots'));
$('bots-weiter').addEventListener('click', () => starteTraining(false));
$('bots-start').addEventListener('click', () => starteTraining(true));

// ---------- Tutorial ----------

$('tutorial-knopf').addEventListener('click', starteTutorial);
$('start-neu-knopf').addEventListener('click', starteTutorial);
$('start-neu-weg').addEventListener('click', () => { speicher.schreib('tutto.tutorial', 'weg'); renderStart(); });
$('lobby-neu-knopf').addEventListener('click', starteTutorial);
$('lobby-neu-weg').addEventListener('click', () => { speicher.schreib('tutto.tutorial', 'weg'); renderLobby(); });

// ---------- Der Becher auf der Startseite ----------

// Sechs echte Würfel statt eines Bildes: Antippen würfelt, und die Zeile darunter sagt, was in diesem Wurf
// zählt – dieselbe Rechnung wie am Tisch (js/logik.js). Hat mit dem Zufall der Partien nichts zu tun.
let becherUhr = 0;
function wuerfleBecher() {
  const becher = $('becher');
  if (becher.classList.contains('rollt')) return;
  const wurf = Array.from({ length: 6 }, () => 1 + Math.floor(Math.random() * 6));
  const alle = auswahlen(wurf);
  const beste = alle.length ? alle[alle.length - 1] : null;
  const zaehlt = beste ? positionenFuer(wurf, beste) : [];
  const zeige = () => {
    becher.classList.remove('rollt');
    becher.classList.add('gewuerfelt');
    becher.innerHTML = wurf.map((a, i) => wuerfelSVG(a, zaehlt.includes(i) ? 'zaehlt' : '')).join('');
    let satz;
    if (!beste) satz = 'Niete: Kein Würfel zählt. Am Tisch wären die Punkte des Zugs jetzt weg.';
    else if (beste.k === 6) satz = `Tutto! Alle sechs zählen, das sind ${zahlDE(beste.pts)} Punkte.`;
    else satz = `Hier ${beste.k === 1 ? 'zählt' : 'zählen'} ${auswahlText({ karte: '200' }, beste, null)}: ${zahlDE(beste.pts)} Punkte.`;
    $('marke-zeile').textContent = satz;
  };
  if (ruhig()) { zeige(); return; }
  becher.classList.remove('gewuerfelt');
  becher.classList.add('rollt');
  rolleAugen(() => (becher.classList.contains('rollt') ? becher.querySelectorAll('use') : []));
  clearTimeout(becherUhr);
  becherUhr = setTimeout(zeige, 520);
  if (einst.vib !== 'aus' && navigator.vibrate) { try { navigator.vibrate(12); } catch { /* egal */ } }
}
$('becher').addEventListener('click', wuerfleBecher);

/** Ein Freundeslink (…#freund=…): nachsehen, von wem er ist, und fragen. Ohne Netz bleibt er gemerkt, bis das geht. */
function oeffneFreundeslink(zeichen) {
  freunde.oeffneLink(zeichen).then((gut) => {
    if (!gut) toast('Keine Verbindung. Sobald du Internet hast, siehst du, wer dich einlädt.');
    else if (ansicht === 'spiel' && freunde.blick().link) oeffne('blatt-freunde');
  });
}

/**
 * Eine Einladung steht hinter dem # der Adresse (…#tisch=abcd-efgh-jkmn). Sie wird gleich herausgenommen, damit
 * sie nicht liegen bleibt. Ein Freundeslink (…#freund=…) führt an keinen Tisch, er bringt nur eine Frage mit. #training kommt vom Kurzbefehl am App-Symbol (langer Druck) und führt an den Tisch
 * gegen Bots: Ein angefangenes Spiel geht weiter, sonst beginnt eins mit der gemerkten Stufe.
 */
function einladungAusAdresse() {
  if (location.hash === '#training') {
    history.replaceState(history.state, '', location.pathname + location.search);
    starteTraining(false);
    return true;
  }
  const zeichen = freundAus(location.hash);
  if (zeichen) {
    history.replaceState(history.state, '', location.pathname + location.search);
    oeffneFreundeslink(zeichen);
    return false;                                // wo man war, geht es weiter; die Frage steht als Karte da
  }
  const code = /tisch=/.test(location.hash) ? codeAus(location.hash) : '';
  if (!code) return false;
  history.replaceState(history.state, '', location.pathname + location.search);
  if (ich.name) anTisch(code, false);
  else {
    beendeSitzung();
    eingeladen = code;
    speicher.schreib('tutto.eingeladen', { code, z: Date.now() });
    zeigeAnsicht('start'); renderStart(); $('name').focus();
  }
  return true;
}
window.addEventListener('hashchange', einladungAusAdresse);
window.addEventListener('popstate', () => {
  // Zurück aus dem Tutorial, das aus der Lobby gestartet wurde: wieder in die Lobby.
  if (wartet) { history.pushState({ tutto: 'tisch' }, ''); H.tutorialVorbei('weg'); return; }
  if (ansicht !== 'start') zurStartseite();
});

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
  for (const s of [S, wartet]) if (s) s.schlafen(document.hidden);
  wachBleiben();
});
window.addEventListener('online', () => { for (const s of [S, wartet]) if (s && s.wecke) s.wecke(); holeNach(); });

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
  if (stand === 'installiert' && melden.einmal('installiert')) melden.tu('installiert');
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

// ---------- Was Tobi sieht ----------

// Tobi, 30.12.2026: „Außerdem will ich die Nutzung im Detail unter meine Apps sehen können“. Wer wann spielt,
// entscheidet aber, wer spielt: Die App fragt jeden einmal (auf der Startseite oder in der Lobby, nie mitten in
// einer Partie und nicht, solange jemand erst seinen Namen eintippt); danach steht es unten auf der Startseite
// unter „Was Tobi sieht“. Ohne „Okay“ gehen nur Zahlen ohne Namen hinaus (js/melden.js). Tobis eigene Geräte
// fragt die App nicht.
let gefragt = false;
function renderTobi() {
  const a = melden.antwort();
  $('was-tobi-sieht').hidden = !melden.fragbar();
  $('tobi-jetzt').hidden = !a;
  $('tobi-jetzt').textContent = a === 'ja' ? 'Im Moment: Tobi sieht, wie du spielst.' : 'Im Moment: Tobi sieht nur Zahlen ohne Namen.';
}
function frageWennFrei() {
  if (gefragt || !melden.sollFragen() || eingeladen || ansicht === 'spiel' || blattOffen()) return;
  // Wer die App zum ersten Mal öffnet und noch keinen Namen hat, soll erst ankommen: Ihn fragt sie beim
  // nächsten Mal oder sobald er an einem Tisch sitzt. Bis zur Antwort geht ohnehin nichts mit Namen hinaus.
  if (erstesMal && !ich.name) return;
  gefragt = true;
  renderTobi();
  oeffne('blatt-tobi');
}
$('was-tobi-sieht').addEventListener('click', () => { renderTobi(); oeffne('blatt-tobi'); });
$('tobi-ja').addEventListener('click', () => {
  melden.antworte(true);
  schliesse(); renderTobi();
  toast('Okay – Tobi sieht, wie du spielst.');
});
$('tobi-nein').addEventListener('click', () => {
  melden.antworte(false);
  schliesse(); renderTobi();
  toast('In Ordnung – Tobi sieht nur Zahlen ohne Namen.');
});

// Offline-Betrieb, nur über http(s). Nach einer neuen Fassung einmal neu laden – aber nur, wenn vorher schon der
// eigene Worker die Seite hatte (beim allerersten Besuch gibt es noch keinen, ein Neuladen brächte nichts). Einmal je
// Fassung, nicht je Sitzung (bis t6): Die installierte App bleibt tagelang dieselbe Sitzung, und jede weitere Fassung
// kam dann erst beim übernächsten Öffnen.
// Die App kommt danach dort wieder an, wo man war (tutto.ort). Tippt gerade jemand – seinen Namen, zu einer Einladung –,
// wartet das Neuladen, bis er das Feld verlässt (t10): Sonst stünde da der halbe Name, und die Einladung wäre weg.
function neueFassungHolen() {
  if ('serviceWorker' in navigator) navigator.serviceWorker.getRegistration().then((r) => r && r.update()).catch(() => {});
}
if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !(TEST && TEST.ohneWorker)) {
  const eigenerWorker = new URL('./sw.js', location.href).href;
  const hatteWorker = navigator.serviceWorker.controller?.scriptURL === eigenerWorker;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hatteWorker) return;
    const neuLaden = () => {
      try {
        const schon = (sessionStorage.getItem('tutto.neugeladen') || '').split(',').filter(Boolean);
        if (schon.includes(FASSUNG)) return;
        sessionStorage.setItem('tutto.neugeladen', [...schon, FASSUNG].join());
      } catch { return; }
      location.reload();
    };
    if (/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || '')) document.addEventListener('focusout', neuLaden, { once: true });
    else neuLaden();
  });
  const anmelden = () => navigator.serviceWorker.register('./sw.js').catch(() => { /* dann ohne Offline-Betrieb */ });
  // Gleich nach einem Update startet die App erst, wenn index.html nachgesehen hat – dann kann „load“ schon vorbei sein.
  if (document.readyState === 'complete') anmelden(); else window.addEventListener('load', anmelden);
}

// Tests geben Karten und Würfe vor: window.__TUTTO_TEST.zufall(f) ersetzt den Zufall des Geräts.
if (TEST) TEST.zufall = setzeZufall;

// ---------- Los ----------

leisteFaerben();
if (ich.name) speicherBehalten();
melden.start({ fassung: FASSUNG, alsApp: laeuftAlsApp, name: () => ich.name, tobi: beiTobi });
statistik.start();
profil.start({
  ich,
  S: () => S,
  ansicht: () => ansicht,
  mitNamen,
  hin(code) { schliesse(); anTisch(code, false); },
  async amTisch(tun) {
    schliesse();
    if (!(S && S.art === 'online' && S.stand)) {
      if (!nameOderBitte()) return;
      await anTisch(neuerCode(), true);
      if (!(S && S.art === 'online' && ansicht === 'lobby')) return;
    }
    tun();
  },
  klopft() { if (einst.vib !== 'aus' && navigator.vibrate) { try { navigator.vibrate([60, 60, 60]); } catch { /* egal */ } } },
  safari: () => istApple() && !laeuftAlsApp(),
});
freunde.start({
  name: () => ich.name,
  werte: () => statistik.fuerFreunde(),
  wo: () => (S && S.art === 'online' && S.stand && S.stand.phase !== 'lobby' ? (S.stand.phase === 'ende' ? 'ende' : 'tisch') : (wartet ? 'lobby' : (ansicht === 'spiel' ? 'training' : ansicht))),
});
renderStart();
setTimeout(frageWennFrei, TEST ? 30 : 1200);
if (!einladungAusAdresse()) {
  const ort = speicher.lies('tutto.ort');
  const t = speicher.lies('tutto.tisch');
  // Eine Einladung, bei der die App neu geladen hat, bevor es an den Tisch ging.
  const e = speicher.lies('tutto.eingeladen'), code = e && Date.now() - e.z < 3600000 ? codeAus(e.code) : '';
  if (code && !ich.name) { eingeladen = code; renderStart(); }
  if (ort === 'tisch' && t && t.code && ich.name) anTisch(t.code, false);
  else if (ort === 'training') starteTraining(false);
  else if (code && ich.name) anTisch(code, false);
  else if (gehtVonSelbst(t) && ich.name) { merkeFuerSpaeter(t.code); holeNach(); }
}

// Bis hierher gekommen: Diese Fassung läuft. Ab jetzt entscheidet die App selbst, wann sie neu lädt (index.html).
if (window.TUTTO) window.TUTTO.laeuft = true;
