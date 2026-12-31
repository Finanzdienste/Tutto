/*
 * Die Freundesliste (Tutto t10) – was sie sich merkt und wie sie mit dem Server spricht. Zu sehen ist sie in js/profil.js.
 *
 * Tobi, 31.12.2026: „Lass doch machen dass man auch ne Freundesliste haben kann und dass Siege usw getrackt werden
 * und so“. README „Freundesliste“, SQL in supabase/tutto.sql („Freunde“).
 *
 * Ohne Anmeldung: Das Handy denkt sich einmal einen geheimen Schlüssel aus. Aus ihm folgen zwei Zeichen, die der
 * Server genauso ausrechnet:
 *   nr    die Kennung, unter der einen andere kennen. Sie steht am eigenen Platz am Tisch – wer sie hat, kann fragen,
 *         ob man befreundet sein möchte, sonst nichts.
 *   link  das Zeichen im eigenen Freundeslink. Wer ihn antippt und Ja sagt, ist befreundet.
 *
 * Befreundet ist man erst, wenn beide Ja gesagt haben (den Link zu verschicken ist ein Ja). Vorher liegt vom eigenen
 * Handy nichts beim Server: Das Profil – Name, Siege und Rekorde, ob man gerade da ist – entsteht, sobald man selbst
 * jemanden fragt, Ja sagt oder seinen Link verschickt. Wer nur an einem Tisch saß, sieht nach, ob ihn jemand gefragt
 * hat; das hinterlässt keine Spur.
 *
 * Ohne Netz: Die Liste bleibt, wie sie zuletzt war. Fragen, antworten und entfernen gehen trotzdem – sie stehen in
 * offen und gehen hinaus, sobald Netz da ist (Ereignis online, beim Zurückkommen, beim nächsten Nachsehen). Kommt etwas
 * doppelt an, ändert sich nichts. Nur an den Tisch einladen geht allein mit Netz.
 *
 * Auf dem Handy (tutto.freunde):
 *   s                      der Schlüssel
 *   an                     es gibt ein Profil
 *   sass                   saß schon an einem Online-Tisch (nur dann kann überhaupt jemand gefragt haben)
 *   liste, anfragen, gefragt, einladungen, um    der letzte Blick des Servers, und wann
 *   offen                  [{was, an, wer}] – was noch hinaus muss
 *   link                   {z, wer?, nr?} – ein geöffneter Freundeslink, der auf Antwort wartet; ja: schon Ja gesagt;
 *                          seit: Der Server kennt ihn (noch) nicht, seit wann die App nachsieht
 *   weg                    Schlüssel, deren Profil noch zu löschen ist
 */
import { TEST } from './dom.js';
import { rpc, Netzfehler, Serverfehler } from './netz.js';
import { saubererName } from './tisch.js';

const SPEICHER = 'tutto.freunde';
/** So oft sieht die App nach, je nachdem, wo man ist (Sekunden). Ohne Freunde und ohne Tisch reicht einmal in der Minute. */
const TAKT = { start: 10, lobby: 10, ende: 8, training: 15, tisch: 30 };
/** So lange gilt „gerade da“, wenn nichts Neues vom Server kommt. */
const DA_MS = 100000;
/** So lange sieht die App nach einem Freundeslink, den der Server nicht kennt: Vielleicht hat, wer ihn schickt, gerade kein Netz. */
const LINK_MS = 86400000;
const tempo = () => (TEST && TEST.takt ? TEST.takt : 1);

let um = null;                 // was die App beisteuert: {name(), werte(), wo()}
let meine = { s: '', nr: '', link: '' };
let laeuft = null, nochmal = false, uhr = 0;
const hoerer = [];

const liste = (x) => (Array.isArray(x) ? x : []);
const lies = () => { try { const s = JSON.parse(localStorage.getItem(SPEICHER)); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { return {}; } };
const schreib = (s) => { try { localStorage.setItem(SPEICHER, JSON.stringify(s)); } catch { /* ohne Speicher keine Freundesliste */ } };
const istNr = (x) => /^[0-9a-f]{24}$/.test(x || '');
const melde = (was, mehr) => { for (const fn of hoerer) fn(was, mehr); };

// ---------- Schlüssel und Kennungen ----------

const zufall = (n) => Array.from(window.crypto.getRandomValues(new Uint8Array(n)), (b) => 'abcdefghijklmnopqrstuvwxyz012345'[b % 32]).join('');
const hash = async (text) => Array.from(new Uint8Array(await window.crypto.subtle.digest('SHA-256', new window.TextEncoder().encode(text))), (b) => b.toString(16).padStart(2, '0')).join('');

/** Sorgt für den Schlüssel und was daraus folgt. false: Dieser Browser kann es nicht (kein https, kein Speicher). */
async function schluessel() {
  let s = lies();
  if (!/^[a-z0-9]{32}$/.test(s.s || '')) {
    s.s = zufall(32);
    schreib(s);
    s = lies();
    if (!s.s) return false;
  }
  if (meine.s === s.s) return true;
  if (!window.crypto.subtle) return false;
  const [nr, link] = await Promise.all([hash(`tutto-freund:${s.s}`), hash(`tutto-einladen:${s.s}`)]);
  meine = { s: s.s, nr: nr.slice(0, 24), link: link.slice(0, 20) };
  return true;
}

// ---------- Was der Server sagt ----------

const ganz = (x) => (Number.isFinite(x) ? Math.min(1000000, Math.max(0, Math.floor(x))) : 0);
/** Zahlen eines Freundes, so wie die Oberfläche sie braucht. Sie kommen von einem fremden Handy. */
function sauberWerte(w) {
  const x = w && typeof w === 'object' ? w : {};
  const z = {};
  for (const k of ['p', 's', 'bp', 'bs', 'stand', 'zug', 'tutto', 'serie', 'laengste']) z[k] = ganz(x[k]);
  z.zuletzt = liste(x.zuletzt).filter((r) => Number.isInteger(r) && r >= 1 && r <= 6).slice(-10);
  return z;
}
const wer = (name) => saubererName(name) || 'Jemand';

/** Merkt sich den Blick des Servers und sagt, wer neu in der Liste steht (beim allerersten Nachsehen nicht, außer mit sag). */
function uebernimm(blick, sag = false) {
  if (!blick || typeof blick !== 'object' || blick.nr !== meine.nr) return;
  const s = lies(), vorher = new Set(liste(s.liste).map((f) => f.nr));
  sag ||= !!s.um;
  s.liste = liste(blick.freunde).filter((f) => f && istNr(f.nr)).map((f) => ({ nr: f.nr, wer: wer(f.wer), werte: sauberWerte(f.werte), da: f.da === true, spielt: f.wo === 'tisch' }));
  s.anfragen = liste(blick.anfragen).filter((f) => f && istNr(f.nr)).map((f) => ({ nr: f.nr, wer: wer(f.wer) }));
  s.gefragt = liste(blick.gefragt).filter(istNr);
  const kannteE = new Set(liste(s.einladungen).map((e) => `${e.nr}|${e.code}`));
  s.einladungen = liste(blick.einladungen).filter((e) => e && istNr(e.nr) && /^[a-z0-9]{4}-[a-z0-9]{4}-[a-z0-9]{4}$/.test(e.code || ''))
    .map((e) => ({ nr: e.nr, wer: wer(e.wer), code: e.code, phase: ['lobby', 'spiel', 'ende'].includes(e.phase) ? e.phase : 'lobby', sitzen: Math.min(6, ganz(e.sitzen)) }));
  s.um = Date.now();
  schreib(s);
  melde('neu');
  if (sag) for (const f of s.liste) if (!vorher.has(f.nr)) melde('freund', f);
  for (const e of s.einladungen) if (!kannteE.has(`${e.nr}|${e.code}`)) melde('einladung', e);
}

// ---------- Hin und zurück ----------

const profil = () => ({ p_wer: um.name(), p_werte: um.werte(), p_wo: ['tisch', 'ende'].includes(um.wo()) ? 'tisch' : '' });

/** Ein Durchgang: erst, was noch hinaus muss, dann nachsehen. Wirft Netzfehler. */
async function durchgang() {
  if (!(await schluessel())) return;
  let s = lies();
  for (const alt of liste(s.weg)) {
    await rpc('tutto_freunde_weg', { p_schluessel: alt });
    s = lies(); s.weg = liste(s.weg).filter((x) => x !== alt); schreib(s);
  }
  // Wessen Link ist das? Und: schon Ja gesagt?
  if (s.link && s.link.z && (!s.link.wer || s.link.ja)) await linkHolen(s.link);
  s = lies();
  if (!s.an && !s.sass) return;
  // Das eigene Profil zuerst: Ohne es darf man nicht fragen und nicht Ja sagen.
  const mitProfil = !!s.an && !!um.name();
  uebernimm(await rpc('tutto_freunde', { p_schluessel: meine.s, ...(mitProfil ? profil() : {}) }));
  for (const o of liste(lies().offen)) {
    // Erst getippt, als das Nachsehen schon unterwegs war: Dann kennt der Server das Profil noch nicht. Noch ein Durchgang.
    if (!mitProfil && (o.was === 'fragen' || o.was === 'ja')) { nochmal ||= !!um.name(); continue; }
    let blick = null;
    try { blick = await rpc('tutto_freund_tun', { p_schluessel: meine.s, p_was: o.was, p_an: o.an }); } catch (e) {
      if (!(e instanceof Serverfehler) || e.einrichtung) throw e;
      if (o.was === 'fragen' && /zu viele/.test(e.message)) melde('hinweis', 'Da sind schon sehr viele Fragen offen. Versuch es später noch einmal.');
      if (o.was === 'ja' && /zu viele/.test(e.message)) melde('hinweis', 'Die Freundesliste ist voll: Mehr als 100 passen nicht hinein.');
    }
    const n = lies();
    n.offen = liste(n.offen).filter((x) => !(x.was === o.was && x.an === o.an));
    schreib(n);
    if (blick) uebernimm(blick, true); else melde('neu');
  }
}

async function linkHolen(l) {
  const ja = !!l.ja && !!um.name();
  if (ja) await rpc('tutto_freunde', { p_schluessel: meine.s, ...profil() });
  let r = null;
  try { r = await rpc('tutto_freund_link', { p_schluessel: meine.s, p_link: l.z, p_ja: ja }); } catch (e) {
    if (!(e instanceof Serverfehler) || e.einrichtung) throw e;
    r = { gibt: false, voll: /zu viele/.test(e.message), falsch: true };
  }
  const s = lies();
  if (!s.link || s.link.z !== l.z) return;            // inzwischen kam ein anderer Link, oder er ist abgelehnt
  if (r.gibt && !r.ich && !r.schon && !ja) { s.link = { ...s.link, wer: wer(r.wer), nr: istNr(r.nr) ? r.nr : '' }; schreib(s); melde('neu'); return; }
  if (!r.gibt && !r.voll && !r.falsch && Date.now() - (s.link.seit || Date.now()) < LINK_MS) {
    // Den Link verschickt man auch ohne Netz. Dann erfährt der Server erst davon, wenn das andere Handy wieder welches hat.
    const erstes = !s.link.seit;
    s.link = { ...s.link, seit: s.link.seit || Date.now() };
    schreib(s);
    if (erstes) melde('hinweis', 'Von wem dieser Freundeslink ist, weiß ich noch nicht. Ich sehe weiter nach.');
    return;
  }
  s.link = null;
  schreib(s);
  if (r.blick) uebernimm(r.blick, true);
  melde('neu');
  if (r.voll) melde('hinweis', 'Die Freundesliste ist voll: Mehr als 100 passen nicht hinein.');
  else if (r.ich) melde('hinweis', 'Das ist dein eigener Link. Schick ihn weiter, dann stehen andere in deiner Liste.');
  else if (r.falsch) melde('hinweis', 'Dieser Freundeslink geht nicht. Lass dir einen neuen schicken.');
  else if (r.schon) melde('hinweis', `${wer(r.wer)} steht schon in deiner Freundesliste.`);
}

/** Hat die App überhaupt etwas zu fragen? Wer die Freundesliste nie benutzt und an keinem Tisch saß, ruft niemanden. */
const noetig = (s = lies()) => !!(s.an || s.sass || s.link || liste(s.weg).length);

/** Nachsehen und alles Offene hinausschicken. Läuft schon einer, hängt sich danach noch ein Durchgang an. Wirft nie. */
function abgleich() {
  if (!um || !noetig()) return Promise.resolve(false);
  if (laeuft) { nochmal = true; return laeuft; }
  clearTimeout(uhr);
  laeuft = (async () => {
    let gut = true;
    do {
      nochmal = false;
      try { await durchgang(); } catch (e) { gut = false; if (!(e instanceof Netzfehler) && !(e instanceof Serverfehler)) console.error(e); }
    } while (nochmal && gut);
    return gut;
  })().finally(() => { laeuft = null; plane(); });
  return laeuft;
}

function plane() {
  clearTimeout(uhr);
  if (!um || !noetig() || document.hidden) return;
  const s = lies(), wo = um.wo();
  let sek = TAKT[wo] || 30;
  if (!s.an && !liste(s.anfragen).length && (wo === 'start' || wo === 'training')) sek = 60;
  uhr = setTimeout(abgleich, sek * 1000 * tempo());
}

/** Etwas ändern, das notfalls auf Netz wartet. */
function vormerken(was, an, name) {
  const s = lies();
  // Die neueste Entscheidung gilt: Wer erst Ja und dann doch „entfernen“ tippt, schickt nur das Zweite.
  s.offen = [...liste(s.offen).filter((o) => o.an !== an), { was, an, wer: name || '' }];
  if (was === 'fragen' || was === 'ja') s.an = true;
  schreib(s);
  melde('neu');
  return abgleich();
}

export const freunde = {
  /** Beim Start der App. angaben: {name(), werte(), wo()} – wo: 'start' | 'lobby' | 'training' | 'tisch' | 'ende'. */
  start(angaben) {
    um = angaben;
    schluessel().then((geht) => { if (geht) { melde('bereit'); abgleich(); } }).catch(() => {});
    document.addEventListener('visibilitychange', () => { if (document.hidden) clearTimeout(uhr); else abgleich(); });
    window.addEventListener('online', () => abgleich());
  },
  /** fn(was, mehr): 'neu' (etwas hat sich geändert), 'bereit', 'freund' (jemand steht neu in der Liste), 'einladung', 'hinweis' (ein Satz). */
  an(fn) { hoerer.push(fn); },
  /** Die eigene Kennung für den Platz am Tisch und das Zeichen im eigenen Link – '' , solange sie noch gerechnet werden. */
  get nr() { return meine.nr; },
  get link() { return meine.link; },

  /** Die Liste, wie sie jetzt aussieht – mit dem, was noch auf Netz wartet. */
  blick() {
    const s = lies(), frisch = Date.now() - (s.um || 0) < DA_MS;
    let l = liste(s.liste).map((f) => ({ ...f, da: f.da && frisch, spielt: f.da && frisch && f.spielt }));
    let anfragen = liste(s.anfragen);
    const gefragt = new Set(liste(s.gefragt));
    for (const o of liste(s.offen)) {
      const f = anfragen.find((x) => x.nr === o.an);
      anfragen = anfragen.filter((x) => x.nr !== o.an);
      if (o.was === 'fragen' && !f) gefragt.add(o.an);
      else if (o.was === 'ja' || o.was === 'fragen') { if (!l.some((x) => x.nr === o.an)) l.push({ nr: o.an, wer: f ? f.wer : wer(o.wer), werte: sauberWerte(null), da: false, spielt: false, wartet: true }); }
      else if (o.was === 'weg') { l = l.filter((x) => x.nr !== o.an); gefragt.delete(o.an); }
    }
    return {
      liste: l, anfragen, gefragt, einladungen: liste(s.einladungen).filter(() => frisch), wartet: liste(s.offen).length > 0,
      link: s.link && s.link.wer && !s.link.ja ? s.link : null, linkWartet: !!s.link && !s.link.seit && (!s.link.wer || !!s.link.ja), an: !!s.an,
    };
  },

  fragen: (nr, name) => (istNr(nr) && nr !== meine.nr ? vormerken('fragen', nr, name) : Promise.resolve(false)),
  antworte: (nr, ja) => vormerken(ja ? 'ja' : 'nein', nr),
  entferne: (nr) => vormerken('weg', nr),

  /** Jemand hat einen Freundeslink geöffnet: nachsehen, wessen es ist, und fragen (blick().link). */
  oeffneLink(zeichen) {
    const s = lies();
    s.link = { z: zeichen };
    schreib(s);
    melde('neu');
    return abgleich();
  },
  linkJa() { const s = lies(); if (!s.link) return Promise.resolve(false); s.link.ja = true; s.an = true; schreib(s); melde('neu'); return abgleich(); },
  linkNein() { const s = lies(); s.link = null; schreib(s); melde('neu'); },
  /** Der eigene Link geht hinaus: Ab jetzt muss der Server ihn kennen. */
  linkVerschickt() { const s = lies(); if (s.an) return; s.an = true; schreib(s); melde('neu'); abgleich(); },

  /** Einen Freund an den Tisch einladen. Geht nur mit Netz: Wirft einen Fehler mit einem Satz, wenn nicht. */
  async einladen(nr, code) {
    try { uebernimm(await rpc('tutto_freund_tun', { p_schluessel: meine.s, p_was: 'einladen', p_an: nr, p_code: code })); } catch (e) {
      throw new Error(e instanceof Netzfehler ? 'Keine Verbindung. Zum Einladen brauchst du Internet.' : (/nicht befreundet/.test(e.message) ? 'Ihr seid nicht mehr befreundet.' : 'Das Einladen hat nicht geklappt. Schick den Link per WhatsApp.'), { cause: e });
    }
  },
  /** Die Einladung ist angenommen oder abgelehnt: hier gleich weg, beim Server auch. */
  einladungWeg(nr) {
    const s = lies();
    s.einladungen = liste(s.einladungen).filter((e) => e.nr !== nr);
    schreib(s);
    melde('neu');
    rpc('tutto_freund_tun', { p_schluessel: meine.s, p_was: 'einladung_weg', p_an: nr }).catch(() => { /* nach drei Stunden ist sie von selbst weg */ });
  },

  /** An einem Online-Tisch: Ab jetzt kann jemand gefragt haben. */
  amTisch() { const s = lies(); if (s.sass) return; s.sass = true; schreib(s); plane(); },
  /** Es gibt etwas Neues vom eigenen Handy (eine Partie ist zu Ende, der Name ist anders, man ist woanders). */
  abgleich,
  /** „Freundesliste löschen“: Profil und Freundschaften weg, hier und beim Server; danach gilt ein neuer Schlüssel. */
  async loesche() {
    const s = lies();
    schreib({ s: '', sass: !!s.sass, weg: [...liste(s.weg), ...(s.an && s.s ? [s.s] : [])] });
    meine = { s: '', nr: '', link: '' };
    await schluessel().catch(() => false);
    melde('neu');
    return abgleich();
  },
};
