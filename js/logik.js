// =====================================================================
// Tutto-Logik: Würfel, Auswahlen, Wahrscheinlichkeiten und die Zug-Rechnung.
// In den Rechen-Tabellen stehen Punkte in 50er-Schritten (20 = 1.000 Punkte, 120 = 6.000 Punkte).
// Regeln, auf denen alles hier beruht:
//  - Zu zweit bis 6.000. Wer als Erster der Runde die 6.000 aufschreibt, gibt dem Zweiten noch einen Zug.
//  - Die Karte wird vor jedem Ziehen aus allen 56 Karten neu gemischt.
//  - Plus/Minus zieht dem Führenden die 1.000 Punkte sofort beim Tutto ab. Sie bleiben weg, auch wenn der Zug danach scheitert.
// =====================================================================

import { W_B64, SCHLUSS } from './daten.js';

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

// Ein ganzer Zug, rückwärts gerechnet.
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
      for (let c = 0; c < 6; c++) {
        const basis = (c * STUFEN + m) * 7;
        for (let n = 1; n <= 6; n++) {
          let v = NIETE_P[n] * pl;
          const M = MENGEN[n];
          for (let s = 0; s < M.length; s++) {
            const opt = M[s].opt;
            let best = -Infinity;
            for (let o = 0; o < opt.length; o += 2) {
              const j = i + opt[o + 1];
              const r = n - opt[o];
              let x;
              if (r > 0) {
                if (j > I) x = st[I];
                else { const u = U[(basis + r) * L + j]; x = st[j] > u ? st[j] : u; }
              } else {
                const jj = c < 5 ? j + BONUS_SCHRITTE[c] : 2 * j;
                x = jj > I ? st[I] : Tm[jj];
              }
              if (x > best) best = x;
            }
            v += M[s].p * best;
          }
          U[(basis + n) * L + i] = v;
        }
      }
      let fw = 0;
      for (let f = 0; f < FEUERWERK.length; f++) {
        const p = FEUERWERK[f];
        if (p === 0) continue;
        const j = i + f;
        fw += p * st[j > I ? I : j];
      }
      const mm = nxt[m];
      const jp = i + 20;
      const pm = q6 * (jp > I ? stopp[mm][I] : T[mm][jp]) + (1 - q6) * pl;
      const js = i + 40;
      const str = s6 * (js > I ? st[I] : Tm[js]) + (1 - s6) * pl;
      const kl = q6 * q6 * sieg + (1 - q6 * q6) * pl;
      let usum = 0;
      for (let c = 0; c < 6; c++) usum += U[((c * STUFEN + m) * 7 + 6) * L + i];
      const neu = (10 * pl + 5 * usum + 5 * fw + 5 * pm + 5 * str + kl) / 56;
      NEU[m][i] = neu;
      Tm[i] = st[i] > neu ? st[i] : neu;
    }
  }
  return {I: I, L: L, mmax: mmax, nxt: nxt, pleite: pleite, stopp: stopp, sieg: sieg, U: U, T: T, NEU: NEU};
}

// Wert vor einem Wurf: Karte c (0 bis 5), Stufe m, n Würfel, i Punkte im Zug.
export function uWert(dp, c, m, n, i) {
  return dp.U[((c * STUFEN + m) * 7 + n) * dp.L + i];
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

// Die Rechnung für einen Zug beim Spielstand a (wer dran ist) gegen b, in 50er-Schritten.
//   pos 0 = wer dran ist, würfelt in der Runde vor dem anderen.
//   schluss = der andere hat die Runde mit 6.000 oder mehr eröffnet: Das ist der letzte Zug des Spiels.
// Die Werte sind Gewinnchancen (Gleichstand zählt halb).
export function spielRechnung(a, b, pos, schluss) {
  const nxt = [], pleite = [], stopp = [];
  let mmax = 1, I;
  if (schluss) {
    const d = b - a;
    I = Math.max(1, Math.min(d + 1, I_MAX));
    for (let m = 0; m < STUFEN; m++) {
      if (m + 1 < STUFEN && d - 20 * m >= 0) { nxt[m] = m + 1; mmax = m + 2; } else { nxt[m] = m; break; }
    }
    for (let m = 0; m < mmax; m++) {
      const dm = d - 20 * m;
      const pl = dm < 0 ? 1 : (dm === 0 ? 0.5 : 0);
      const st = new Float64Array(I + 1);
      st[0] = pl;
      for (let i = 1; i <= I; i++) st[i] = i > dm ? 1 : (i === dm ? 0.5 : 0);
      pleite.push(pl); stopp.push(st);
    }
  } else {
    I = Math.min(ZIEL - a + EXTRA, I_MAX);
    const bm = [b];
    for (let m = 0; m < STUFEN; m++) {
      if (m + 1 < STUFEN && bm[m] >= a && bm[m] > 0) { bm.push(Math.max(0, bm[m] - 20)); nxt[m] = m + 1; mmax = m + 2; }
      else { nxt[m] = m; break; }
    }
    for (let m = 0; m < mmax; m++) {
      const pl = 1 - gewinnchance(bm[m], a, 1 - pos);
      const st = new Float64Array(I + 1);
      st[0] = pl;
      for (let i = 1; i <= I; i++) {
        const a2 = a + i;
        if (a2 >= ZIEL) {
          if (pos === 1) st[i] = 1;
          else { const d = a2 - bm[m]; st[i] = d > SCHLUSS_MAX ? 1 : 1 - SCHLUSS[d]; }
        } else st[i] = 1 - gewinnchance(bm[m], a2, 1 - pos);
      }
      pleite.push(pl); stopp.push(st);
    }
  }
  const dp = zugRechnung({I: I, mmax: mmax, nxt: nxt, pleite: pleite, stopp: stopp, sieg: 1});
  dp.schluss = !!schluss; dp.a = a; dp.b = b; dp.pos = pos;
  return dp;
}

// Dieselbe Rechnung auf Punkte statt auf Gewinnchance: Was bringt ein Zug im Schnitt?
// Das Kleeblatt zählt dabei wie 6.000 Punkte. Wird für die Begründungen gebraucht.
let PUNKTE_DP = null;
export function punkteRechnung() {
  if (!PUNKTE_DP) {
    const st = new Float64Array(I_MAX + 1);
    for (let i = 0; i <= I_MAX; i++) st[i] = 50 * i;
    PUNKTE_DP = zugRechnung({I: I_MAX, mmax: 1, nxt: [0], pleite: [0], stopp: [st], sieg: 6000});
  }
  return PUNKTE_DP;
}
