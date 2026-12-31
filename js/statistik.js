/*
 * Die Statistik: was aus den eigenen Partien wurde – mit anderen am Tisch und gegen Bots (Tutto t10).
 *
 * Tobi, 31.12.2026: „Lass doch machen dass man auch ne Freundesliste haben kann und dass Siege usw getrackt werden
 * und so“. Gezählt wird auf dem Handy, ohne Netz und ohne Anmeldung. Was Freunde davon sehen, ist fuerFreunde()
 * (js/freunde.js schickt es), sonst verlässt nichts davon das Gerät.
 *
 * Auf dem Handy (tutto.statistik) liegt je Partie, die zu Ende ging, ein Eintrag:
 *   k    Kennung der Partie: 't|…' am Online-Tisch (Ende des Codes und Nummer), 'b|…' allein gegen Bots. Daran kommt
 *        dieselbe Partie nie zweimal hinein, auch nicht nach dem Neuladen oder mit zwei offenen Fenstern.
 *   z    wann (Sekunden seit 1970)
 *   a    't': mindestens ein anderer Mensch saß mit am Tisch, 'b': nur Bots
 *   n, r, p   wie viele am Tisch, der eigene Rang (1 = gewonnen, auch geteilt), die eigenen Punkte
 *   zug, tt   der beste eigene Zug, die eigenen Tuttos
 *   st   die Stufe der Bots, wenn alle dieselbe hatten (nur 'b')
 *   m    die Menschen dabei: [[Kennung, Rang], …]
 * Alles andere – Summen, Serien, Rekorde, wer gegen wen – rechnet summen() daraus. Nach MERKE Partien wandern die
 * ältesten in die Grundsumme (basis); verloren geht dabei nur ihre Zeile unter „Letzte Partien“.
 *
 * Eine Partie zählt, wenn man darin mindestens einmal selbst gewürfelt hat: Wer nur am Tisch saß, während ein Bot für
 * ihn spielte, hat weder gewonnen noch verloren. Was abgebrochen wird, zählt nicht.
 */
import { raenge } from './spiel.js';
import { BOT_STUFEN, stufeVon } from './tisch.js';

const SPEICHER = 'tutto.statistik', COACH = 'tutto.coach';
/** So viele Partien liegen einzeln da. */
export const MERKE = 400;
/** So viele angefangene Partien merkt es sich mit ihren eigenen Zügen. */
const LAEUFE = 4;
/** So viele letzte Ränge zeigt die Statistik als Würfel. */
export const LETZTE = 10;

const liste = (x) => (Array.isArray(x) ? x : []);
const objekt = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
const zahl = (x) => (Number.isFinite(x) && x > 0 ? Math.floor(x) : 0);
const jetzt = () => Math.floor(Date.now() / 1000);
const istBot = (id) => /^b\d{1,3}$/.test(id);

const leereArt = () => ({ p: 0, s: 0, stand: 0, zug: 0, tutto: 0, serie: 0, laengste: 0, zuletzt: [] });
/** t: mit anderen am Tisch, b: gegen Bots, stufen: [Partien, Siege] je Stufe, gegen: je Mensch {p, vorn, hinten, zeit}. */
export const leer = () => ({ t: leereArt(), b: leereArt(), stufen: { leicht: [0, 0], mittel: [0, 0], schwer: [0, 0] }, gegen: {} });

/** Zählt eine Partie zu den Summen dazu (und gibt sie zurück). Die Partien müssen in ihrer Reihenfolge kommen: Daran hängen die Serien. */
export function dazu(t, e) {
  const a = e.a === 't' ? t.t : t.b, sieg = e.r === 1;
  a.p++;
  if (sieg) a.s++;
  a.stand = Math.max(a.stand, zahl(e.p));
  a.zug = Math.max(a.zug, zahl(e.zug));
  a.tutto += zahl(e.tt);
  a.serie = sieg ? a.serie + 1 : 0;
  a.laengste = Math.max(a.laengste, a.serie);
  a.zuletzt = [...a.zuletzt, e.r].slice(-LETZTE);
  if (e.a === 'b' && t.stufen[e.st]) { t.stufen[e.st][0]++; if (sieg) t.stufen[e.st][1]++; }
  for (const [id, r] of liste(e.m)) {
    const g = (t.gegen[id] ||= { p: 0, vorn: 0, hinten: 0, zeit: 0 });
    g.p++;
    if (e.r < r) g.vorn++; else if (e.r > r) g.hinten++;
    g.zeit = Math.max(g.zeit, zahl(e.z));
  }
  return t;
}

// ---------- Auf dem Handy ----------

const gueltig = (e) => !!e && typeof e.k === 'string' && (e.a === 't' || e.a === 'b') && e.r >= 1 && e.r <= 6;

function lies() {
  let d = null;
  try { d = JSON.parse(localStorage.getItem(SPEICHER)); } catch { /* kaputt oder ohne Speicher: von vorn */ }
  d = objekt(d);
  const b = objekt(d.basis), n = leer();
  return {
    basis: { t: { ...n.t, ...objekt(b.t) }, b: { ...n.b, ...objekt(b.b) }, stufen: { ...n.stufen, ...objekt(b.stufen) }, gegen: objekt(b.gegen) },
    partien: liste(d.partien).filter(gueltig),
    leute: objekt(d.leute),        // Kennung → {n: Name, f: Kennung für die Freundesliste}
    lauf: objekt(d.lauf),          // angefangene Partien → {zug, tt, z}: was die eigenen Züge gebracht haben
  };
}
const schreib = (d) => { try { localStorage.setItem(SPEICHER, JSON.stringify(d)); } catch { /* ohne Speicher wird nicht gezählt */ } };

const rechne = (d) => d.partien.reduce(dazu, JSON.parse(JSON.stringify(d.basis)));

function merkeLeute(d, plaetze) {
  for (const p of liste(plaetze)) {
    if (!p || p.art !== 'mensch' || typeof p.id !== 'string') continue;
    const alt = objekt(d.leute[p.id]);
    d.leute[p.id] = { n: String(p.name || alt.n || ''), f: /^[0-9a-f]{24}$/.test(p.freund || '') ? p.freund : (alt.f || '') };
  }
}

/** Legt eine beendete Partie ab. fall: {k, z, wer: [Kennungen], punkte, sieger, stufe}. true: Sie war neu. */
function ablegen(d, fall, ich) {
  const platz = liste(fall.wer).indexOf(ich), punkte = liste(fall.punkte), sieger = liste(fall.sieger);
  if (platz < 0 || punkte.length !== fall.wer.length || punkte.length < 2 || punkte.length > 6 || !sieger.length) return false;
  if (!d.lauf[fall.k] || d.partien.some((e) => e.k === fall.k)) return false;
  const rang = raenge(punkte.map((x) => Number(x) || 0), sieger);
  const m = fall.wer.map((id, i) => [String(id), rang[i]]).filter(([id], i) => i !== platz && !istBot(id));
  const e = { k: fall.k, z: Math.min(zahl(fall.z) || jetzt(), jetzt()), a: m.length ? 't' : 'b', n: punkte.length, r: rang[platz], p: zahl(punkte[platz]), zug: zahl(d.lauf[fall.k].zug), tt: zahl(d.lauf[fall.k].tt) };
  if (m.length) e.m = m; else if (BOT_STUFEN.includes(fall.stufe)) e.st = fall.stufe;
  delete d.lauf[fall.k];
  d.partien.push(e);
  d.partien.sort((x, y) => x.z - y.z);
  if (d.partien.length > MERKE + 50) for (const alt of d.partien.splice(0, d.partien.length - MERKE)) dazu(d.basis, alt);
  return true;
}

/** Die Stufe der Bots, wenn alle dieselbe haben. */
function stufeDer(plaetze) {
  const st = [...new Set(plaetze.filter((p) => p.art === 'bot').map(stufeVon))];
  return st.length === 1 ? st[0] : '';
}

const amTisch = (code, nr) => `t|${String(code).slice(-9)}|${nr}`;
const gegenBots = (nr) => `b|${nr}`;
/** Unter welcher Kennung die Partie läuft, die gerade auf dem Tisch liegt. code: der eines Online-Tischs, sonst leer. */
const kennung = (st, code) => (code ? amTisch(code, st.partie) : gegenBots(st.nr));

export const statistik = {
  /**
   * Beim Start der App. Beim ersten Mal übernimmt es die Bilanz gegen Bots, die bis t9 beim Coach lag (Spiele und
   * Siege, ohne Stufe); mehr war bis dahin nicht gemerkt.
   */
  start() {
    try {
      if (localStorage.getItem(SPEICHER) !== null) return;
      const alt = objekt(objekt(JSON.parse(localStorage.getItem(COACH) || 'null')).bilanz);
      const d = lies();
      d.basis.b.p = zahl(alt.spiele);
      d.basis.b.s = Math.min(zahl(alt.siege), d.basis.b.p);
      schreib(d);
    } catch { /* dann von null */ }
  },

  /** Der eigene Zug hat Bilder gebracht (js/spiel.js): Tuttos und der beste Zug dieser Partie. */
  zug(st, code, ich, bilder) {
    const platz = st.plaetze.findIndex((p) => p.id === ich);
    const meine = bilder.filter((b) => b.platz === platz);
    if (platz < 0 || !meine.length || st.nr === 'alt') return;
    const d = lies(), k = kennung(st, code);
    const gebucht = Math.max(0, ...meine.filter((b) => b.art === 'aus').map((b) => zahl(b.gebucht)));
    const tuttos = meine.filter((b) => b.art === 'tutto').length;
    // Die letzten Bilder einer Partie kommen erst, wenn sie schon gezählt ist.
    const e = d.partien.find((x) => x.k === k) || (d.lauf[k] ||= { zug: 0, tt: 0 });
    e.zug = Math.max(zahl(e.zug), gebucht);
    e.tt = zahl(e.tt) + tuttos;
    if (d.lauf[k]) d.lauf[k].z = jetzt();
    for (const [alt] of Object.entries(d.lauf).sort((x, y) => zahl(y[1].z) - zahl(x[1].z)).slice(LAEUFE)) delete d.lauf[alt];
    merkeLeute(d, st.plaetze.filter((p) => p.id !== ich));
    schreib(d);
  },

  /**
   * Zählt, was auf diesem Tisch zu Ende gegangen ist – die Partie, die gerade daliegt, und am Online-Tisch auch die
   * davor, deren Schluss dieses Handy verpasst hat (st.fertig). true: Es kam etwas dazu.
   */
  zaehle(st, code, ich) {
    if (!st || st.nr === 'alt' || (!code && !st.nr)) return false;
    const faelle = code ? liste(st.fertig).filter((f) => f && Number.isInteger(f.nr)).map((f) => ({ ...f, k: amTisch(code, f.nr) })) : [];
    if (st.phase === 'ende' && st.spiel && st.spiel.ende) {
      faelle.push({ k: kennung(st, code), z: jetzt(), wer: st.plaetze.map((p) => p.id), punkte: st.spiel.stand, sieger: st.spiel.ende.sieger });
    }
    if (!faelle.length) return false;
    const d = lies();
    const neu = faelle.filter((f) => ablegen(d, { ...f, stufe: stufeDer(st.plaetze) }, ich)).length;
    if (neu) schreib(d);
    return neu > 0;
  },

  summen: () => rechne(lies()),
  /** Die letzten n Partien einer Art ('t' oder 'b'), die neueste zuerst. */
  partien: (art, n) => lies().partien.filter((e) => e.a === art).slice(-n).reverse(),
  leute: () => lies().leute,

  /** Was Freunde sehen: Zahlen, keine Namen und keine einzelnen Partien. */
  fuerFreunde() {
    const { t, b } = rechne(lies());
    return { p: t.p, s: t.s, stand: t.stand, zug: t.zug, tutto: t.tutto, serie: t.serie, laengste: t.laengste, zuletzt: t.zuletzt, bp: b.p, bs: b.s };
  },

  /** „Statistik zurücksetzen“: alles auf null. Die Namen der Mitspieler bleiben – ohne sie fände man sie nicht mehr für die Freundesliste. */
  zuruecksetzen() { const d = lies(); schreib({ basis: leer(), partien: [], leute: d.leute, lauf: {} }); },
};
