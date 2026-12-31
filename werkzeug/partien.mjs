/*
 * Prüft Spiel und Bot gegen die Tabelle des Solvers: viele ganze Partien Bot gegen Bot zu zweit, die Karte
 * jedes Mal neu gemischt (so rechnet die Tabelle). Wer anfängt, muss so oft gewinnen, wie die Tabelle sagt.
 *
 *   node werkzeug/partien.mjs 3000             # dauert ein paar Minuten
 *   node werkzeug/partien.mjs 3000 stapel      # mit echtem Stapel, so wie in der App – fast dieselbe Zahl
 */
import { gewinnchance } from '../js/logik.js';
import { neuerBot } from '../js/bot.js';
import { neuesSpiel } from '../js/spiel.js';

const N = Number(process.argv[2] || 2000);
let erster = 0, runden = 0, klee = 0, remis = 0;
const t0 = Date.now();
for (let p = 0; p < N; p++) {
  const s = neuesSpiel(2, 0, process.argv[3] === 'stapel');
  const bot = neuerBot();
  while (!s.ende) bot.zug(s, []);
  if (s.ende.sieger.length === 2) { remis++; erster += 0.5; } else if (s.ende.sieger[0] === 0) erster++;
  if (s.ende.art === 'kleeblatt') klee++;
  runden += s.runde;
}
const anteil = erster / N, fehler = Math.sqrt(anteil * (1 - anteil) / N);
console.log(`${N} Partien in ${Math.round((Date.now() - t0) / 1000)} s: Der Erste gewinnt ${(100 * anteil).toFixed(2)} % ± ${(100 * fehler).toFixed(2)} (Tabelle ${(100 * gewinnchance(0, 0, 0)).toFixed(2)} %), `
  + `${(runden / N).toFixed(1)} Runden im Schnitt, ${klee}-mal Kleeblatt, ${remis} unentschieden.`);
