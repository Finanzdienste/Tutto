/*
 * Die Rechen-Grundlagen: Auswahlen, Wahrscheinlichkeiten und die Zug-Rechnung gegen die Zahlen, die
 * unabhängig nachgerechnet sind (README „Der Solver“), und gegen eine Stichprobe der Vergleichsfälle.
 */
import fs from 'node:fs';
import { check, gleich, nahe, fertig } from './pruefen.mjs';
import { auswahlen, alleAuswahlen, pruefeAuswahl, positionenFuer, neueZahlen, MENGEN, NIETE_P, TUTTO_CHANCE, STRASSE_CHANCE, FEUERWERK,
  gewinnchance, spielRechnung, punkteRechnung, uWert } from '../js/logik.js';
import { moeglichkeiten, besteMoeglichkeit, positionenDer } from '../js/coach.js';

gleich('eine 1 und eine 5', auswahlen([1, 5, 2, 3, 4, 6]).map((o) => [o.k, o.pts]), [[1, 100], [2, 150]]);
gleich('Drilling 1er', auswahlen([1, 1, 1]).map((o) => [o.k, o.pts]), [[1, 100], [2, 200], [3, 1000]]);
gleich('Drilling 4er', auswahlen([4, 4, 4, 2]).map((o) => [o.k, o.pts]), [[3, 400]]);
gleich('zwei Drillinge', auswahlen([2, 2, 2, 6, 6, 6]).map((o) => [o.k, o.pts]), [[3, 600], [6, 800]]);
gleich('Niete', auswahlen([2, 3, 4, 6, 6, 2]), []);
check('vier 5er: einzeln 200, nie zwei Drillinge', pruefeAuswahl([5, 5, 5, 5], [0, 1, 2, 3]).pts === 550);
check('zwei 3er sind keine Auswahl', pruefeAuswahl([3, 3, 1], [0, 1]) === null);
gleich('Positionen', positionenFuer([5, 1, 3, 1, 3, 3], { einser: 1, fuenfer: 1, dr: { 2: 0, 3: 1, 4: 0, 6: 0 } }), [0, 1, 2, 4, 5]);
gleich('neue Zahlen der Straße', neueZahlen([1, 2], [2, 3, 3, 6]), [3, 6]);
let anzahl = 0;
for (const w of [[1, 1, 1, 5, 5, 5], [1, 5, 2, 2, 2, 6]]) anzahl += alleAuswahlen(w).length;
check('alle Auswahlen', anzahl === 15 + 7, anzahl);

const proz = (x) => Math.round(x * 10000) / 100;
gleich('Niete je Würfelzahl', NIETE_P.slice(1).map(proz), [66.67, 44.44, 27.78, 15.74, 7.72, 3.09]);
gleich('Tutto-Chance je Würfelzahl', TUTTO_CHANCE.slice(1).map(proz), [33.33, 25.93, 24.49, 25.08, 26.07, 27.1]);
gleich('Straße je fehlender Zahl', STRASSE_CHANCE.slice(1).map(proz), [16.67, 13.89, 15.47, 17.16, 18.43, 19.69]);
let masse = 0, mittel = 0;
FEUERWERK.forEach((p, f) => { masse += p; mittel += p * f * 50; });
nahe('Feuerwerk: Summe 1', masse, 1, 1e-9);
nahe('Feuerwerk im Schnitt', mittel, 622.6, 0.05);
check('167 verschiedene Würfe', MENGEN.slice(1).reduce((n, m) => n + m.length, 0) === 167);

const ev = punkteRechnung();
nahe('ein Zug bringt im Schnitt 365,65', ev.NEU[0][0], 365.65, 0.005);
let ab = 0;
while (ev.NEU[0][ab] > 50 * ab) ab++;
check('nach einem Tutto ab 950 aufhören', ab * 50 === 950, ab * 50);
let drei = 0;
while (uWert(ev, 0, 0, 3, drei) > 50 * drei) drei++;
check('mit drei Würfeln ab 400 aufhören (Bonus 200)', drei * 50 === 400, drei * 50);

nahe('Gewinnchance: wer anfängt', gewinnchance(0, 0, 0), 0.47938, 2e-5);
nahe('Gewinnchance: als Zweiter', gewinnchance(0, 0, 1), 0.56142, 2e-5);
nahe('Tabelle gegen Zug-Rechnung, 0:0', spielRechnung(0, 0, 0, false).NEU[0][0], gewinnchance(0, 0, 0), 2e-5);
nahe('Tabelle gegen Zug-Rechnung, 3.000:4.500', spielRechnung(60, 90, 1, false).NEU[0][0], gewinnchance(60, 90, 1), 2e-5);
check('letzter Zug: wer vorn liegt, gewinnt', spielRechnung(120, 100, 1, true).pleite[0] === 1);

// Stichprobe der Vergleichsfälle aus der unabhängigen Python-Rechnung (alle 365.508 liefen vor der Übernahme).
const zeilen = fs.readFileSync(new URL('./vergleich.txt', import.meta.url), 'utf8').trim().split('\n');
let falsch = 0;
for (const zeile of zeilen) {
  const [karte, augen, P, k, pts, art] = zeile.split('|');
  const lage = { karte, punkte: Number(P), wurf: augen.split('').map(Number), liegt: [], klee: 0 };
  const liste = moeglichkeiten(lage, ev);
  if (art === 'niete') { if (liste.length) falsch++; continue; }
  const o = besteMoeglichkeit(liste);
  const a = o.tutto ? (o.aktion === 'karte' ? 'karte' : 'tuttostopp') : o.aktion;
  if (!(a === art && o.k === Number(k) && o.pts === Number(pts)) || positionenDer(lage, o).length !== o.k) falsch++;
}
check(`${zeilen.length} Vergleichsfälle`, zeilen.length > 2000 && falsch === 0, falsch);

fertig('Logik');
