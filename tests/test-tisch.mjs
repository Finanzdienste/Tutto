/*
 * Der Tisch (js/tisch.js) für sich: Bots mit Stufen, wer sie einstellen darf, was mit der Stufe passiert, wenn
 * jemand einen Bot ablöst oder einer für einen Menschen einspringt – und dass Tische aus älteren Fassungen (ohne
 * Stufe) weiterlaufen. Dazu die Ergebnisse der letzten Partien, an denen die Statistik mitzählt. Den Rest des Tischs
 * spielt tests/test-sitzung.mjs mit mehreren Handys durch.
 */
import { check, gleich, fertig, fester } from './pruefen.mjs';
import { neuerTisch, trainingsTisch, tu, lage, stufeVon, Regelfehler, BOT_STUFEN, BOT_NAMEN, STUFEN_NAME, STUFE_NEU, FORMAT } from '../js/tisch.js';
import { setzeZufall, MAX_PLAETZE } from '../js/spiel.js';
import { neuerBot } from '../js/bot.js';

const TOBI = { id: 'ptobi00000000000', name: 'Tobi' }, KIM = { id: 'pkim000000000000', name: 'Kim' };
/** Ein Bot, der nur mitschreibt, mit welcher Stufe er würfeln soll, und dann eine Stop-Karte zieht. */
const mitschreiber = () => { const b = { stufen: [], zug(s, bilder, vorgabe, stufe) { b.stufen.push(stufe); bilder.push({ art: 'zug' }); return { ok: true }; }, wahl() { throw new Error('nicht gebraucht'); } }; return b; };
const macht = (stand, a, wer = TOBI, bot = mitschreiber()) => tu(stand, a, { ich: wer.id, bot }).stand;
const verboten = (stand, a, wer) => { try { macht(stand, a, wer); return ''; } catch (e) { return e instanceof Regelfehler ? e.message : `falscher Fehler: ${e.message}`; } };

// ---------- In der Lobby ----------
let st = macht(neuerTisch(TOBI), { art: 'beitreten', name: 'Kim' }, KIM);
const vorher = JSON.stringify(st);
let mitBot = macht(st, { art: 'bot' });
gleich('ein neuer Bot spielt mittel', [mitBot.plaetze[2].name, mitBot.plaetze[2].stufe, STUFE_NEU], ['Blechi', 'mittel', 'mittel']);
check('der alte Stand bleibt, wie er war', JSON.stringify(st) === vorher);
gleich('oder gleich mit einer Stufe', macht(st, { art: 'bot', stufe: 'schwer' }).plaetze[2].stufe, 'schwer');
gleich('Unsinn als Stufe: mittel', macht(st, { art: 'bot', stufe: 'unbesiegbar' }).plaetze[2].stufe, 'mittel');
for (const stufe of BOT_STUFEN) gleich(`Stufe ${STUFEN_NAME[stufe]} einstellen`, macht(mitBot, { art: 'stufe', platz: 2, stufe }).plaetze[2].stufe, stufe);
check('nur der Gastgeber stellt die Stufe ein', /Gastgeber/.test(verboten(mitBot, { art: 'stufe', platz: 2, stufe: 'leicht' }, KIM)));
check('nur an Bots', /kein Bot/.test(verboten(mitBot, { art: 'stufe', platz: 1, stufe: 'leicht' })) && /kein Bot/.test(verboten(mitBot, { art: 'stufe', platz: 9, stufe: 'leicht' })));
check('nur die drei Stufen', /gibt es nicht/.test(verboten(mitBot, { art: 'stufe', platz: 2, stufe: 'unbesiegbar' })) && /gibt es nicht/.test(verboten(mitBot, { art: 'stufe', platz: 2, stufe: 'toString' })));
let voll = st;
while (voll.plaetze.length < MAX_PLAETZE) voll = macht(voll, { art: 'bot' });
check('voller Tisch: Jeder Bot heißt anders und hat eine Stufe', new Set(voll.plaetze.map((p) => p.name)).size === MAX_PLAETZE && voll.plaetze.slice(2).every((p) => p.stufe === 'mittel') && /voll/.test(verboten(voll, { art: 'bot' })));

// ---------- In der Partie ----------
setzeZufall(fester(4));
mitBot = macht(mitBot, { art: 'stufe', platz: 2, stufe: 'leicht' });
let partie = macht(mitBot, { art: 'start' });
check('in der Partie lässt sich die Stufe nicht mehr ändern', /vor der Partie/.test(verboten(partie, { art: 'stufe', platz: 2, stufe: 'schwer' })));
const dran = (stand, platz) => { const s = JSON.parse(JSON.stringify(stand)); s.spiel.dran = platz; return s; };
let bot = mitschreiber();
macht(dran(partie, 2), { art: 'botzug' }, KIM, bot);
gleich('der Bot würfelt mit seiner Stufe, egal auf wessen Handy', bot.stufen, ['leicht']);
bot = mitschreiber();
const ohneKim = macht(dran(partie, 1), { art: 'vertreten', platz: 1 });
macht(ohneKim, { art: 'botzug' }, TOBI, bot);
gleich('springt ein Bot für einen Menschen ein, spielt er schwer', bot.stufen, ['schwer']);
const LEA = { id: 'plea000000000000', name: 'Lea' };
const mitLea = macht(partie, { art: 'uebernehmen', platz: 2, name: 'Lea' }, LEA);
check('löst Lea den Bot ab, ist die Stufe weg', mitLea.plaetze[2].art === 'mensch' && mitLea.plaetze[2].name === 'Lea' && !('stufe' in mitLea.plaetze[2]));
const leaWeg = macht(mitLea, { art: 'verlassen' }, LEA);
gleich('geht Lea wieder, spielt der Bot für sie schwer', stufeVon(leaWeg.plaetze[2]), 'schwer');

// ---------- Tische aus älteren Fassungen: Bots ohne Stufe ----------
const alt = JSON.parse(JSON.stringify(partie));
delete alt.plaetze[2].stufe;
bot = mitschreiber();
macht(dran(alt, 2), { art: 'botzug' }, TOBI, bot);
gleich('ein Bot ohne Stufe spielt wie bisher: schwer', bot.stufen, ['schwer']);
gleich('… auch bei Unsinn im Feld', ['', 'unbesiegbar', 7, null, 'constructor'].map((stufe) => stufeVon({ art: 'bot', stufe })), Array(5).fill('schwer'));
gleich('das Format ist dasselbe geblieben – ältere Apps können mit am Tisch sitzen', FORMAT, 1);

// ---------- Feuerwerk: Menschen würfeln selbst, Bots in einem Rutsch (t9) ----------
{
  const wuerfe = () => [[1, 2, 2, 3, 3, 4], [5, 2, 3, 4, 6], [2, 3, 4, 6]];
  const ziehen = (stand, wer, art = 'karte', mehr = {}) => { const v = mehr.v || { karten: ['feuerwerk'], wuerfe: wuerfe() }; return { ...tu(stand, { art, ...mehr.a }, { ich: wer.id, bot: neuerBot(), vorgabe: v }), v }; };
  const eins = ziehen(dran(partie, 1), KIM);
  check('Kim zieht ein Feuerwerk: Der Tisch wartet auf ihren Tipp', eins.stand.spiel.zug.karte === 'feuerwerk' && eins.stand.spiel.zug.phase === 'wahl' && lage(eins.stand, KIM.id).amZug && !lage(eins.stand, TOBI.id).amZug);
  const zwei = ziehen(eins.stand, KIM, 'wahl', { v: eins.v, a: { positionen: [0], aktion: 'weiter' } });
  check('… sie würfelt weiter: 100 Punkte, der nächste Wurf liegt da', zwei.stand.spiel.zug.punkte === 100 && zwei.stand.spiel.zug.wurf.length === 5 && zwei.bilder.map((b) => b.art).join(' ') === 'wahl wurf');
  check('aufhören darf sie nicht', /geht bei dieser Karte/.test((() => { try { ziehen(zwei.stand, KIM, 'wahl', { v: zwei.v, a: { positionen: [0], aktion: 'stopp' } }); return ''; } catch (e) { return e.message; } })()));
  const weg = ziehen(tu(zwei.stand, { art: 'vertreten', platz: 1 }, { ich: TOBI.id, bot: neuerBot() }).stand, TOBI, 'botzug', { v: zwei.v });
  check('ist sie weg, würfelt der Bot ihr Feuerwerk zu Ende: 150 Punkte, der Nächste ist dran', weg.stand.spiel.stand[1] === 150 && weg.stand.spiel.dran === 2, weg.stand.spiel.stand);
  const vomBot = ziehen(dran(partie, 2), TOBI, 'botzug');
  check('das Feuerwerk eines Bots läuft weiter von selbst durch', vomBot.stand.spiel.stand[2] === 150 && vomBot.stand.spiel.dran === 0);
}

// ---------- Die Ergebnisse der letzten Partien bleiben am Tisch (t10) ----------
{
  /** Macht aus der laufenden Partie eine, die gerade zu Ende ging. */
  const zuEnde = (stand, punkte, sieger) => { const x = JSON.parse(JSON.stringify(stand)); x.phase = 'ende'; Object.assign(x.spiel, { stand: punkte, zug: null, ende: { sieger, art: 'punkte' } }); return x; };
  const ids = partie.plaetze.map((p) => p.id);
  check('solange eine Partie läuft oder ihr Ergebnis daliegt, steht nichts unter „fertig“', !('fertig' in partie) && !('fertig' in zuEnde(partie, [6000, 100, 200], [0])));
  let x = macht(zuEnde(partie, [6000, 100, 200], [0]), { art: 'nochmal' });
  gleich('nochmal: Das Ergebnis bleibt – Nummer, wer dabei war, Punkte, Sieger', x.fertig.map((f) => [f.nr, f.wer, f.punkte, f.sieger]), [[partie.partie, ids, [6000, 100, 200], [0]]]);
  check('… mit der Zeit in Sekunden', Math.abs(x.fertig[0].z - Date.now() / 1000) < 5 && Number.isInteger(x.fertig[0].z));
  x = macht(zuEnde(x, [50, 6100, 6100], [1, 2]), { art: 'lobby' });
  gleich('zurück in die Lobby: auch', x.fertig.map((f) => [f.nr, f.sieger]), [[1, [0]], [2, [1, 2]]]);
  check('in die Lobby mitten in einer Partie: Ohne Ergebnis kommt nichts dazu', macht(partie, { art: 'lobby' }).fertig === undefined);
  x = macht(x, { art: 'start' });
  for (let i = 0; i < 8; i++) x = macht(zuEnde(x, [6000, i, i], [0]), { art: 'nochmal' });
  gleich('es bleiben die letzten fünf', x.fertig.map((f) => f.nr), [6, 7, 8, 9, 10]);
  // Der größte Tisch, den es geben kann, muss noch durch die Grenze des Servers passen (12.000 Zeichen).
  const gross = { ...x, plaetze: Array.from({ length: 6 }, (y, i) => ({ id: `p${'x'.repeat(38)}${i}`, name: 'M'.repeat(14), art: 'mensch', auto: true, weg: true, siege: 999, freund: 'f'.repeat(24) })), wids: Array(20).fill('x'.repeat(10)) };
  gross.fertig = Array.from({ length: 5 }, (y, i) => ({ nr: 99999 + i, z: 1798700000, wer: gross.plaetze.map((p) => p.id), punkte: Array(6).fill(12345), sieger: [0, 1, 2, 3, 4, 5] }));
  check('auch der vollste Tisch bleibt weit unter der Grenze des Servers', JSON.stringify(gross).length < 6000, JSON.stringify(gross).length);
}

// ---------- Allein: ein bis drei Bots ----------
for (const [n, namen] of [[1, ['Du', 'Bot']], [2, ['Du', ...BOT_NAMEN.slice(0, 2)]], [3, ['Du', ...BOT_NAMEN.slice(0, 3)]]]) {
  const { stand, bilder } = trainingsTisch(TOBI, n, 'leicht', n);
  gleich(`allein gegen ${n}: Plätze, Stufe, wer anfängt`, [stand.plaetze.map((p) => p.name), stand.plaetze.slice(1).every((p) => p.stufe === 'leicht' && p.art === 'bot'), stand.spiel.n, stand.spiel.dran, bilder.length], [namen, true, n + 1, n, 1]);
}
gleich('Unsinn bei der Zahl der Bots: einer', [trainingsTisch(TOBI, 0, 'leicht', 0), trainingsTisch(TOBI, 0, 'leicht', NaN)].map((x) => x.stand.plaetze.length), [2, 2]);
gleich('höchstens drei', trainingsTisch(TOBI, 0, 'leicht', 9).stand.plaetze.length, 4);
check('allein bist du am Zug, wenn du dran bist', lage(trainingsTisch(TOBI, 0, 'mittel', 2).stand, TOBI.id).amZug && lage(trainingsTisch(TOBI, 1, 'mittel', 2).stand, TOBI.id).automatisch);

setzeZufall();
fertig('Tisch und Stufen');
