/*
 * Der Bot, in drei Stufen (Tobi, 30.12.2026: „man soll natürlich auch gegen bots auf verschiedener
 * schwierigkeitsstufe usw spielen können“).
 *
 * Schwer spielt nach der Rechnung des Solvers und zählt die Karten mit: Was noch im Stapel liegt, zählt (seit t11,
 * README „Der echte Stapel“). Zu zweit fehlt zur besten Spielweise kein Hundertstel Prozentpunkt je Partie.
 *   Am Tisch mit mehr Plätzen gibt es keine fertige Tabelle – dort rechnet der Bot so, als spielte er nur
 *   gegen den Stärksten der anderen:
 *    - Solange niemand 6.000 hat, zählt die Gewinnchance aus der Tabelle für zwei gegen den höchsten
 *      fremden Stand.
 *    - Schreibt er selbst 6.000 auf oder ist es schon sein letzter Zug, zählt, wie wahrscheinlich keiner
 *      der Plätze nach ihm seinen Stand noch überholt (jeder für sich mit der Schlusszug-Tabelle).
 *   Für zwei Plätze kommt dabei genau die Rechnung aus js/logik.js heraus (tests/test-bot.mjs vergleicht).
 *
 * Leicht und Mittel zocken. Sie rechnen denselben Zug, aber nicht auf die Gewinnchance, sondern auf einen
 * „Nutzen“ der Punkte im Zug: Punkte hoch g. Bei g = 1 wäre das der reine Punkteschnitt (der ist in diesem
 * Spiel fast so gut wie der Solver); je größer g, desto mehr zählt der große Wurf und desto weniger die
 * sicheren Punkte – der Bot würfelt zu lange weiter und zieht nach einem Tutto zu oft eine neue Karte. Das
 * ist der Fehler, der in Tutto wirklich Partien kostet: Zu vorsichtig zu spielen kostet kaum etwas
 * (g = 0,3: 45 % gegen den Punkteschnitt), zu gierig viel (README „Bots“, gemessen mit werkzeug/stufen.mjs).
 *   Mittel  g = 1,8   gewinnt gegen Schwer etwa vier von zehn Partien
 *   Leicht  g = 3     gewinnt gegen Schwer etwa jede vierte
 * Am Ziel rechnen alle richtig: im letzten Zug und sobald Aufhören 6.000 Punkte brächte, entscheidet auch
 * Leicht nach der Gewinnchance – niemand würfelt weiter, wenn er gerade gewonnen hat. Karten zählen die beiden nicht.
 *
 * Bei der Straße legen Leicht und Mittel alle neuen Zahlen zur Seite, so wie es fast jeder am Tisch tut (seit t9).
 * Die Rechnung sagt etwas anderes: Einer reicht, und mit mehr Würfeln trifft man eher die nächste fehlende Zahl – so
 * klappt die Straße in 19,7 % der Fälle, mit „immer alle“ in 16,3 %. Schwer spielt sie weiter so. Bis t8 taten es alle
 * drei, und am Tisch sah das wie ein Fehler aus (README „Feuerwerk und Straße“).
 */
import { ZIEL, EXTRA, STUFEN, I_MAX, zugRechnung, rechneZug, nachZug } from './logik.js';
import { lageAus, kartenNr, botWahl, moeglichkeiten, besteMoeglichkeit, positionenDer } from './coach.js';
import { folgende, istLetzterZug, zieheKarte, entscheide, allesGueltige, ZIEL_PUNKTE } from './spiel.js';

/** Wie gern eine Stufe zockt (siehe oben). Schwer steht nicht darin: Es rechnet mit der Gewinnchance. */
export const ZOCKEN = { leicht: 3, mittel: 1.8 };

const nutzenTabellen = {};
/** Die Zug-Rechnung auf „Punkte hoch g“ (zwischen 0 und 1), einmal je Stufe gerechnet. */
export function nutzenRechnung(g) {
  const key = String(g);
  if (!nutzenTabellen[key]) {
    const u = (schritte) => (schritte / I_MAX) ** g;
    const st = new Float64Array(I_MAX + 1);
    for (let i = 0; i <= I_MAX; i++) st[i] = u(i);
    nutzenTabellen[key] = zugRechnung({ I: I_MAX, mmax: 1, nxt: [0], pleite: [0], stopp: [st], sieg: u(ZIEL) });
  }
  return nutzenTabellen[key];
}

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

/**
 * Die Zug-Rechnung für ich beim Stand stand (50er-Schritte).
 * nach: die Plätze, die in dieser Runde noch nach ihm würfeln. schluss: Es ist sein letzter Zug.
 * stapel, karte: was noch im Stapel liegt und die Nummer der Karte auf dem Tisch (js/logik.js, stapelRechnung);
 * ohne Stapel kommt jede Karte aus allen 56.
 */
export function mehrRechnung(stand, ich, nach, schluss, stapel, karte) {
  const L = stufen(stand, ich);
  const a = stand[ich], mmax = L.length;
  const nxt = L.map((x, m) => (m + 1 < mmax ? m + 1 : m));
  const pos = nach.length > 0 ? 0 : 1;
  const hoechster = (st) => st.reduce((b, p, j) => (j !== ich && p > b ? p : b), 0);
  // Keiner der Plätze nach mir überholt den Stand T noch.
  const haelt = (danach, st, T) => nach.reduce((w, j) => w * (1 - danach.schluss(Math.max(0, T - st[j]))), 1);
  const d = Math.max(hoechster(L[0]) - a, 0);
  const I = schluss ? Math.max(1, Math.min(d + 1 + (nach.length ? EXTRA : 0), I_MAX)) : Math.min(ZIEL - a + EXTRA, I_MAX);
  const enden = (rest) => {
    const danach = nachZug(rest, stand.length);
    return L.map((st) => {
      const b = hoechster(st), arr = new Float64Array(I + 1);
      for (let i = 0; i <= I; i++) {
        const T = a + i;
        if (schluss) arr[i] = T < b ? 0 : (T === b ? 0.5 : 1) * haelt(danach, st, T);
        else if (T >= ZIEL) arr[i] = pos === 1 ? 1 : haelt(danach, st, T);
        else arr[i] = 1 - danach.chance(b, T, 1 - pos);
      }
      return arr;
    });
  };
  return rechneZug({ I, mmax, nxt, sieg: 1, stapel: stapel || null, karte: karte === undefined ? -1 : karte, enden });
}

/** Ein Bot mit eigenem Zwischenspeicher: Die Rechnung gilt, bis sich die Stände ändern oder eine neue Karte kommt. */
export function neuerBot() {
  let key = '', dp = null;
  /** zaehlt: Der Bot weiß, welche Karten schon weg sind. */
  const rechnung = (s, zaehlt = true) => {
    const nach = folgende(s), stapel = zaehlt ? s.stapel : null, karte = kartenNr(s.zug.karte);
    const k = [s.stand.join(','), s.dran, nach.length, istLetzterZug(s) ? 1 : 0, stapel ? `${stapel.join(',')}/${karte}` : ''].join('|');
    if (k !== key) { dp = mehrRechnung(s.stand.map((p) => p / 50), s.dran, nach, istLetzterZug(s), stapel, karte); key = k; }
    return dp;
  };
  /** Was der Bot der Stufe stufe ('leicht' | 'mittel' | alles andere: schwer) in der Lage s tut. */
  const wahl = (s, stufe) => {
    // Ein Mensch ist mitten in seinem Feuerwerk verschwunden: Alles Gültige muss zur Seite, zu wählen gibt es nichts.
    if (s.zug.karte === 'feuerwerk') return { positionen: allesGueltige(s), aktion: 'weiter' };
    const lage = lageAus(s);
    const g = ZOCKEN[stufe];
    if (g && lage.karte === 'strasse') {
      const alle = allesGueltige(s);
      if (alle.length < lage.wurf.length) return { positionen: alle, aktion: 'weiter' };
    }
    if (g && !istLetzterZug(s)) {
      const liste = moeglichkeiten(lage, nutzenRechnung(g));
      const amZiel = liste.some((o) => o.aktion === 'stopp' && s.stand[s.dran] + o.stand >= ZIEL_PUNKTE);
      if (!amZiel) {
        const o = besteMoeglichkeit(liste);
        return { positionen: positionenDer(lage, o), aktion: o.aktion, moeglichkeit: o };
      }
    }
    return botWahl(lage, rechnung(s, !g));
  };
  return {
    rechnung,
    wahl,
    /** Spielt den ganzen Zug dessen, der dran ist, und hängt die Bilder an. */
    zug(s, bilder, vorgabe, stufe) {
      const platz = s.dran, nr = s.zugNr;
      let r = zieheKarte(s, bilder, vorgabe);
      while (r.ok && !s.ende && s.dran === platz && s.zugNr === nr && s.zug.phase === 'wahl') {
        const w = wahl(s, stufe);
        r = entscheide(s, w.positionen, w.aktion, bilder, vorgabe);
      }
      return r;
    },
  };
}
