// =====================================================================
// Tutto-Logik: Würfel, Auswahlen, Wahrscheinlichkeiten und die Zug-Rechnung.
// In den Rechen-Tabellen stehen Punkte in 50er-Schritten (20 = 1.000 Punkte, 120 = 6.000 Punkte).
// Regeln, auf denen alles hier beruht:
//  - Zu zweit bis 6.000. Wer als Erster der Runde die 6.000 aufschreibt, gibt dem Zweiten noch einen Zug.
//  - Gespielt wird ein Stapel mit 56 Karten, bis er leer ist, dann wird neu gemischt. Die große Tabelle (daten.js) kennt nur
//    den Durchschnitt: jede Karte aus allen 56. Was gerade noch im Stapel liegt, kommt dazu (unten, „Der echte Stapel“).
//  - Plus/Minus zieht dem Führenden die 1.000 Punkte sofort beim Tutto ab. Sie bleiben weg, auch wenn der Zug danach scheitert.
// =====================================================================

import { W_B64, SCHLUSS } from './daten.js';
import { RANG, KNOTEN, STUETZ, FELD_B64, GEWICHT_MASS, GEWICHT_B64, SCHLUSS_KARTE_B64 } from './stapeldaten.js';

export const ZIEL = 120;             // 6.000 Punkte
export const EXTRA = 80;             // so weit über 6.000 hinaus wird ein Zug noch gerechnet (4.000 Punkte)
export const STUFEN = 4;             // Plus/Minus: bis zu 3 Abzüge in einem Zug werden genau gerechnet
export const SCHLUSS_MAX = 200;      // die Schlusszug-Tabelle reicht bis 10.000 Punkte Rückstand
export const I_MAX = 400;            // höchste Punktzahl eines Zugs in den Tabellen (20.000 Punkte)
export const BONUS_SCHRITTE = [4, 6, 8, 10, 12];
export const KARTEN_NR = {"200": 0, "300": 1, "400": 2, "500": 3, "600": 4, "x2": 5};

// Der Stapel: 56 Karten.
export const STAPEL = [
  {id: "200", anzahl: 5}, {id: "300", anzahl: 5}, {id: "400", anzahl: 5}, {id: "500", anzahl: 5}, {id: "600", anzahl: 5},
  {id: "x2", anzahl: 5}, {id: "stop", anzahl: 10}, {id: "feuerwerk", anzahl: 5}, {id: "plusminus", anzahl: 5},
  {id: "strasse", anzahl: 5}, {id: "kleeblatt", anzahl: 1}
];

// ---------- Würfel und Auswahlen ----------

export function zaehle(wurf) {
  const anz = [0, 0, 0, 0, 0, 0, 0];
  for (const a of wurf) anz[a]++;
  return anz;
}

// Punkte einer Auswahl: e Einser, f Fünfer, dazu Drillinge der anderen Zahlen. Drei gleiche aus einem Wurf sind ein Drilling.
export function punkteFuer(e, f, t2, t3, t4, t6) {
  return 1000 * Math.floor(e / 3) + 100 * (e % 3) + 500 * Math.floor(f / 3) + 50 * (f % 3)
    + 200 * t2 + 300 * t3 + 400 * t4 + 600 * t6;
}

// Alle unterscheidbaren gültigen Auswahlen eines Wurfs (jede Kombination aus Einsern, Fünfern und Drillingen).
export function alleAuswahlen(wurf) {
  const anz = zaehle(wurf);
  const liste = [];
  for (let e = 0; e <= anz[1]; e++) {
    for (let f = 0; f <= anz[5]; f++) {
      for (let t2 = 0; t2 <= Math.floor(anz[2] / 3); t2++) {
        for (let t3 = 0; t3 <= Math.floor(anz[3] / 3); t3++) {
          for (let t4 = 0; t4 <= Math.floor(anz[4] / 3); t4++) {
            for (let t6 = 0; t6 <= Math.floor(anz[6] / 3); t6++) {
              const k = e + f + 3 * (t2 + t3 + t4 + t6);
              if (k === 0) continue;
              liste.push({k: k, pts: punkteFuer(e, f, t2, t3, t4, t6), einser: e, fuenfer: f, dr: {2: t2, 3: t3, 4: t4, 6: t6}});
            }
          }
        }
      }
    }
  }
  return liste;
}

// Je Würfelzahl die Auswahl mit den meisten Punkten, aufsteigend nach Würfelzahl. Leer = Niete.
export function auswahlen(wurf) {
  const beste = new Map();
  for (const o of alleAuswahlen(wurf)) {
    const alt = beste.get(o.k);
    if (!alt || o.pts > alt.pts) beste.set(o.k, o);
  }
  return Array.from(beste.values()).sort((x, y) => x.k - y.k);
}

// Prüft eine angetippte Auswahl (Positionen im Wurf). Ergebnis: die Auswahl mit Punkten oder null, wenn sie nicht erlaubt ist.
export function pruefeAuswahl(wurf, positionen) {
  if (positionen.length === 0) return null;
  const gew = [0, 0, 0, 0, 0, 0, 0];
  for (const p of positionen) gew[wurf[p]]++;
  for (const a of [2, 3, 4, 6]) if (gew[a] % 3 !== 0) return null;
  const dr = {2: gew[2] / 3, 3: gew[3] / 3, 4: gew[4] / 3, 6: gew[6] / 3};
  return {k: positionen.length, pts: punkteFuer(gew[1], gew[5], dr[2], dr[3], dr[4], dr[6]), einser: gew[1], fuenfer: gew[5], dr: dr};
}

// Welche Würfel des Wurfs zu einer Auswahl gehören (Positionen im Wurf).
export function positionenFuer(wurf, o) {
  const brauch = {1: o.einser, 5: o.fuenfer, 2: 3 * o.dr[2], 3: 3 * o.dr[3], 4: 3 * o.dr[4], 6: 3 * o.dr[6]};
  const pos = [];
  wurf.forEach((a, i) => { if (brauch[a] > 0) { pos.push(i); brauch[a]--; } });
  return pos;
}

// Straße: die neuen Zahlen eines Wurfs (jede nur einmal), in der Reihenfolge des Wurfs.
export function neueZahlen(liegt, wurf) {
  const neu = [];
  for (const a of wurf) if (!liegt.includes(a) && !neu.includes(a)) neu.push(a);
  return neu;
}

// ---------- Wahrscheinlichkeiten, einmal beim Laden gerechnet ----------

// Alle Würfe mit n Würfeln, zusammengefasst nach ihren Auswahlen. opt: [Würfel, Punkte/50, Würfel, Punkte/50, ...]
export const MENGEN = [null];
export const NIETE_P = [0];
(function baueMengen() {
  const fak = [1, 1, 2, 6, 24, 120, 720];
  for (let n = 1; n <= 6; n++) {
    const sammel = new Map();
    const anz = [0, 0, 0, 0, 0, 0, 0];
    let niete = 0;
    const lauf = (auge, rest) => {
      if (auge < 6) {
        for (let c = 0; c <= rest; c++) { anz[auge] = c; lauf(auge + 1, rest - c); }
        return;
      }
      anz[6] = rest;
      let wege = fak[n];
      const wurf = [];
      for (let a = 1; a <= 6; a++) { wege /= fak[anz[a]]; for (let x = 0; x < anz[a]; x++) wurf.push(a); }
      const p = wege / Math.pow(6, n);
      const opt = [];
      for (const o of auswahlen(wurf)) opt.push(o.k, o.pts / 50);
      if (opt.length === 0) { niete += p; return; }
      const key = opt.join(",");
      const alt = sammel.get(key);
      if (alt) alt.p += p; else sammel.set(key, {p: p, opt: opt});
    };
    lauf(1, n);
    MENGEN.push(Array.from(sammel.values()));
    NIETE_P.push(niete);
  }
})();

// Dieselben Mengen flach hintereinander, so rechnet ein Zug schneller. Zu n Würfeln gehören die Mengen M_AB[n] bis
// M_AB[n + 1] - 1 mit der Wahrscheinlichkeit M_P, zur Menge s die Auswahlen O_AB[s] bis O_AB[s + 1] - 1 (Würfel, Punkte/50).
const M_AB = new Int32Array(8), M_P = [], O_AB = [0], O_WUERFEL = [], O_PUNKTE = [];
for (let n = 1; n <= 6; n++) {
  M_AB[n] = M_P.length;
  for (const s of MENGEN[n]) {
    M_P.push(s.p);
    for (let o = 0; o < s.opt.length; o += 2) { O_WUERFEL.push(s.opt[o]); O_PUNKTE.push(s.opt[o + 1]); }
    O_AB.push(O_WUERFEL.length);
  }
  M_AB[n + 1] = M_P.length;
}
const F_P = Float64Array.from(M_P), F_AB = Int32Array.from(O_AB), F_K = Int32Array.from(O_WUERFEL), F_PKT = Int32Array.from(O_PUNKTE);

// Chance auf ein Tutto, wenn man nicht aufhören darf. TUTTO_CHANCE[Würfel im nächsten Wurf], bei bestem Zur-Seite-Legen.
export const TUTTO_CHANCE = [1];
for (let n = 1; n <= 6; n++) {
  let v = 0;
  for (const s of MENGEN[n]) {
    let b = 0;
    for (let o = 0; o < s.opt.length; o += 2) { const x = TUTTO_CHANCE[n - s.opt[o]]; if (x > b) b = x; }
    v += s.p * b;
  }
  TUTTO_CHANCE.push(v);
}

// Straße: Chance, sie noch zu schaffen. STRASSE_CHANCE[fehlende Zahlen], bei bestem Zur-Seite-Legen.
export const STRASSE_CHANCE = [1];
for (let k = 1; k <= 6; k++) {
  const total = Math.pow(6, k);
  const vert = [0, 0, 0, 0, 0, 0, 0];
  for (let r = 0; r < total; r++) {
    let x = r, gesehen = 0;
    for (let i = 0; i < k; i++) { const f = x % 6; x = Math.floor(x / 6); if (f < k) gesehen |= 1 << f; }
    let neu = 0;
    for (let f = 0; f < 6; f++) if (gesehen & (1 << f)) neu++;
    vert[neu] += 1 / total;
  }
  let v = 0;
  for (let m = 1; m <= k; m++) {
    let b = 0;
    for (let j = 1; j <= m; j++) if (STRASSE_CHANCE[k - j] > b) b = STRASSE_CHANCE[k - j];
    v += vert[m] * b;
  }
  STRASSE_CHANCE.push(v);
}

// Feuerwerk: Wahrscheinlichkeit für jede Punktzahl bis zur Niete. FEUERWERK[Punkte / 50]
export const FEUERWERK = new Float64Array(201);
(function baueFeuerwerk() {
  const F = FEUERWERK.length - 1;
  const vert = [];
  for (let n = 0; n <= 6; n++) vert.push(new Float64Array(F + 1));
  vert[6][0] = 1;
  for (let f = 0; f <= F; f++) {
    for (let n = 1; n <= 6; n++) {
      const masse = vert[n][f];
      if (masse === 0) continue;
      if (f === F) { FEUERWERK[f] += masse; continue; }
      FEUERWERK[f] += masse * NIETE_P[n];
      for (const s of MENGEN[n]) {
        const o = s.opt.length - 2;                 // alles Gültige: die Auswahl mit den meisten Würfeln
        let r = n - s.opt[o]; if (r === 0) r = 6;   // nach einem Tutto wieder alle sechs
        let f2 = f + s.opt[o + 1]; if (f2 > F) f2 = F;
        vert[r][f2] += masse * s.p;
      }
    }
  }
})();

// ---------- Die Zug-Rechnung ----------

// Werte vor einem Wurf mit 1 bis 6 Würfeln, wenn die Karte c liegt (0 bis 5: Bonus und ×2) und i Punkte im Zug sind.
// Sie kommen nach U (ab Zeile basis, je Würfelzahl eine Zeile der Länge L); zurück kommt der Wert mit allen sechs.
//   st[j]: Wert, wenn der Zug mit j Punkten endet. Tm[j]: Wert nach einem Tutto mit j Punkten. pl: Wert bei einer Niete.
function vorDemWurf(U, basis, L, i, c, st, Tm, pl) {
  const I = L - 1, bonus = c < 5 ? BONUS_SCHRITTE[c] : 0;
  let v = 0;
  for (let n = 1; n <= 6; n++) {
    v = NIETE_P[n] * pl;
    for (let s = M_AB[n]; s < M_AB[n + 1]; s++) {
      let best = -Infinity;
      for (let o = F_AB[s]; o < F_AB[s + 1]; o++) {
        const j = i + F_PKT[o], r = n - F_K[o];
        let x;
        if (r > 0) {
          if (j > I) x = st[I];
          else { const u = U[(basis + r) * L + j]; x = st[j] > u ? st[j] : u; }
        } else {
          const jj = c < 5 ? j + bonus : 2 * j;
          x = jj > I ? st[I] : Tm[jj];
        }
        if (x > best) best = x;
      }
      v += F_P[s] * best;
    }
    U[(basis + n) * L + i] = v;
  }
  return v;
}

// Feuerwerk: Alles bis zur Niete zählt, danach ist der Zug vorbei.
function feuerwerkWert(st, i) {
  const I = st.length - 1;
  let fw = 0;
  for (let f = 0; f < FEUERWERK.length; f++) if (FEUERWERK[f] !== 0) fw += FEUERWERK[f] * st[i + f > I ? I : i + f];
  return fw;
}

// Ein ganzer Zug, rückwärts gerechnet; jede Karte kommt aus allen 56.
//   stopp[m][i]: Wert, wenn der Zug mit i Punkten endet. pleite[m]: Wert bei Niete oder Stop-Karte.
//   m zählt die Plus/Minus-Abzüge in diesem Zug, nxt[m] ist die Stufe nach dem nächsten geglückten Plus/Minus.
//   sieg: Wert des Kleeblatts.
// Ergebnis: U = Wert vor einem Wurf (Karte, Stufe, Würfel, Punkte), NEU = Wert vor einer neuen Karte,
//           T = das Bessere aus Aufhören und neuer Karte.
export function zugRechnung(par) {
  const I = par.I, mmax = par.mmax, nxt = par.nxt, pleite = par.pleite, stopp = par.stopp, sieg = par.sieg;
  const L = I + 1;
  const U = new Float64Array(6 * STUFEN * 7 * L);
  const T = [], NEU = [];
  for (let m = 0; m < mmax; m++) { T.push(new Float64Array(L)); NEU.push(new Float64Array(L)); }
  const q6 = TUTTO_CHANCE[6], s6 = STRASSE_CHANCE[6];
  for (let i = I; i >= 0; i--) {
    for (let m = mmax - 1; m >= 0; m--) {
      const st = stopp[m], Tm = T[m], pl = pleite[m];
      let usum = 0;
      for (let c = 0; c < 6; c++) usum += vorDemWurf(U, (c * STUFEN + m) * 7, L, i, c, st, Tm, pl);
      const mm = nxt[m];
      const jp = i + 20;
      const pm = q6 * (jp > I ? stopp[mm][I] : T[mm][jp]) + (1 - q6) * pl;
      const js = i + 40;
      const str = s6 * (js > I ? st[I] : Tm[js]) + (1 - s6) * pl;
      const kl = q6 * q6 * sieg + (1 - q6 * q6) * pl;
      const neu = (10 * pl + 5 * usum + 5 * feuerwerkWert(st, i) + 5 * pm + 5 * str + kl) / 56;
      NEU[m][i] = neu;
      Tm[i] = st[i] > neu ? st[i] : neu;
    }
  }
  return {I: I, L: L, mmax: mmax, nxt: nxt, pleite: pleite, stopp: stopp, sieg: sieg, U: U, T: T, NEU: NEU};
}

// Wert vor einem Wurf: Karte c (0 bis 5), Stufe m, n Würfel, i Punkte im Zug. Mit echtem Stapel ist c die Karte auf dem Tisch.
export function uWert(dp, c, m, n, i) {
  return dp.stapel ? dp.U[n * dp.L + i] : dp.U[((c * STUFEN + m) * 7 + n) * dp.L + i];
}

// Gewinnchance dessen, der am Zug ist. a = sein Stand, b = der des Gegners, pos 0 = er würfelt in der Runde zuerst.
let W_TABELLE = null;
export function gewinnchance(a, b, pos) {
  if (!W_TABELLE) {
    const roh = atob(W_B64);
    W_TABELLE = new Float64Array(roh.length / 2);
    for (let i = 0; i < W_TABELLE.length; i++) {
      W_TABELLE[i] = (roh.charCodeAt(2 * i) + 256 * roh.charCodeAt(2 * i + 1)) / 65535;
    }
  }
  return W_TABELLE[(a * ZIEL + b) * 2 + pos];
}

// ---------- Der echte Stapel ----------
//
// Im Stapel liegt nur noch, was nicht schon dran war. Das wirkt an zwei Stellen (README „Der Solver“, „Der echte Stapel“):
//  - In diesem Zug: Die nächste Karte kommt aus dem Rest, die übernächste aus dem Rest ohne sie (stapelRechnung).
//  - Nach diesem Zug: Der Gegner und danach wieder man selbst ziehen aus dem, was übrig bleibt (nachZug). Für alle Stapel
//    gibt es keine Tabelle, aber wie stark jede Kartenart zählt, ist ausgerechnet: Die Gewinnchance verschiebt sich um
//    (Anteil im Rest − Anteil im vollen Stapel) mal ihre Wirkung, und die steht klein verpackt in js/stapeldaten.js.

const VOLL = STAPEL.map((k) => k.anzahl);
const ANTEIL = VOLL.map((x) => x / 56);
const FEUER = 7, PLUSMINUS = 8, STRASSE = 9, KLEE = 10;      // Nummern in STAPEL; 0 bis 5 bringen Würfelpunkte, 6 ist Stop

/** Ein voller Stapel: wie viele Karten jeder Art (in der Reihenfolge von STAPEL). */
export const vollerStapel = () => VOLL.slice();
export const kartenZahl = (stapel) => stapel.reduce((a, b) => a + b, 0);

/** Was noch im Stapel liegt, wenn die Karte nr gezogen ist. Ein leerer Stapel wird vorher neu gemischt. */
export function ohneKarte(stapel, nr) {
  const rest = stapel[nr] > 0 ? stapel.slice() : VOLL.slice();
  rest[nr]--;
  return rest;
}

const anteile = (rest) => { const n = kartenZahl(rest); return n ? rest.map((x) => x / n) : ANTEIL; };

let WIRKUNG = null;
function ladeWirkung() {
  const bytes = (b64) => Uint8Array.from(atob(b64), (z) => z.charCodeAt(0));
  const ganze = (b64) => { const b = bytes(b64); return Float64Array.from({length: b.length / 2}, (x, i) => ((b[2 * i] + 256 * b[2 * i + 1]) << 16) >> 16); };
  // Zu jedem Stand der Knoten darunter und wie weit es zum nächsten ist.
  const unten = new Int32Array(ZIEL), weiter = new Float64Array(ZIEL);
  for (let a = 0, k = 0; a < ZIEL; a++) {
    while (k + 2 < KNOTEN.length && KNOTEN[k + 1] <= a) k++;
    unten[a] = k; weiter[a] = (a - KNOTEN[k]) / (KNOTEN[k + 1] - KNOTEN[k]);
  }
  WIRKUNG = {feld: new Int8Array(bytes(FELD_B64).buffer), gewicht: ganze(GEWICHT_B64), schluss: ganze(SCHLUSS_KARTE_B64).map((x) => x / 32767), unten: unten, weiter: weiter};
  return WIRKUNG;
}

const begrenzt = (x) => (x < 0 ? 0 : (x > 1 ? 1 : x));

/**
 * Die Gewinnchancen nach einem Zug, wenn dann noch rest im Stapel liegt (null: Durchschnitt aller 56 Karten).
 *   chance(a, b, pos): wie gewinnchance. schluss(d): wie SCHLUSS, die Chance, im letzten Zug d aufzuholen.
 * plaetze: Sitzen mehr als zwei am Tisch, reicht der Rest für entsprechend weniger Züge von einem selbst.
 */
export function nachZug(rest, plaetze) {
  const N = rest ? kartenZahl(rest) : 0;
  if (!N) return {chance: gewinnchance, schluss: (d) => (d > SCHLUSS_MAX ? 0 : SCHLUSS[d])};
  const X = WIRKUNG || ladeWirkung(), G = KNOTEN.length, GG = G * G, KA = STAPEL.length, SZ = STUETZ.length;
  const ab = rest.map((x, c) => x / N - ANTEIL[c]);
  // Wie lange die Abweichung anhält, hängt an der Zahl der Karten: zwischen zwei Stützstellen geradlinig.
  const n = Math.max(STUETZ[0], Math.min(STUETZ[SZ - 1], N * 2 / (plaetze || 2)));
  let z = 0;
  while (z + 2 < SZ && STUETZ[z + 1] <= n) z++;
  const t = (n - STUETZ[z]) / (STUETZ[z + 1] - STUETZ[z]);
  const feld = new Float64Array(2 * GG);
  for (let q = 0; q < RANG; q++) {
    let k = 0;
    for (let c = 0; c < KA; c++) { const g = (q * KA + c) * SZ + z; k += ab[c] * ((1 - t) * X.gewicht[g] + t * X.gewicht[g + 1]); }
    k *= GEWICHT_MASS[q];
    for (let j = 0, von = q * 2 * GG; j < 2 * GG; j++) feld[j] += k * X.feld[von + j];
  }
  return {
    chance: (a, b, pos) => {
      const o = pos * GG + X.unten[a] * G + X.unten[b], ta = X.weiter[a], tb = X.weiter[b];
      const plus = (1 - ta) * ((1 - tb) * feld[o] + tb * feld[o + 1]) + ta * ((1 - tb) * feld[o + G] + tb * feld[o + G + 1]);
      return begrenzt(gewinnchance(a, b, pos) + plus);
    },
    schluss: (d) => {
      if (d > SCHLUSS_MAX) return 0;
      let x = SCHLUSS[d];
      for (let c = 0; c < KA; c++) x += ab[c] * X.schluss[d * KA + c];
      return begrenzt(x);
    },
  };
}

/**
 * Ein ganzer Zug mit echtem Stapel, rückwärts gerechnet.
 *   stapel: was noch im Stapel liegt (die Karte auf dem Tisch ist schon weg). karte: ihre Nummer, wenn sie Würfelpunkte
 *   bringt (0 bis 5), sonst -1. enden(rest): je Plus/Minus-Stufe der Wert, wenn der Zug mit i Punkten endet und dann noch
 *   rest im Stapel liegt; Stelle 0 gilt auch für Niete und Stop. I, mmax, nxt, sieg wie bei zugRechnung.
 * Die nächste und die übernächste Karte stimmen genau. Ab der dritten in einem Zug fehlt von den beiden davor nur eine –
 * das macht weniger als ein Tausendstel Prozentpunkt aus (nachgemessen, README).
 */
export function stapelRechnung(par) {
  const I = par.I, L = I + 1, mmax = par.mmax, nxt = par.nxt, sieg = par.sieg, karte = par.karte, enden = par.enden;
  const voll = kartenZahl(par.stapel) ? par.stapel : VOLL;
  const seite = (rest) => {
    const x = {w: anteile(rest), st: enden(rest), T: [], NEU: []};
    for (let m = 0; m < mmax; m++) { x.T.push(new Float64Array(L)); x.NEU.push(new Float64Array(L)); }
    return x;
  };
  const jetzt = seite(par.stapel);
  if (!kartenZahl(par.stapel)) jetzt.w = ANTEIL;
  // Nach der letzten Karte wird neu gemischt, dann kann jede kommen.
  const danach = VOLL.map((x, c) => (voll[c] > 0 || kartenZahl(voll) === 1 ? seite(ohneKarte(voll, c)) : null));
  const alle = [jetzt].concat(danach.filter((x, c) => x && c !== 6 && c !== FEUER && c !== KLEE));
  const U = new Float64Array(7 * L), UD = new Float64Array(6 * mmax * 7 * L), v = new Float64Array(STAPEL.length);
  const q6 = TUTTO_CHANCE[6], s6 = STRASSE_CHANCE[6];
  for (let i = I; i >= 0; i--) {
    for (let m = mmax - 1; m >= 0; m--) {
      for (let c = 0; c < v.length; c++) {
        const d = danach[c];
        if (!d) continue;
        const st = d.st[m], pl = st[0];
        if (c < 6) v[c] = vorDemWurf(UD, (c * mmax + m) * 7, L, i, c, st, d.T[m], pl);
        else if (c === FEUER) v[c] = feuerwerkWert(st, i);
        else if (c === PLUSMINUS) v[c] = q6 * (i + 20 > I ? d.st[nxt[m]][I] : d.T[nxt[m]][i + 20]) + (1 - q6) * pl;
        else if (c === STRASSE) v[c] = s6 * (i + 40 > I ? st[I] : d.T[m][i + 40]) + (1 - s6) * pl;
        else v[c] = c === KLEE ? q6 * q6 * sieg + (1 - q6 * q6) * pl : pl;
      }
      for (const x of alle) {
        let neu = 0;
        for (let c = 0; c < v.length; c++) neu += x.w[c] * v[c];
        const st = x.st[m][i];
        x.NEU[m][i] = neu; x.T[m][i] = st > neu ? st : neu;
      }
      if (m === 0 && karte >= 0) vorDemWurf(U, 0, L, i, karte, jetzt.st[0], jetzt.T[0], jetzt.st[0][0]);
    }
  }
  return {I: I, L: L, mmax: mmax, nxt: nxt, pleite: jetzt.st.map((x) => x[0]), stopp: jetzt.st, sieg: sieg, U: U, T: jetzt.T, NEU: jetzt.NEU, stapel: par.stapel, karte: karte};
}

/** Die Rechnung für einen Zug: mit echtem Stapel, oder (stapel null) jede Karte aus allen 56. Angaben wie bei stapelRechnung. */
export function rechneZug(par) {
  if (par.stapel) return stapelRechnung(par);
  const stopp = par.enden(null);
  return zugRechnung({I: par.I, mmax: par.mmax, nxt: par.nxt, pleite: stopp.map((x) => x[0]), stopp: stopp, sieg: par.sieg});
}

// Die Rechnung für einen Zug beim Spielstand a (wer dran ist) gegen b, in 50er-Schritten.
//   pos 0 = wer dran ist, würfelt in der Runde vor dem anderen.
//   schluss = der andere hat die Runde mit 6.000 oder mehr eröffnet: Das ist der letzte Zug des Spiels.
//   stapel, karte: was noch im Stapel liegt und die Nummer der Karte auf dem Tisch (stapelRechnung); ohne: Durchschnitt.
// Die Werte sind Gewinnchancen (Gleichstand zählt halb).
export function spielRechnung(a, b, pos, schluss, stapel, karte) {
  const nxt = [];
  let mmax = 1, I, enden;
  if (schluss) {
    const d = b - a;
    I = Math.max(1, Math.min(d + 1, I_MAX));
    for (let m = 0; m < STUFEN; m++) {
      if (m + 1 < STUFEN && d - 20 * m >= 0) { nxt[m] = m + 1; mmax = m + 2; } else { nxt[m] = m; break; }
    }
    const fest = [];
    for (let m = 0; m < mmax; m++) {
      const dm = d - 20 * m, st = new Float64Array(I + 1);
      st[0] = dm < 0 ? 1 : (dm === 0 ? 0.5 : 0);
      for (let i = 1; i <= I; i++) st[i] = i > dm ? 1 : (i === dm ? 0.5 : 0);
      fest.push(st);
    }
    enden = () => fest;                                        // danach ist Schluss, der Rest des Stapels ist egal
  } else {
    I = Math.min(ZIEL - a + EXTRA, I_MAX);
    const bm = [b];
    for (let m = 0; m < STUFEN; m++) {
      if (m + 1 < STUFEN && bm[m] >= a && bm[m] > 0) { bm.push(Math.max(0, bm[m] - 20)); nxt[m] = m + 1; mmax = m + 2; }
      else { nxt[m] = m; break; }
    }
    enden = (rest) => {
      const nach = nachZug(rest, 2);
      return bm.slice(0, mmax).map((bb) => {
        const st = new Float64Array(I + 1);
        for (let i = 0; i <= I; i++) {
          const a2 = a + i;
          if (a2 < ZIEL) st[i] = 1 - nach.chance(bb, a2, 1 - pos);
          else st[i] = pos === 1 ? 1 : 1 - nach.schluss(a2 - bb);
        }
        return st;
      });
    };
  }
  const dp = rechneZug({I: I, mmax: mmax, nxt: nxt, sieg: 1, stapel: stapel || null, karte: karte === undefined ? -1 : karte, enden: enden});
  dp.schluss = !!schluss; dp.a = a; dp.b = b; dp.pos = pos;
  return dp;
}

// Dieselbe Rechnung auf Punkte statt auf Gewinnchance: Was bringt ein Zug im Schnitt?
// Das Kleeblatt zählt dabei wie 6.000 Punkte. Wird für die Begründungen gebraucht.
let PUNKTE_ST = null, PUNKTE_DP = null;
export function punkteRechnung(stapel, karte) {
  if (!PUNKTE_ST) PUNKTE_ST = Float64Array.from({length: I_MAX + 1}, (x, i) => 50 * i);
  const par = {I: I_MAX, mmax: 1, nxt: [0], sieg: 6000, stapel: stapel || null, karte: karte === undefined ? -1 : karte, enden: () => [PUNKTE_ST]};
  if (par.stapel) return rechneZug(par);
  if (!PUNKTE_DP) PUNKTE_DP = rechneZug(par);
  return PUNKTE_DP;
}
