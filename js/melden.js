/*
 * Was Tobi von der Nutzung sieht – für seine Übersicht „Meine Apps“ (Repo Finanzdienste/Apps, Karte Tutto;
 * Tutto t3, 30.12.2026).
 *
 * Tobi: „Außerdem will ich die Nutzung im Detail unter meine Apps sehen können“.
 *
 * Zwei Stufen:
 *
 *   Ohne Namen, immer. Jedes Gerät meldet einmal am Tag, dass Tutto offen war, und jede beendete
 *   Trainingspartie – als bloße Zahl je Tag, ohne Kennung (tutto_zaehlen; jede Meldung trägt nur eine zufällige
 *   Nummer, damit nichts doppelt zählt). Die Partien am Online-Tisch zählt der Server selbst.
 *
 *   Mit Namen, nur nach „Okay“. Wann und wie lange die App offen ist und wo man gerade ist (Startseite, Lobby,
 *   Tisch, Training) – je zwei Minuten und Ort ein Zeitpunkt –, dazu was passiert: Tisch aufgemacht, an einen
 *   Tisch gesetzt, Partie gestartet, Partie beendet (eigener Platz, eigene Punkte), Training beendet, als App
 *   installiert (tutto_melden). Nie einzelne Würfe oder Entscheidungen, nie Namen oder Punkte der anderen am
 *   Tisch, nie der Code eines Tischs.
 *
 * Wer wann spielt, ist Sache dessen, der spielt: Die App fragt jeden einmal („Darf Tobi sehen, wie du
 * spielst?“, js/app.js), später steht es auf der Startseite unter „Was Tobi sieht“. „Lieber nicht“ löscht auch,
 * was schon bei Tobi liegt (tutto_vergessen). Tobis eigene Geräte fragt die App nicht – dort meldet sie immer.
 *
 * Ohne Netz bleibt alles auf dem Gerät (tutto.melden, höchstens 300 Zeitpunkte und 300 Ereignisse) und geht
 * beim Ereignis „online“, beim Zurückkommen, mit dem nächsten Zeitpunkt und beim nächsten Start hinaus. Doppelt
 * kommt nichts an: Der Server nimmt je Gerät, zwei Minuten und Ort eine Zeile, und jedes Ereignis und jede
 * Zählung hat eine zufällige Nummer. Das SQL steht in supabase/tutto.sql („Nutzung“).
 *
 * Gemeldet wird nur von echten Geräten (Live-Adresse, kein ferngesteuerter Browser); die Tests schalten es mit
 * {melden: true} ein.
 */
import { SERVER } from './config.js';
import { TEST } from './dom.js';

const SPEICHER = 'tutto.melden';
/** Je so lange ein Zeitpunkt, solange die App vorn ist. */
export const TAKT = 2 * 60 * 1000;
const MAX = 300, MAX_ZAHLEN = 60, MAX_SCHON = 24;
const ORTE = ['start', 'lobby', 'tisch', 'training'];
const EREIGNISSE = ['tisch_neu', 'tisch_dazu', 'partie_start', 'partie_ende', 'training_ende', 'installiert'];

let um = null;                // was die App beisteuert: {fassung, alsApp(), name(), tobi()}
let wo = 'start';
let uhr = null, baldUhr = null, laeuft = null;

/** { id, antwort: '' | 'ja' | 'nein', am, eimer, wo, zeiten: [], tun: [], vergessen, tag, zahlen: [], schon: [] } */
const lies = () => { try { const s = JSON.parse(localStorage.getItem(SPEICHER)); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { return {}; } };
const schreib = (s) => { try { localStorage.setItem(SPEICHER, JSON.stringify(s)); } catch { /* ohne Speicher wird nichts gemerkt */ } };
const liste = (x) => (Array.isArray(x) ? x : []);
const zufall = (n) => Array.from(window.crypto.getRandomValues(new Uint8Array(n)), (b) => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
const BERLIN = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' });
const takt = () => (TEST && Number(TEST.meldenTakt)) || TAKT;

/** Nur auf echten Geräten. */
export const echt = () => (TEST ? TEST.melden === true : location.hostname === 'finanzdienste.github.io' && !navigator.webdriver);
/** Darf mit Namen gemeldet werden? Auf Tobis Geräten immer, sonst nach „Okay“. */
const genau = (s = lies()) => !!um && echt() && (um.tobi() || s.antwort === 'ja');

/** Die zufällige Kennung dieses Geräts fürs Melden – nicht die, mit der es am Tisch sitzt. */
function kennung(s) {
  if (!/^[a-z0-9]{24}$/.test(s.id || '')) s.id = zufall(24);
  return s.id;
}

/** Diesen Moment merken: einmal am Tag ohne Namen, und – wenn erlaubt – je zwei Minuten und Ort mit Namen. */
function puls() {
  if (!um || !echt() || document.visibilityState !== 'visible') return;
  const jetzt = Date.now(), s = lies();
  let neu = false;
  const tag = BERLIN.format(new Date(jetzt));
  if (s.tag !== tag) {
    s.tag = tag;
    s.zahlen = [...liste(s.zahlen), { nr: zufall(16), tag, was: 'offen' }].slice(-MAX_ZAHLEN);
    neu = true;
  }
  if (genau(s)) {
    const eimer = Math.floor(jetzt / takt());
    if (s.eimer !== eimer || s.wo !== wo) {
      s.eimer = eimer; s.wo = wo;
      s.zeiten = [...liste(s.zeiten), { zeit: new Date(jetzt).toISOString(), wo }].slice(-MAX);
      neu = true;
    }
  }
  if (neu) { kennung(s); schreib(s); }
  bald();
}

/** Schicken, sobald einen Augenblick nichts mehr dazukommt. */
function bald() {
  clearTimeout(baldUhr);
  baldUhr = setTimeout(() => { baldUhr = null; schicken(); }, TEST && TEST.meldenWarten !== undefined ? Number(TEST.meldenWarten) : 3000);
}

/**
 * Schickt, was offen ist. Wirft nie; läuft schon ein Versand, wartet dieser Aufruf auf ihn.
 * weg: Die App geht gerade in den Hintergrund – die Anfrage darf das Seitenende überleben.
 */
function schicken({ weg = false } = {}) {
  clearTimeout(baldUhr);
  baldUhr = null;
  if (!laeuft) laeuft = senden(weg).finally(() => { laeuft = null; });
  return laeuft;
}

async function senden(weg) {
  if (!um || !echt()) return;
  const post = (funktion, body) => fetch(`${SERVER.url}/rest/v1/rpc/${funktion}`, {
    method: 'POST', keepalive: weg, cache: 'no-store',
    headers: { 'Content-Type': 'application/json', apikey: SERVER.key },
    body: JSON.stringify(body),
  });
  // Angenommen oder für immer abgelehnt (400: etwas, das der Server nicht kennt) – beides bleibt nicht liegen.
  const erledigt = (res) => res.ok || res.status === 400;
  try {
    let s = lies();
    if (s.vergessen) {
      if (!erledigt(await post('tutto_vergessen', { p_geraet: kennung(s) }))) return;
      s = lies(); s.vergessen = false; schreib(s);
    }
    const zahlen = liste(s.zahlen).slice(0, MAX_ZAHLEN);
    if (zahlen.length && erledigt(await post('tutto_zaehlen', { p_zahlen: zahlen }))) {
      const fort = new Set(zahlen.map((z) => z.nr));
      s = lies(); s.zahlen = liste(s.zahlen).filter((z) => !fort.has(z.nr)); schreib(s);
    }
    s = lies();
    if (!genau(s)) return;
    const zeiten = liste(s.zeiten).slice(0, MAX), tun = liste(s.tun).slice(0, MAX);
    if (!zeiten.length && !tun.length) return;
    // Tobis eigenes Gerät ohne Namen in der App heißt „Tobi“ – sonst stünde es in seiner Übersicht als „Gerät 3F2A“.
    const res = await post('tutto_melden', {
      p_geraet: kennung(s), p_wer: String(um.name() || (um.tobi() ? 'Tobi' : '')), p_fassung: um.fassung, p_als_app: !!um.alsApp(),
      p_zeiten: zeiten, p_tun: tun.map(({ nr, zeit, was, mehr }) => ({ nr, zeit, was, mehr })),
    });
    if (!erledigt(res)) return;
    // Was inzwischen dazukam, bleibt. Hat jemand inzwischen „Lieber nicht“ gesagt, ist ohnehin alles leer.
    const zeitWeg = new Set(zeiten.map((z) => `${z.zeit}|${z.wo}`)), tunWeg = new Set(tun.map((t) => t.nr));
    s = lies();
    s.zeiten = liste(s.zeiten).filter((z) => !zeitWeg.has(`${z.zeit}|${z.wo}`));
    s.tun = liste(s.tun).filter((t) => !tunWeg.has(t.nr));
    schreib(s);
  } catch { /* kein Netz: Es bleibt liegen und geht beim nächsten Anlass hinaus. */ }
}

export const melden = {
  /** Beim Start der App. angaben: {fassung, alsApp(), name(), tobi()}. */
  start(angaben) {
    um = angaben;
    if (!echt()) return;
    puls();
    schicken();
    if (!uhr) uhr = setInterval(puls, takt());
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') puls(); else schicken({ weg: true }); });
    window.addEventListener('online', () => schicken());
  },
  /** Wo man gerade ist: 'start' | 'lobby' | 'tisch' | 'training'. */
  ort(neu) {
    if (!ORTE.includes(neu)) return;
    wo = neu;
    puls();
  },
  /** Etwas ist passiert (siehe EREIGNISSE) – gemerkt nur, wenn mit Namen gemeldet werden darf. */
  tu(was, mehr = '') {
    if (!EREIGNISSE.includes(was) || !genau()) return;
    const s = lies();
    s.tun = [...liste(s.tun), { nr: zufall(12), zeit: new Date().toISOString(), was, mehr: String(mehr).replace(/\s+/g, ' ').trim().slice(0, 120) }].slice(-MAX);
    kennung(s); schreib(s);
    bald();
  },
  /** Ohne Namen zählen: 'training' (eine Trainingspartie ist zu Ende). „offen“ zählt puls() selbst. */
  zaehle(was) {
    if (was !== 'training' || !um || !echt()) return;
    const s = lies();
    s.zahlen = [...liste(s.zahlen), { nr: zufall(16), tag: BERLIN.format(new Date()), was }].slice(-MAX_ZAHLEN);
    schreib(s);
    bald();
  },
  /** true beim ersten Mal für diesen Schlüssel – damit eine Partie nach dem Neuladen nicht noch einmal gemeldet wird. */
  einmal(schluessel) {
    const s = lies(), schon = liste(s.schon);
    if (schon.includes(schluessel)) return false;
    s.schon = [...schon, schluessel].slice(-MAX_SCHON);
    schreib(s);
    return true;
  },
  /** '' (noch nicht gefragt), 'ja' oder 'nein'. */
  antwort: () => lies().antwort || '',
  /** Soll die App fragen? Nur echte Geräte, nicht Tobis eigene, und nur, solange keine Antwort da ist. */
  sollFragen: () => !!um && echt() && !um.tobi() && !lies().antwort,
  /** Gibt es hier überhaupt etwas zu entscheiden (dann steht „Was Tobi sieht“ auf der Startseite)? */
  fragbar: () => !!um && echt() && !um.tobi(),
  /** „Okay“ oder „Lieber nicht“. Ein Nein nach einem Ja löscht auch, was schon bei Tobi liegt. */
  antworte(ja) {
    const s = lies(), vorher = s.antwort;
    s.antwort = ja ? 'ja' : 'nein';
    s.am = new Date().toISOString();
    if (ja) s.vergessen = false;
    else { s.zeiten = []; s.tun = []; s.eimer = null; s.vergessen = !!s.vergessen || vorher === 'ja'; }
    kennung(s); schreib(s);
    if (ja) puls(); else schicken();
  },
  schicken,
};
