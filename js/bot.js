/*
 * Der Bot: spielt nach der Rechnung des Solvers.
 *
 * Zu zweit und mit „jedes Mal neu gemischt“ (so läuft das Training) ist das exakt die beste Spielweise.
 * Am Tisch mit mehr Plätzen gibt es keine fertige Tabelle – dort rechnet der Bot so, als spielte er nur
 * gegen den Stärksten der anderen:
 *  - Solange niemand 6.000 hat, zählt die Gewinnchance aus der Tabelle für zwei gegen den höchsten
 *    fremden Stand.
 *  - Schreibt er selbst 6.000 auf oder ist es schon sein letzter Zug, zählt, wie wahrscheinlich keiner
 *    der Plätze nach ihm seinen Stand noch überholt (jeder für sich mit der Schlusszug-Tabelle).
 * Für zwei Plätze kommt dabei genau die Rechnung aus js/logik.js heraus (tests/test-bot.mjs vergleicht).
 */
import { SCHLUSS } from './daten.js';
import { ZIEL, EXTRA, STUFEN, SCHLUSS_MAX, I_MAX, zugRechnung, gewinnchance } from './logik.js';
import { lageAus, botWahl } from './coach.js';
import { folgende, istLetzterZug, zieheKarte, entscheide } from './spiel.js';

/** Die Stände (50er-Schritte) nach 0, 1, 2 … geglückten Plus/Minus-Tuttos von ich. */
function stufen(stand, ich) {
  const liste = [stand.slice()];
  while (liste.length < STUFEN) {
    const st = liste[liste.length - 1];
    const max = Math.max(...st);
    const neu = st.slice();
    let trifft = false;
    st.forEach((p, j) => {
      if (j !== ich && p === max && max > 0) { neu[j] = Math.max(0, p - 20); trifft = true; }
    });
    if (!trifft) break;
    liste.push(neu);
  }
  return liste;
}

/** Chance, einen Rückstand von d (50er-Schritte, nie negativ) im letzten Zug noch aufzuholen. */
const holtAuf = (d) => (d > SCHLUSS_MAX ? 0 : SCHLUSS[d]);

/**
 * Die Zug-Rechnung für ich beim Stand stand (50er-Schritte).
 * nach: die Plätze, die in dieser Runde noch nach ihm würfeln. schluss: Es ist sein letzter Zug.
 */
export function mehrRechnung(stand, ich, nach, schluss) {
  const L = stufen(stand, ich);
  const a = stand[ich], mmax = L.length;
  const nxt = L.map((x, m) => (m + 1 < mmax ? m + 1 : m));
  const pos = nach.length > 0 ? 0 : 1;
  const hoechster = (st) => st.reduce((b, p, j) => (j !== ich && p > b ? p : b), 0);
  // Keiner der Plätze nach mir überholt den Stand T noch.
  const haelt = (st, T) => nach.reduce((w, j) => w * (1 - holtAuf(Math.max(0, T - st[j]))), 1);
  let I;
  const pleite = [], stopp = [];
  if (schluss) {
    const d = hoechster(L[0]) - a;
    I = Math.max(1, Math.min(Math.max(d, 0) + 1 + (nach.length ? EXTRA : 0), I_MAX));
    for (const st of L) {
      const b = hoechster(st);
      const wert = (T) => (T < b ? 0 : (T === b ? 0.5 : 1) * haelt(st, T));
      const arr = new Float64Array(I + 1);
      for (let i = 0; i <= I; i++) arr[i] = wert(a + i);
      pleite.push(arr[0]); stopp.push(arr);
    }
  } else {
    I = Math.min(ZIEL - a + EXTRA, I_MAX);
    for (const st of L) {
      const b = hoechster(st);
      const arr = new Float64Array(I + 1);
      for (let i = 0; i <= I; i++) {
        const T = a + i;
        if (T >= ZIEL) arr[i] = pos === 1 ? 1 : haelt(st, T);
        else arr[i] = 1 - gewinnchance(b, T, 1 - pos);
      }
      pleite.push(arr[0]); stopp.push(arr);
    }
  }
  return zugRechnung({ I, mmax, nxt, pleite, stopp, sieg: 1 });
}

/** Ein Bot mit eigenem Zwischenspeicher: Die Rechnung gilt, solange sich die Stände nicht ändern. */
export function neuerBot() {
  let key = '', dp = null;
  const rechnung = (s) => {
    const nach = folgende(s);
    const k = s.stand.join(',') + '|' + s.dran + '|' + nach.length + '|' + (istLetzterZug(s) ? 1 : 0);
    if (k !== key) { dp = mehrRechnung(s.stand.map((p) => p / 50), s.dran, nach, istLetzterZug(s)); key = k; }
    return dp;
  };
  return {
    rechnung,
    /** Was der Bot in der Lage s tut: {positionen, aktion}. */
    wahl: (s) => botWahl(lageAus(s), rechnung(s)),
    /** Spielt den ganzen Zug dessen, der dran ist, und hängt die Bilder an. */
    zug(s, bilder, vorgabe) {
      const platz = s.dran, nr = s.zugNr;
      let r = zieheKarte(s, bilder, vorgabe);
      while (r.ok && !s.ende && s.dran === platz && s.zugNr === nr && s.zug.phase === 'wahl') {
        const w = botWahl(lageAus(s), rechnung(s));
        r = entscheide(s, w.positionen, w.aktion, bilder, vorgabe);
      }
      return r;
    },
  };
}
