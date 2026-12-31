/*
 * Die Regeln am Tisch: jede Karte, Plus/Minus und Spielende mit mehreren Plätzen, der Stapel, die Bilder.
 * Karten und Würfe sind vorgegeben, damit jeder Fall genau das prüft, was er prüfen soll.
 */
import { check, gleich, fertig, fester } from './pruefen.mjs';
import { STAPEL } from '../js/logik.js';
import { neuesSpiel, zieheKarte, entscheide, pruefeWahl, erlaubteAktionen, allesGueltige, setzeZufall, folgende, letzterPlatz, istLetzterZug,
  kartenImStapel, rechenLage, zufallsZahl } from '../js/spiel.js';

const arten = (bilder) => bilder.map((b) => b.art).join(' ');
/** Ein Spiel mit vorgegebenen Ständen, platz ist dran. */
function spiel(stand, dran, starter = 0) {
  const s = neuesSpiel(stand.length, starter, false);
  s.stand = stand.slice(); s.dran = dran;
  return s;
}
function zug(s, karten, wuerfe, schritte) {
  const bilder = [], v = { karten: karten.slice(), wuerfe: wuerfe.map((w) => w.slice()) };
  let r = zieheKarte(s, bilder, v);
  for (const [pos, aktion] of schritte) { if (!r.ok) break; r = entscheide(s, pos, aktion, bilder, v); }
  return { r, bilder, v };
}

// ---- Stop
{
  const s = spiel([0, 0, 0], 0);
  const { bilder } = zug(s, ['stop'], [], []);
  gleich('Stop: Bilder', arten(bilder), 'karte aus zug');
  check('Stop: der Nächste ist dran', s.dran === 1 && s.zug.phase === 'karte' && s.zug.karten === 0);
  gleich('Stop: Grund', bilder[1].grund, 'stop');
}
// ---- Bonus mit Tutto, aufhören
{
  const s = spiel([0, 100, 0], 1);
  const { bilder } = zug(s, ['300'], [[1, 1, 1, 5, 5, 5]], [[[0, 1, 2, 3, 4, 5], 'stopp']]);
  gleich('Bonus-Tutto: Bilder', arten(bilder), 'karte wurf wahl tutto aus zug');
  gleich('Bonus-Tutto: 1.000 + 500 + 300', s.stand, [0, 1900, 0]);
  check('Bonus-Tutto: im Tutto-Bild liegen alle sechs', bilder[3].seite.length === 6 && bilder[3].punkte === 1800);
  check('wahl-Bild zeigt den Wurf vor dem Weglegen', bilder[2].wurf.length === 6 && bilder[2].pos.length === 6 && bilder[2].aktion === 'stopp');
}
// ---- ×2 über zwei Würfe
{
  const s = spiel([0, 0], 0);
  zug(s, ['x2'], [[1, 5, 2, 3, 4, 6], [1, 1, 5, 5]], [[[0, 1], 'weiter'], [[0, 1, 2, 3], 'stopp']]);
  gleich('×2: (150 + 300) mal zwei', s.stand, [900, 0]);
}
// ---- Niete
{
  const s = spiel([500, 0], 0);
  const { bilder } = zug(s, ['600'], [[1, 5, 2, 3, 4, 6], [2, 3, 4, 6]], [[[0, 1], 'weiter']]);
  gleich('Niete: Bilder', arten(bilder), 'karte wurf wahl wurf aus zug');
  check('Niete: 150 Punkte weg', bilder[4].grund === 'niete' && bilder[4].verloren === 150 && bilder[3].niete === true);
  gleich('Niete: Stand bleibt', s.stand, [500, 0]);
}
// ---- Tutto, neue Karte, dann Stop: alles weg
{
  const s = spiel([0, 0], 0);
  const { bilder } = zug(s, ['200', 'stop'], [[1, 1, 1, 1, 1, 1]], [[[0, 1, 2, 3, 4, 5], 'karte']]);
  gleich('neue Karte nach Tutto: Bilder', arten(bilder), 'karte wurf wahl tutto karte aus zug');
  check('Stop nach Tutto: 2.200 Punkte weg', bilder[5].verloren === 2200 && s.stand[0] === 0);
}
// ---- Feuerwerk
{
  const s = spiel([0, 0], 0);
  const { bilder } = zug(s, ['feuerwerk'], [[1, 2, 2, 3, 3, 4], [2, 3, 4, 6, 6]], []);
  gleich('Feuerwerk: Bilder', arten(bilder), 'karte wurf wahl wurf aus zug');
  check('Feuerwerk: die 100 bleiben', s.stand[0] === 100 && bilder[4].grund === 'feuerwerk' && bilder[2].aktion === 'pflicht');
  const t = spiel([0, 0], 0);
  const r = zug(t, ['feuerwerk'], [[1, 1, 1, 5, 5, 5], [2, 2, 3, 3, 4, 4]], []);
  gleich('Feuerwerk mit Tutto: Bilder', arten(r.bilder), 'karte wurf wahl tutto wurf aus zug');
  check('Feuerwerk mit Tutto: 1.500 und weiter mit sechs', t.stand[0] === 1500 && r.bilder[4].wurf.length === 6);
  const u = spiel([0, 0], 0);
  zug(u, ['400', 'feuerwerk'], [[1, 1, 1, 1, 1, 1], [5, 2, 2, 3, 3, 4], [2, 2, 3, 4, 6]], [[[0, 1, 2, 3, 4, 5], 'karte']]);
  check('Feuerwerk behält auch die Punkte der Karte davor', u.stand[0] === 2000 + 400 + 50, u.stand);
}
// ---- Feuerwerk von Hand (t9; aus der Familie, 31.12.2026: „Glaube bei Feuerwerk spielt der automatisch für einen“)
{
  const wuerfe = [[1, 2, 2, 3, 3, 4], [5, 1, 1, 1, 6], [1], [2, 2, 3, 3, 4, 6]];
  const s = spiel([0, 0], 0), bilder = [], v = { karten: ['feuerwerk'], wuerfe: wuerfe.map((w) => w.slice()) };
  zieheKarte(s, bilder, v, true);
  gleich('selbst gewürfelt: Nach dem ersten Wurf hält es an', [arten(bilder), s.zug.phase, s.zug.punkte, s.dran], ['karte wurf', 'wahl', 0, 0]);
  gleich('… es geht nur Weiterwürfeln', erlaubteAktionen('feuerwerk', 5, 0), ['weiter']);
  check('… Aufhören nicht, und ungültige Würfel auch nicht', !entscheide(s, [0], 'stopp', bilder, v, true).ok && !entscheide(s, [1], 'weiter', bilder, v, true).ok && s.zug.wurf.length === 6);
  check('ein Tipp: Die 1 liegt zur Seite, fünf Würfel rollen, wieder Halt', entscheide(s, allesGueltige(s), 'weiter', bilder, v, true).ok && arten(bilder) === 'karte wurf wahl wurf' && s.zug.punkte === 100 && s.zug.wurf.length === 5 && s.zug.phase === 'wahl');
  check('nur einen Teil des Gültigen wegzulegen geht nicht', pruefeWahl(s, [0]) === null && !entscheide(s, [0], 'weiter', bilder, v, true).ok && pruefeWahl(s, [0, 1, 2, 3]).k === 4);
  entscheide(s, allesGueltige(s), 'weiter', bilder, v, true);
  const r = entscheide(s, allesGueltige(s), 'weiter', bilder, v, true);
  check('der letzte Würfel macht das Tutto, danach die Niete: Der Zug ist vorbei, alles ist aufgeschrieben', r.ok && r.tutto && arten(bilder) === 'karte wurf wahl wurf wahl wurf wahl tutto wurf aus zug' && s.stand[0] === 1250 && s.dran === 1, [arten(bilder), s.stand]);
  const b = spiel([0, 0], 0), dort = [];
  zieheKarte(b, dort, { karten: ['feuerwerk'], wuerfe: wuerfe.map((w) => w.slice()) });
  gleich('für einen Bot läuft es weiter von selbst durch – mit denselben Bildern und Punkten', [arten(dort), b.stand], [arten(bilder), s.stand]);
  const u = spiel([0, 0], 0), v2 = { karten: ['400', 'feuerwerk'], wuerfe: [[1, 1, 1, 1, 1, 1], [5, 2, 2, 3, 3, 4], [2, 2, 3, 4, 6]] };
  zieheKarte(u, [], v2, true);
  entscheide(u, [0, 1, 2, 3, 4, 5], 'karte', [], v2, true);
  check('auch wenn es nach einem Tutto als neue Karte kommt', u.zug.karte === 'feuerwerk' && u.zug.phase === 'wahl' && u.zug.punkte === 2400);
}
// ---- Plus/Minus mit mehreren
{
  const tutto = [[1, 1, 1, 5, 5, 5]], alle = [[[0, 1, 2, 3, 4, 5], 'stopp']];
  let s = spiel([2000, 3000, 3000, 500], 0);
  let x = zug(s, ['plusminus'], tutto, alle);
  gleich('Plus/Minus: beide Führenden verlieren, der Würfelnde bekommt genau 1.000', s.stand, [3000, 2000, 2000, 500]);
  gleich('Plus/Minus: Abzüge im Tutto-Bild', x.bilder[3].abzuege, [{ platz: 1, punkte: 1000 }, { platz: 2, punkte: 1000 }]);
  s = spiel([3000, 2000, 500], 0);
  zug(s, ['plusminus'], tutto, alle);
  gleich('Plus/Minus: wer allein vorn liegt, zieht niemandem etwas ab', s.stand, [4000, 2000, 500]);
  s = spiel([3000, 3000, 500], 0);
  zug(s, ['plusminus'], tutto, alle);
  gleich('Plus/Minus: bei Gleichstand vorn verliert der andere', s.stand, [4000, 2000, 500]);
  s = spiel([0, 600, 200], 0);
  zug(s, ['plusminus'], tutto, alle);
  gleich('Plus/Minus: niemand fällt unter 0', s.stand, [1000, 0, 200]);
  s = spiel([0, 0, 0], 2);
  zug(s, ['plusminus'], tutto, alle);
  gleich('Plus/Minus: bei 0:0:0 verliert niemand', s.stand, [0, 0, 1000]);
  s = spiel([1000, 2000], 0);
  x = zug(s, ['plusminus', '200'], [tutto[0], [2, 3, 4, 6, 6, 2]], [[[0, 1, 2, 3, 4, 5], 'karte']]);
  gleich('Plus/Minus: der Abzug bleibt, auch wenn der Zug danach scheitert', s.stand, [1000, 1000]);
  check('Plus/Minus: aufhören vor dem Tutto ist verboten', !erlaubteAktionen('plusminus', 3, 0).includes('stopp'));
  s = spiel([0, 0], 0);
  x = zug(s, ['plusminus'], [[1, 5, 2, 2, 3, 4], [1, 1, 5, 5]], [[[0, 1], 'weiter'], [[0, 1, 2, 3], 'stopp']]);
  gleich('Plus/Minus: die Würfel zählen nicht, es gibt genau 1.000', s.stand, [1000, 0]);
}
// ---- Straße
{
  const s = spiel([0, 0], 0);
  const x = zug(s, ['strasse'], [[1, 2, 3, 3, 3, 3], [4, 4, 4], [5, 6]], [[[0, 1, 2], 'weiter'], [[1], 'weiter'], [[0, 1], 'stopp']]);
  gleich('Straße: 2.000', s.stand, [2000, 0]);
  check('Straße: zählt als Tutto', arten(x.bilder).includes('tutto'));
  const t = spiel([0, 0], 0);
  const y = zug(t, ['strasse'], [[1, 2, 3, 3, 3, 3], [1, 2, 3]], [[[0, 1, 2], 'weiter']]);
  check('Straße: kein neuer Wert ist eine Niete', y.bilder.some((b) => b.art === 'aus' && b.grund === 'niete') && t.stand[0] === 0);
  const u = spiel([0, 0], 0);
  zieheKarte(u, [], { karten: ['strasse'], wuerfe: [[1, 1, 2, 3, 3, 3]] });
  check('Straße: dieselbe Zahl nicht zweimal', pruefeWahl(u, [0, 1]) === null && pruefeWahl(u, [0, 2]).k === 2);
  gleich('Straße: alles Gültige', allesGueltige(u), [0, 2, 3]);
}
// ---- Kleeblatt
{
  const s = spiel([0, 5000, 0], 2);
  const sechs = [0, 1, 2, 3, 4, 5];
  const x = zug(s, ['kleeblatt'], [[1, 1, 1, 5, 5, 5], [1, 1, 1, 1, 1, 1]], [[sechs, 'weiter'], [sechs, 'sieg']]);
  gleich('Kleeblatt: Bilder', arten(x.bilder), 'karte wurf wahl tutto wurf wahl tutto aus ende');
  gleich('Kleeblatt: sofort gewonnen', s.ende, { sieger: [2], art: 'kleeblatt' });
  check('Kleeblatt: nach dem ersten Tutto darf man nicht aufhören', erlaubteAktionen('kleeblatt', 0, 0).join() === 'weiter');
  check('nach dem Ende geht nichts mehr', zieheKarte(s, []).ok === false && entscheide(s, [0], 'weiter', []).ok === false);
}
// ---- Spielende: Die Runde wird zu Ende gespielt
{
  const tutto = [[1, 1, 1, 5, 5, 5]], alle = [[[0, 1, 2, 3, 4, 5], 'stopp']];
  // Reihenfolge der Runde: 1, 2, 0
  let s = spiel([5000, 5000, 5000], 1, 1);
  gleich('Runde: wer nach Platz 1 noch kommt', folgende(s), [2, 0]);
  check('Runde: Platz 0 würfelt als Letzter', letzterPlatz(s) === 0);
  zug(s, ['600'], tutto, alle);                       // Platz 1: 5.000 + 2.100
  check('6.000 erreicht: das Spiel läuft weiter', !s.ende && s.ziel === 1 && s.dran === 2 && istLetzterZug(s));
  zug(s, ['stop'], [], []);                           // Platz 2
  const x = zug(s, ['x2'], tutto, alle);              // Platz 0: 5.000 + 3.000
  gleich('Ende nach der Runde: der höhere Stand gewinnt', s.ende, { sieger: [0], art: 'punkte' });
  gleich('Ende: Bilder', arten(x.bilder), 'karte wurf wahl tutto aus ende');
  gleich('Ende: Endstand im letzten Bild', x.bilder.at(-1).stand, [8000, 7100, 5000]);

  s = spiel([5000, 5000, 5000], 0, 1);                // Platz 0 ist der Letzte der Runde
  zug(s, ['600'], tutto, alle);
  gleich('der Letzte der Runde schreibt 6.000: sofort vorbei', s.ende, { sieger: [0], art: 'punkte' });

  s = spiel([5900, 5900, 0], 0, 0);
  zug(s, ['600'], [[1, 2, 2, 3, 3, 4]], [[[0], 'stopp']]);   // Platz 0: 6.000
  zug(s, ['600'], [[1, 2, 2, 3, 3, 4]], [[[0], 'stopp']]);   // Platz 1: 6.000
  zug(s, ['stop'], [], []);
  gleich('Gleichstand: beide gewinnen', s.ende, { sieger: [0, 1], art: 'punkte' });

  s = spiel([5900, 6500, 0], 0, 0);                   // Platz 1 hat schon 6.500 – so als wäre er später reduziert worden
  s.ziel = 1; s.dran = 2;
  zug(s, ['plusminus'], tutto, alle);
  gleich('Plus/Minus im letzten Zug zieht dem Führenden noch ab', s.stand, [5900, 5500, 1000]);
  gleich('… und es gewinnt, wer dann vorn liegt', s.ende.sieger, [0]);
}
// ---- Lage für den Solver zu zweit
{
  const s = spiel([1000, 2500], 1, 0);
  gleich('Rechenlage', rechenLage(s), { a: 50, b: 20, pos: 1, schluss: false });
}
// ---- Ungültiges
{
  const s = spiel([0, 0], 0);
  zieheKarte(s, [], { karten: ['500'], wuerfe: [[1, 5, 2, 2, 3, 4]] });
  check('doppelte Position', pruefeWahl(s, [0, 0]) === null);
  check('Position außerhalb', pruefeWahl(s, [6]) === null && pruefeWahl(s, [-1]) === null && pruefeWahl(s, ['0']) === null);
  check('zwei 2er zählen nicht', pruefeWahl(s, [2, 3]) === null);
  check('nichts gewählt', pruefeWahl(s, []) === null && entscheide(s, [], 'weiter', []).ok === false);
  check('neue Karte ohne Tutto', entscheide(s, [0], 'karte', []).ok === false);
  check('Karte ziehen mitten im Zug', zieheKarte(s, []).ok === false);
  check('nach Fehlversuchen unverändert', s.zug.wurf.length === 6 && s.zug.punkte === 0);
}
// ---- Der Stapel: 56 Karten, dann neu gemischt
{
  setzeZufall(fester(7));
  const s = neuesSpiel(3, 0, true);
  const gezogen = {};
  let karten = 0;
  for (let i = 0; i < 4000 && karten < 112; i++) {
    const bilder = [];
    if (s.zug.phase === 'karte') zieheKarte(s, bilder);
    else {
      const pos = allesGueltige(s);
      const r = entscheide(s, pos, erlaubteAktionen(s.zug.karte, s.zug.wuerfel - pruefeWahl(s, pos).k, s.zug.klee)[0], bilder);
      if (!r.ok) { check('Stapel: Zug geht', false, r.grund); break; }
    }
    for (const b of bilder) {
      if (b.art !== 'karte') continue;
      gezogen[b.karte] = (gezogen[b.karte] || 0) + 1;
      karten++;
      if (karten === 56) {
        check('Stapel: nach 56 Karten war jede Karte genau einmal dran', STAPEL.every((k) => gezogen[k.id] === k.anzahl), gezogen);
        check('Stapel: dann ist er leer', kartenImStapel(s) === 0);
      }
    }
    if (s.ende) { s.ende = null; s.ziel = -1; s.stand.fill(0); s.dran = 0; s.zugNr = 0; s.zug = { punkte: 0, karte: null, karten: 0, wuerfel: 6, wurf: null, seite: [], liegt: [], klee: 0, abzug: 0, phase: 'karte', ergebnis: null }; }
  }
  check('Stapel: nach 112 Karten jede genau zweimal', karten === 112 && STAPEL.every((k) => gezogen[k.id] === 2 * k.anzahl), gezogen);
  check('ohne Stapel: null', kartenImStapel(neuesSpiel(2, 0, false)) === null);
}
// ---- Zufällige Partien: Der Ablauf hält immer an einer Entscheidung, einem Zugbeginn oder dem Ende
{
  const z = fester(11);
  setzeZufall(z);
  let partien = 0, zuege = 0, ok = true, grund = '';
  for (let n = 2; n <= 6 && ok; n++) {
    for (let p = 0; p < 40 && ok; p++) {
      const s = neuesSpiel(n, zufallsZahl(n), p % 2 === 0);
      let schritte = 0;
      while (!s.ende && ok) {
        if (++schritte > 20000) { ok = false; grund = 'hört nicht auf'; break; }
        const bilder = [];
        let r;
        if (s.zug.phase === 'karte') { r = zieheKarte(s, bilder); zuege++; } else {
          const alle = allesGueltige(s);
          const pos = alle.slice(0, 1 + zufallsZahl(alle.length));
          const wahl = pruefeWahl(s, pos) || pruefeWahl(s, alle);
          const nimm = pruefeWahl(s, pos) ? pos : alle;
          const akt = erlaubteAktionen(s.zug.karte, s.zug.wuerfel - wahl.k, s.zug.klee);
          r = entscheide(s, nimm, akt[zufallsZahl(akt.length)], bilder);
        }
        if (!r.ok) { ok = false; grund = r.grund; }
        if (bilder.length === 0) { ok = false; grund = 'keine Bilder'; }
        if (!s.ende && !(s.zug.phase === 'wahl' || (s.zug.phase === 'karte' && s.zug.karten === 0))) { ok = false; grund = `hält in ${s.zug.phase}`; }
        if (s.stand.some((x) => x < 0 || x % 50 !== 0)) { ok = false; grund = 'krummer Stand'; }
        if (JSON.stringify(JSON.parse(JSON.stringify(bilder))) !== JSON.stringify(bilder)) { ok = false; grund = 'Bild ist kein JSON'; }
        const letztes = bilder.at(-1);
        if (letztes && JSON.stringify(letztes.stand) !== JSON.stringify(s.stand)) { ok = false; grund = 'letztes Bild zeigt nicht den Stand'; }
      }
      if (ok && s.ende.art === 'punkte' && !(Math.max(...s.stand) >= 6000 || s.ziel >= 0)) { ok = false; grund = 'Ende ohne 6.000'; }
      partien++;
    }
  }
  check(`zufällige Partien (${partien}, ${zuege} Züge)`, ok && partien === 200, grund);
  setzeZufall();
}

fertig('Spiel');
