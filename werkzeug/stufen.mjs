/*
 * Wie stark sind die Stufen der Bots? Lässt je Stufe n Partien zu zweit gegen den Bot „Schwer“ spielen
 * (jedes Mal neu gemischt, wer anfängt, wechselt) und sagt, wie viele die Stufe gewinnt.
 *
 *   node werkzeug/stufen.mjs 2000            beide Stufen, je 2000 Partien (etwa eine Viertelstunde)
 *   node werkzeug/stufen.mjs 2000 leicht     nur eine
 *   node werkzeug/stufen.mjs 5000 g=0.3,g=2  andere Werte für g zum Ausprobieren – dann gegen den
 *                                            Punkteschnitt (g = 1) statt gegen Schwer, das geht viel schneller
 *
 * Die Zahlen stehen im README unter „Bots“.
 */
import { neuerBot, nutzenRechnung, ZOCKEN } from '../js/bot.js';
import { lageAus, moeglichkeiten, besteMoeglichkeit, positionenDer } from '../js/coach.js';
import { neuesSpiel, zieheKarte, entscheide, istLetzterZug, ZIEL_PUNKTE } from '../js/spiel.js';

const bot = neuerBot();
/** Ein Spieler: eine Stufe ('leicht', 'mittel', 'schwer') oder {g} – derselbe Bot mit einem anderen Wert für g. */
function wahl(s, wer) {
  if (typeof wer === 'string') return bot.wahl(s, wer);
  const lage = lageAus(s);
  if (!istLetzterZug(s)) {
    const liste = moeglichkeiten(lage, nutzenRechnung(wer.g));
    if (!liste.some((o) => o.aktion === 'stopp' && s.stand[s.dran] + o.stand >= ZIEL_PUNKTE)) {
      const o = besteMoeglichkeit(liste);
      return { positionen: positionenDer(lage, o), aktion: o.aktion };
    }
  }
  return bot.wahl(s, 'schwer');
}

function partie(spieler, starter) {
  const s = neuesSpiel(2, starter, false);
  const bilder = [];
  while (!s.ende) {
    const platz = s.dran, nr = s.zugNr;
    let r = zieheKarte(s, bilder);
    while (r.ok && !s.ende && s.dran === platz && s.zugNr === nr && s.zug.phase === 'wahl') {
      const w = wahl(s, spieler[platz]);
      r = entscheide(s, w.positionen, w.aktion, bilder);
    }
    bilder.length = 0;
  }
  return { punkte: s.ende.sieger.length === 2 ? 0.5 : (s.ende.sieger[0] === 0 ? 1 : 0), runden: s.runde };
}

const n = Number(process.argv[2]) || 2000;
const wer = (process.argv[3] || 'leicht,mittel').split(',');
for (const name of wer) {
  const eigen = /^g=/.test(name);
  const ich = eigen ? { g: Number(name.slice(2)) } : name;
  const gegner = eigen ? { g: 1 } : 'schwer';
  let siege = 0, runden = 0;
  const t0 = Date.now();
  for (let i = 0; i < n; i++) { const r = partie([ich, gegner], i % 2); siege += r.punkte; runden += r.runden; }
  const p = siege / n, breite = 1.96 * Math.sqrt(p * (1 - p) / n);
  console.log(`${eigen ? name : `${name} (g = ${ZOCKEN[name] ?? '–'})`} gegen ${eigen ? 'den Punkteschnitt' : 'Schwer'}: ${(100 * p).toFixed(1)} % ± ${(100 * breite).toFixed(1)} gewonnen · ${(runden / n).toFixed(1)} Runden je Partie · ${n} Partien in ${Math.round((Date.now() - t0) / 1000)} s`);
}
