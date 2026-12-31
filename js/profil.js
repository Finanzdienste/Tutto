/*
 * Was man von Freundesliste und Statistik sieht (Tutto t10): die Blätter „Freunde“, „Freund“ und „Deine Statistik“, die
 * Karten mit Einladungen und Fragen (Startseite, Lobby, Ergebnis) und die Freunde im Blatt „Freunde einladen“.
 *
 * Gezählt wird in js/statistik.js, mit dem Server spricht js/freunde.js. Hier wird nur gezeichnet und getippt.
 *
 * Ein Rang ist hier immer ein Würfel: Am Tisch sitzen höchstens sechs, und ein Würfel hat sechs Augen. Eine 1 ist ein
 * Sieg und golden umrandet – wie auf dem Filz ein Würfel, der zählt (README „Gestaltung“).
 *
 * Namen kommen von fremden Handys: Sie stehen nur als Text in der Seite (textContent).
 */
import { $, oeffne, beiBlatt, beimZumachen, blattOffen, toast, avatar, wuerfelSVG } from './dom.js';
import { zahlDE, reiheText } from './coach.js';
import { BOT_STUFEN, STUFEN_NAME } from './tisch.js';
import { MAX_PLAETZE } from './spiel.js';
import { statistik } from './statistik.js';
import { freunde } from './freunde.js';

/**
 * Was die App beisteuert: ich, S() die Sitzung, ansicht(), mitNamen(tun) – fragt vorher nach dem Namen, wenn er fehlt –,
 * hin(code) an einen Tisch, amTisch(tun) – macht vorher einen auf, wenn man an keinem sitzt –, klopft(), safari().
 */
let A = null;
let freund = '';               // wessen Blatt gerade offen ist
let art = '';                  // 't' | 'b': welche Partien die Statistik zeigt
const eingeladen = new Map();  // wer an den jetzigen Tisch schon eingeladen ist: Kennung → Code

// ---------- Bausteine ----------

function bau(tag, klasse, text) {
  const el = document.createElement(tag);
  if (klasse) el.className = klasse;
  if (text !== undefined) el.textContent = text;
  return el;
}
function knopf(klasse, text, tun, name) {
  const k = bau('button', klasse, text);
  k.type = 'button';
  if (name) k.setAttribute('aria-label', name);
  k.addEventListener('click', tun);
  return k;
}
/** Jeder Mensch behält überall seine Farbe: Sie folgt aus seiner Kennung. */
const farbe = (kennung) => Array.from(String(kennung)).reduce((s, z) => s + z.charCodeAt(0), 0) % 6;
const kopf = (name, kennung) => avatar({ name }, farbe(kennung));
/** Die Ränge als Würfel. */
function wuerfelReihe(raenge, klasse) {
  const el = bau('span', klasse);
  el.setAttribute('role', 'img');
  el.setAttribute('aria-label', `Letzte Plätze: ${raenge.join(', ')}`);
  el.innerHTML = raenge.map((r) => wuerfelSVG(r, r === 1 ? 'sieg' : '')).join('');
  return el;
}
const gezeichnet = new WeakMap();
/** Zeichnet nur, wenn sich etwas geändert hat – sonst verschwände beim Nachsehen ein Knopf unter dem Finger. */
function fuelle(el, stand, kinder) {
  const s = JSON.stringify(stand);
  if (gezeichnet.get(el) === s) return;
  gezeichnet.set(el, s);
  el.replaceChildren(...kinder());
}
const anteil = (s, p) => (p ? `${Math.round(100 * s / p)}\u00a0%` : '–');
const siege = (n) => (n === 1 ? 'Sieg' : 'Siege');
const partien = (n) => (n === 1 ? 'Partie' : 'Partien');
/** „12 Siege in 30 Partien“ */
const bilanzText = (w) => `${w.s || 'Noch kein'} ${siege(w.s || 1)} in ${zahlDE(w.p)} ${partien(w.p)}`;
const daText = (f) => (f.spielt ? 'spielt gerade' : (f.da ? 'gerade da' : ''));

/** Die große Zahl auf dem Filz: Siege, aus wie vielen Partien, und die letzten Ränge. */
function zeigeBilanz(el, w) {
  fuelle(el, [w.p, w.s, w.zuletzt], () => {
    const was = bau('p', 'was');
    was.append(bau('b', '', siege(w.s)), `in ${zahlDE(w.p)} ${partien(w.p)}, ${anteil(w.s, w.p)}`);
    const alles = [bau('span', 'gross', zahlDE(w.s)), was];
    if (w.zuletzt.length) alles.push(wuerfelReihe(w.zuletzt, 'reihe-w'), bau('p', 'dazu', 'Die letzten Plätze. Eine 1 ist ein Sieg.'));
    return alles;
  });
}
function zeigeZahlen(el, paare) {
  fuelle(el, paare, () => paare.map(([wert, text]) => { const d = bau('div'); d.append(bau('b', '', wert), bau('span', '', text)); return d; }));
}
const rekorde = (w) => [[zahlDE(w.stand), 'höchster Stand'], [zahlDE(w.zug), 'bester Zug'], [zahlDE(w.laengste), 'längste Siegesserie'], [zahlDE(w.tutto), w.tutto === 1 ? 'Tutto geschafft' : 'Tuttos geschafft']];

/** Eine Zeile mit Kopf, Name, kleinem Text und etwas rechts daneben. */
function zeile(bild, name, klein, rechts) {
  const li = bau('li'), wer = bau('span', 'wer');
  wer.append(bau('b', '', name), bau('small', '', klein));
  li.append(bild, wer);
  if (rechts) li.append(rechts);
  return li;
}

// ---------- Freunde: die Rangliste ----------

const meineWerte = () => statistik.fuerFreunde();
/** Du und deine Freunde, nach Siegen am Tisch; bei gleich vielen zählt die Quote. */
function rangliste(b) {
  const alle = [{ nr: freunde.nr || 'ich', wer: A.ich.name || 'Du', werte: meineWerte(), ich: true }, ...b.liste];
  alle.sort((x, y) => y.werte.s - x.werte.s || (y.werte.s / (y.werte.p || 1)) - (x.werte.s / (x.werte.p || 1)) || (x.ich ? -1 : 0) - (y.ich ? -1 : 0) || x.wer.localeCompare(y.wer, 'de'));
  let platz = 0;
  return alle.map((f, i) => { if (i === 0 || f.werte.s !== alle[i - 1].werte.s) platz = i + 1; return { ...f, platz }; });
}

function rangZeile(f) {
  const li = bau('li'), k = bau('button', 'rangzeile');
  k.type = 'button';
  const bild = kopf(f.wer, f.nr), wer = bau('span', 'wer'), name = bau('span', 'name'), da = daText(f);
  if (f.da || f.spielt) bild.classList.add('da');
  name.append(bau('b', '', f.ich ? `${f.wer} (du)` : f.wer));
  if (da) name.append(bau('small', 'da', da));
  wer.append(name);
  if (f.wartet) wer.append(bau('small', '', 'wartet auf Internet'));
  else if (f.werte.zuletzt.length) wer.append(wuerfelReihe(f.werte.zuletzt.slice(-6), 'mini reihe-m'));
  else wer.append(bau('small', '', 'noch keine Partie am Tisch'));
  const zahl = bau('span', 'siege');
  zahl.append(bau('b', '', zahlDE(f.werte.s)), bau('small', '', `von ${zahlDE(f.werte.p)}`));
  zahl.setAttribute('aria-label', `${zahlDE(f.werte.s)} ${siege(f.werte.s)} in ${zahlDE(f.werte.p)} ${partien(f.werte.p)}`);
  k.append(bau('span', 'rang', `${f.platz}.`), bild, wer, zahl);
  k.addEventListener('click', () => { if (f.ich) { art = 't'; oeffne('blatt-statistik'); } else { freund = f.nr; oeffne('blatt-freund'); } });
  li.append(k);
  return li;
}

/** Mit wem man schon gespielt hat, ohne befreundet zu sein – die Neuesten zuerst. Nur wer die Freundesliste schon kennt (ab t10). */
function bekannte(b) {
  const gegen = statistik.summen().gegen, weg = new Set([freunde.nr, ...b.liste.map((f) => f.nr), ...b.anfragen.map((f) => f.nr)]);
  const je = new Map();
  for (const [id, l] of Object.entries(statistik.leute())) {
    if (!l.f || weg.has(l.f)) continue;
    const g = gegen[id] || { p: 0, zeit: 0 }, alt = je.get(l.f) || { nr: l.f, wer: l.n, p: 0, zeit: -1 };
    je.set(l.f, { nr: l.f, wer: g.zeit >= alt.zeit ? l.n : alt.wer, p: alt.p + g.p, zeit: Math.max(alt.zeit, g.zeit) });
  }
  return [...je.values()].sort((x, y) => y.zeit - x.zeit).slice(0, 6);
}

/** „Hinzufügen“: fragen, ob er möchte. Ohne eigenen Namen wüsste er nicht, wer fragt. */
function frage(leute) {
  A.mitNamen(() => {
    for (const f of leute) freunde.fragen(f.nr, f.wer);
    toast(leute.length === 1 ? `${leute[0].wer} ist gefragt. Sagt ${leute[0].wer} Ja, seht ihr euch in der Liste.` : 'Alle sind gefragt. Wer Ja sagt, steht in deiner Liste.');
  });
}
const frageKnopf = (f, gefragt) => {
  const k = knopf('knopf schmal', gefragt ? 'Gefragt' : 'Hinzufügen', () => frage([f]), gefragt ? `${f.wer} ist gefragt` : `${f.wer} hinzufügen`);
  k.disabled = gefragt;
  return k;
};

function renderFreunde() {
  const b = freunde.blick(), hat = b.liste.length > 0, leute = bekannte(b);
  zeigePost($('post-freunde'), karten('freunde', b));
  $('freunde-leer').hidden = hat || $('post-freunde').childElementCount > 0;
  $('freunde-rang').hidden = !hat;
  if (hat) { const r = rangliste(b); fuelle($('freunde-liste'), r, () => r.map(rangZeile)); }
  $('freunde-bekannt').hidden = !leute.length;
  fuelle($('freunde-bekannt-liste'), leute.map((l) => [l, b.gefragt.has(l.nr)]), () => leute.map((l) => zeile(kopf(l.wer, l.nr), l.wer, l.p ? `${l.p} ${partien(l.p)} zusammen` : 'saß mit dir am Tisch', frageKnopf(l, b.gefragt.has(l.nr)))));
  $('freunde-wartet').hidden = !b.wartet && !b.linkWartet;
  $('freunde-safari').hidden = !A.safari();
  $('freunde-weg').hidden = !b.an;
}

// ---------- Ein Freund ----------

function renderFreund() {
  const f = freunde.blick().liste.find((x) => x.nr === freund);
  if (!f) { setTimeout(() => { if (blattOffen() === 'blatt-freund') oeffne('blatt-freunde'); }, 0); return; }
  $('freund-h').textContent = f.wer;
  $('freund-da').textContent = f.wartet ? 'Sobald du Internet hast, erfährt das auch der andere.' : (f.spielt ? 'Spielt gerade am Tisch.' : (f.da ? 'Hat Tutto gerade offen.' : 'Hat Tutto gerade nicht offen.'));
  const w = f.werte;
  $('freund-bilanz').hidden = $('freund-zahlen').hidden = !w.p;
  if (w.p) { zeigeBilanz($('freund-bilanz'), w); zeigeZahlen($('freund-zahlen'), rekorde(w)); }
  // „Ihr beide“ zählt das eigene Handy: alle Partien, in denen dieser Freund mit am Tisch saß.
  const gegen = statistik.summen().gegen, zusammen = { p: 0, vorn: 0, hinten: 0 };
  for (const [id, l] of Object.entries(statistik.leute())) if (l.f === f.nr && gegen[id]) for (const k of ['p', 'vorn', 'hinten']) zusammen[k] += gegen[id][k];
  $('freund-beide').hidden = !zusammen.p;
  zeigeZahlen($('freund-beide-zahlen'), [[zahlDE(zusammen.vorn), 'mal lagst du vorn'], [zahlDE(zusammen.hinten), `mal lag ${f.wer} vorn`], [zahlDE(zusammen.p), `${partien(zusammen.p)} zusammen`]]);
  const s = A.S(), sitzt = !!s && s.art === 'online' && !!s.stand && s.stand.plaetze.some((p) => p.freund === f.nr);
  $('freund-einladen').hidden = !!f.wartet || sitzt;
}

// ---------- Statistik ----------

const TAG = 86400;
function wann(z) {
  const d = new Date(z * 1000), heute = new Date(); heute.setHours(0, 0, 0, 0);
  const uhr = d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }), vor = Math.ceil((heute.getTime() / 1000 - z) / TAG);
  if (vor <= 0) return `heute, ${uhr}`;
  return vor === 1 ? `gestern, ${uhr}` : d.toLocaleDateString('de-DE', { day: 'numeric', month: 'short', ...(d.getFullYear() === heute.getFullYear() ? {} : { year: 'numeric' }) });
}

function partieZeile(e, leute) {
  const bots = e.n - 1 - (e.m || []).length;
  const mit = (e.m || []).map(([id]) => (leute[id] && leute[id].n) || 'Jemand');
  if (bots) mit.push(bots === 1 ? 'einen Bot' : `${bots} Bots`);
  const aus = e.r === 1 ? 'Gewonnen' : (e.n === 2 ? 'Verloren' : `Platz ${e.r} von ${e.n}`);
  const li = zeile(wuerfelReihe([e.r], 'rangwuerfel'), `${aus} gegen ${reiheText(mit)}`, `${wann(e.z)} · ${zahlDE(e.p)} Punkte${e.st ? ` · ${STUFEN_NAME[e.st]}` : ''}`);
  li.classList.add('partie');
  return li;
}

function renderStatistik() {
  const s = statistik.summen(), leute = statistik.leute();
  if (!art) art = s.t.p || !s.b.p ? 't' : 'b';
  for (const k of document.querySelectorAll('#blatt-statistik [data-art]')) k.setAttribute('aria-pressed', String(k.dataset.art === art));
  const w = s[art];
  $('statistik-leer').hidden = !!w.p;
  $('statistik-leer').textContent = art === 't' ? 'Mit anderen am Tisch hast du noch keine Partie zu Ende gespielt. Ab jetzt zählt jede mit.' : 'Gegen Bots hast du noch keine Partie zu Ende gespielt. Ab jetzt zählt jede mit.';
  $('statistik-bilanz').hidden = $('statistik-zahlen').hidden = !w.p;
  if (w.p) { zeigeBilanz($('statistik-bilanz'), w); zeigeZahlen($('statistik-zahlen'), rekorde(w)); }
  $('statistik-stufen').hidden = art !== 'b' || !w.p;
  fuelle($('statistik-stufen-liste'), s.stufen, () => BOT_STUFEN.map((st, i) => {
    const [p, g] = s.stufen[st], bild = bau('span', 'rangwuerfel');
    bild.innerHTML = wuerfelSVG(i + 1);
    return zeile(bild, STUFEN_NAME[st], p ? bilanzText({ p, s: g }) : 'noch nicht gespielt', bau('span', 'stand', anteil(g, p)));
  }));
  const gegen = Object.entries(s.gegen).sort((x, y) => y[1].p - x[1].p || y[1].zeit - x[1].zeit).slice(0, 12);
  $('statistik-gegen').hidden = art !== 't' || !gegen.length;
  fuelle($('statistik-gegen-liste'), [gegen, leute], () => gegen.map(([id, g]) => {
    const l = leute[id] || {}, name = l.n || 'Jemand', stand = bau('span', 'stand', `${g.vorn} : ${g.hinten}`);
    stand.setAttribute('aria-label', `${g.vorn}-mal du vorn, ${g.hinten}-mal ${name}`);
    return zeile(kopf(name, l.f || id), `Du und ${name}`, `${g.p} ${partien(g.p)} zusammen`, stand);
  }));
  const letzte = statistik.partien(art, 20);
  $('statistik-letzte').hidden = !letzte.length;
  fuelle($('statistik-letzte-liste'), [letzte, leute, new Date().toDateString()], () => letzte.map((e) => partieZeile(e, leute)));
  $('statistik-safari').hidden = !A.safari();
  $('statistik-null').hidden = !s.t.p && !s.b.p;
}

// ---------- Post: Einladungen und Fragen ----------

const WAS_FREUNDE_SEHEN = 'Ihr seht dann gegenseitig eure Siege und wer gerade da ist.';
/** Was an diesem Ort auf eine Antwort wartet. Eine Einladung an den Tisch steht nur da, wo man nicht schon an einem sitzt. */
function karten(ort, b) {
  const k = [], s = A.S();
  if ((ort === 'start' || ort === 'freunde') && !(s && s.art === 'online')) {
    for (const e of b.einladungen) {
      const voll = e.phase === 'lobby' && e.sitzen >= MAX_PLAETZE;
      k.push({
        was: 'tisch', nr: e.nr, wer: e.wer, betont: true, titel: `${e.wer} lädt dich ein`,
        text: voll ? 'Der Tisch ist gerade voll. Zuschauen geht trotzdem.' : { lobby: 'Der Tisch ist offen. Setz dich dazu.', spiel: 'Die Partie läuft gerade. Du kannst zuschauen oder für einen Bot einsteigen.', ende: 'Eine Partie ist gerade zu Ende. Komm dazu.' }[e.phase],
        ja: e.phase === 'lobby' && !voll ? 'Mitspielen' : 'An den Tisch', nein: 'Nein danke', code: e.code,
      });
    }
  }
  if (b.link) k.push({ was: 'link', nr: b.link.nr, wer: b.link.wer, betont: true, titel: `Mit ${b.link.wer} befreundet sein?`, text: `${b.link.wer} hat dich eingeladen. ${WAS_FREUNDE_SEHEN}`, ja: 'Ja, gern', nein: 'Nein' });
  for (const f of b.anfragen) if (!b.link || b.link.nr !== f.nr) k.push({ was: 'frage', nr: f.nr, wer: f.wer, titel: `Mit ${f.wer} befreundet sein?`, text: `${f.wer} hat dich gefragt. ${WAS_FREUNDE_SEHEN}`, ja: 'Ja, gern', nein: 'Nein' });
  return k;
}

function antworte(k, ja) {
  if (k.was === 'tisch') {
    freunde.einladungWeg(k.nr);
    if (ja) A.hin(k.code);
  } else if (!ja) { if (k.was === 'link') freunde.linkNein(); else freunde.antworte(k.nr, false); }
  else A.mitNamen(() => (k.was === 'link' ? freunde.linkJa() : freunde.antworte(k.nr, true)));
}

function zeigePost(el, liste) {
  el.hidden = !liste.length;
  fuelle(el, liste, () => liste.map((k) => {
    const s = bau('section', `kachel${k.betont ? ' betont' : ''}`), oben = bau('div', 'post-kopf'), worte = bau('div'), unten = bau('div', 'reihe');
    s.dataset.was = k.was;
    worte.append(bau('h2', '', k.titel), bau('p', 'klein', k.text));
    oben.append(kopf(k.wer, k.nr), worte);
    unten.append(knopf('knopf haupt', k.ja, () => antworte(k, true)), knopf('knopf schmal', k.nein, () => antworte(k, false)));
    s.append(oben, unten);
    return s;
  }));
}

// ---------- Was sonst noch davon zu sehen ist ----------

/** Wer am Tisch sitzt und noch nicht befreundet ist. */
function neueAmTisch(b) {
  const s = A.S();
  if (!s || s.art !== 'online' || !s.stand || s.lage.platz < 0) return [];
  const kennt = new Set([freunde.nr, ...b.liste.map((f) => f.nr), ...b.anfragen.map((f) => f.nr), ...b.gefragt]);
  return s.stand.plaetze.filter((p) => p.art === 'mensch' && p.id !== A.ich.id && /^[0-9a-f]{24}$/.test(p.freund || '') && !kennt.has(p.freund)).map((p) => ({ nr: p.freund, wer: p.name }));
}

function renderEnde() {
  const s = A.S();
  if (!s || !s.stand || s.stand.phase !== 'ende') return;
  const b = freunde.blick(), online = s.art === 'online', neue = online ? neueAmTisch(b) : [];
  zeigePost($('post-ende'), online ? karten('ende', b) : []);
  $('ende-freund').hidden = !neue.length;
  if (neue.length) $('ende-freund-text').textContent = `${reiheText(neue.map((n) => n.wer))} ${neue.length === 1 ? 'steht' : 'stehen'} noch nicht in deiner Freundesliste.`;
  // Was gerade gezählt wurde: am Tisch die Partien mit anderen, sonst die gegen Bots.
  const summen = statistik.summen(), hier = online && s.stand.plaetze.some((p) => p.art === 'mensch' && p.id !== A.ich.id) ? 't' : 'b', w = summen[hier];
  $('ende-statistik').hidden = !w.p || (online && s.lage.platz < 0);
  $('ende-statistik').textContent = `${hier === 't' ? 'Am Tisch' : 'Gegen Bots'} bisher: ${bilanzText(w)}`;
  $('ende-statistik').dataset.art = hier;
}

function renderStartzeilen(b) {
  const n = b.anfragen.length, da = b.liste.filter((f) => f.da || f.spielt);
  $('freunde-zaehler').hidden = !n;
  $('freunde-zaehler').textContent = String(n);
  let text = 'Rangliste und schnell einladen';
  if (n) text = n === 1 ? `${b.anfragen[0].wer} hat dich gefragt` : `${n} haben dich gefragt`;
  else if (da.length === 1) text = da[0].spielt ? `${da[0].wer} spielt gerade` : `${da[0].wer} ist gerade da`;
  else if (da.length === 2) text = `${da[0].wer} und ${da[1].wer} sind da`;
  else if (da.length) text = `${da.length} sind gerade da`;
  else if (b.liste.length) text = b.liste.length === 1 ? `Du und ${b.liste[0].wer}` : `Rangliste mit ${b.liste.length} Freunden`;
  $('freunde-knopf-klein').textContent = text;
  const s = statistik.summen();
  $('statistik-knopf-klein').textContent = s.t.p ? bilanzText(s.t) : (s.b.p ? `${bilanzText(s.b)} gegen Bots` : 'Siege, Rekorde, letzte Partien');
}

/** Im Blatt „Freunde einladen“, wenn man an einem Tisch sitzt: wer aus der Liste gleich dazukommen soll. */
function renderEinladen() {
  const s = A.S(), b = freunde.blick();
  const l = s && s.art === 'online' && s.stand ? b.liste.filter((f) => !f.wartet).sort((x, y) => (y.da ? 1 : 0) - (x.da ? 1 : 0)) : [];
  $('einladen-freunde').hidden = !l.length;
  if (!l.length) return;
  const sitzt = new Set(s.stand.plaetze.map((p) => p.freund));
  fuelle($('einladen-freunde-liste'), l.map((f) => [f.nr, f.wer, daText(f), sitzt.has(f.nr), eingeladen.get(f.nr) === s.code]), () => l.map((f) => {
    const hier = sitzt.has(f.nr), schon = eingeladen.get(f.nr) === s.code;
    const k = hier ? null : knopf('knopf schmal', schon ? 'Eingeladen' : 'Einladen', () => ladeEin(f), schon ? `${f.wer} ist eingeladen` : `${f.wer} einladen`);
    if (k) k.disabled = schon;
    const bild = kopf(f.wer, f.nr);
    if (f.da) bild.classList.add('da');
    return zeile(bild, f.wer, hier ? 'sitzt mit am Tisch' : (daText(f) || 'hat Tutto gerade nicht offen'), k);
  }));
}

/** Einen Freund an den Tisch einladen, an dem man sitzt. */
async function ladeEin(f) {
  const s = A.S();
  if (!s || s.art !== 'online') return;
  eingeladen.set(f.nr, s.code);
  renderEinladen();
  try {
    await freunde.einladen(f.nr, s.code);
    toast(f.da ? `${f.wer} ist eingeladen.` : `${f.wer} sieht die Einladung, sobald Tutto dort offen ist. Schreib am besten kurz.`);
  } catch (e) {
    eingeladen.delete(f.nr);
    toast(e.message);
  }
  if (blattOffen() === 'blatt-einladen') renderEinladen();
}

/** Mitten im Spiel gegen Bots: eine Zeile, falls jemand an den Tisch bittet. Das Spiel gegen die Bots bleibt gemerkt. */
function renderSpielzeile(b) {
  const s = A.S(), e = s && s.art === 'training' ? b.einladungen[0] : null;
  $('spiel-post').hidden = !e;
  if (e) $('spiel-post-text').textContent = `${e.wer} lädt dich an den Tisch ein.`;
}

/** Zeichnet, was gerade zu sehen ist. */
function zeichne() {
  if (!A) return;
  const b = freunde.blick(), ansicht = A.ansicht();
  if (ansicht === 'start') { zeigePost($('post-start'), karten('start', b)); renderStartzeilen(b); }
  if (ansicht === 'lobby') zeigePost($('post-lobby'), karten('lobby', b));
  if (ansicht === 'spiel') { renderSpielzeile(b); renderEnde(); }
  const offen = blattOffen();
  if (offen === 'blatt-freunde') renderFreunde();
  else if (offen === 'blatt-freund') renderFreund();
  else if (offen === 'blatt-statistik') renderStatistik();
  else if (offen === 'blatt-einladen') renderEinladen();
}

const fragenZu = () => { for (const id of ['freunde-weg-frage', 'freund-weg-frage', 'statistik-null-frage']) $(id).hidden = true; };

export const profil = {
  start(app) {
    A = app;
    beiBlatt('blatt-freunde', () => { fragenZu(); renderFreunde(); freunde.abgleich(); });
    beiBlatt('blatt-freund', () => { fragenZu(); renderFreund(); });
    beiBlatt('blatt-statistik', () => { fragenZu(); renderStatistik(); });
    beiBlatt('blatt-ende', renderEnde);
    beimZumachen(() => { fragenZu(); art = ''; });
    $('freunde-einladen').addEventListener('click', () => oeffne('blatt-einladen'));
    $('freund-einladen').addEventListener('click', () => { const f = freunde.blick().liste.find((x) => x.nr === freund); if (f) A.amTisch(() => ladeEin(f)); });
    $('freund-weg').addEventListener('click', () => { $('freund-weg-frage').hidden = false; });
    $('freund-weg-ja').addEventListener('click', () => { freunde.entferne(freund); oeffne('blatt-freunde'); });
    $('freunde-weg').addEventListener('click', () => { $('freunde-weg-frage').hidden = false; });
    $('freunde-weg-ja').addEventListener('click', () => { freunde.loesche(); fragenZu(); renderFreunde(); toast('Die Freundesliste ist leer.'); });
    for (const k of document.querySelectorAll('#blatt-statistik [data-art]')) k.addEventListener('click', () => { art = k.dataset.art; renderStatistik(); });
    $('statistik-null').addEventListener('click', () => { $('statistik-null-frage').hidden = false; });
    $('statistik-null-ja').addEventListener('click', () => { statistik.zuruecksetzen(); fragenZu(); renderStatistik(); zeichne(); freunde.abgleich(); toast('Alles auf null.'); });
    $('ende-freund-knopf').addEventListener('click', () => { const neue = neueAmTisch(freunde.blick()); if (neue.length) frage(neue); });
    // Aus dem Ergebnis heraus geht die Statistik gleich bei den richtigen Partien auf.
    $('ende-statistik').addEventListener('click', () => { art = $('ende-statistik').dataset.art; });
    $('spiel-post-knopf').addEventListener('click', () => { const e = freunde.blick().einladungen[0]; if (e) { freunde.einladungWeg(e.nr); A.hin(e.code); } });
    freunde.an((was, mehr) => {
      if (was === 'freund') toast(`${mehr.wer} steht jetzt in deiner Freundesliste.`);
      else if (was === 'hinweis') toast(mehr, 5000);
      else if (was === 'einladung') A.klopft();
      zeichne();
    });
  },
  zeichne,
  einladen: renderEinladen,
};
