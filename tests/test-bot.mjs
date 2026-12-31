/*
 * Der Bot: Für zwei Plätze muss seine Rechnung genau die des Solvers sein; mit mehr Plätzen muss er
 * jede Partie regelgerecht zu Ende spielen und in den klaren Lagen das Offensichtliche tun.
 * Leicht und Mittel (Tobi, 30.12.2026: „auf verschiedener schwierigkeitsstufe“) müssen schwächer sein, aber
 * regelgerecht spielen und am Ziel richtig rechnen. Wie stark genau, misst werkzeug/stufen.mjs.
 */
import { check, gleich, fertig, fester } from './pruefen.mjs';
import { spielRechnung, STRASSE_CHANCE } from '../js/logik.js';
import { mehrRechnung, neuerBot, nutzenRechnung, ZOCKEN } from '../js/bot.js';
import { neuesSpiel, zieheKarte, entscheide, setzeZufall, zufallsZahl, rechenLage, pruefeWahl, erlaubteAktionen } from '../js/spiel.js';

// ---- zu zweit: dieselbe Rechnung wie js/logik.js, Zahl für Zahl
{
  const z = fester(3);
  let groesste = 0, faelle = 0;
  const vergleiche = (a, b, pos, schluss) => {
    const alt = spielRechnung(a, b, pos, schluss);
    const neu = mehrRechnung([a, b], 0, pos === 0 ? [1] : [], schluss);
    faelle++;
    if (alt.I !== neu.I || alt.mmax !== neu.mmax) { groesste = 1; return; }
    for (let i = 0; i < alt.U.length; i++) groesste = Math.max(groesste, Math.abs(alt.U[i] - neu.U[i]));
    for (let m = 0; m < alt.mmax; m++) for (let i = 0; i <= alt.I; i++) groesste = Math.max(groesste, Math.abs(alt.NEU[m][i] - neu.NEU[m][i]), Math.abs(alt.stopp[m][i] - neu.stopp[m][i]));
  };
  for (let i = 0; i < 40; i++) vergleiche(Math.floor(z() * 120), Math.floor(z() * 120), i % 2, false);
  for (const [a, b] of [[0, 0], [119, 119], [0, 119], [119, 0], [100, 100], [20, 0], [0, 20], [60, 70]]) { vergleiche(a, b, 0, false); vergleiche(a, b, 1, false); }
  for (let i = 0; i < 20; i++) vergleiche(Math.floor(z() * 150), 120 + Math.floor(z() * 60), 1, true);
  for (const [a, b] of [[119, 120], [0, 180], [125, 120], [120, 120], [100, 125]]) vergleiche(a, b, 1, true);
  check(`zu zweit gleich dem Solver (${faelle} Stände)`, groesste === 0, groesste);
}

// ---- klare Lagen mit mehreren Plätzen
{
  // Letzter Zug, zwei kommen noch: Knapp vorn zu liegen reicht nicht sicher.
  const knapp = mehrRechnung([100, 124, 118, 110], 0, [2, 3], true);
  const allein = mehrRechnung([100, 124, 118, 110], 0, [], true);
  check('letzter Zug ohne Nachfolger: vorn = gewonnen', allein.stopp[0][25] === 1 && allein.stopp[0][24] === 0.5 && allein.stopp[0][23] === 0);
  check('letzter Zug mit Nachfolgern: vorn ist noch kein Sieg', knapp.stopp[0][25] > 0.3 && knapp.stopp[0][25] < 0.9, knapp.stopp[0][25]);
  check('… und mehr Vorsprung ist mehr wert', knapp.stopp[0][60] > knapp.stopp[0][25]);
  // 6.000 aufschreiben, während noch jemand kommt
  const erster = mehrRechnung([110, 100, 90], 0, [1, 2], false);
  check('6.000 als Erster von dreien: zwei können noch kontern', erster.stopp[0][10] < 0.95 && erster.stopp[0][10] > 0.5, erster.stopp[0][10]);
  const letzter = mehrRechnung([110, 100, 90], 0, [], false);
  check('6.000 als Letzter der Runde: gewonnen', letzter.stopp[0][10] === 1);
  // Plus/Minus trifft alle Führenden
  const pm = mehrRechnung([40, 80, 80, 10], 0, [1, 2, 3], false);
  check('Plus/Minus: drei Stufen, solange andere vorn liegen', pm.mmax === 4);
  const vorn = mehrRechnung([80, 40, 40], 0, [1, 2], false);
  check('Plus/Minus: wer allein führt, hat keine Stufe', vorn.mmax === 1);
}

// ---- ganze Partien mit zwei bis sechs Bots
{
  setzeZufall(fester(5));
  let ok = true, grund = '', zuege = 0, partien = 0;
  for (let n = 2; n <= 6 && ok; n++) {
    for (let p = 0; p < (n === 2 ? 6 : 4) && ok; p++) {
      const s = neuesSpiel(n, zufallsZahl(n), true);
      const bot = neuerBot();
      while (!s.ende && ok) {
        if (++zuege > 20000) { ok = false; grund = 'hört nicht auf'; }
        const bilder = [];
        const nr = s.zugNr, platz = s.dran;
        const r = bot.zug(s, bilder);
        if (!r.ok) { ok = false; grund = r.grund; }
        if (!s.ende && (s.zugNr !== nr + 1 || s.dran !== (platz + 1) % n)) { ok = false; grund = 'der Zug ging nicht genau einen weiter'; }
        if (!['zug', 'ende'].includes(bilder.at(-1).art) || bilder[0].art !== 'karte') { ok = false; grund = 'Bilder'; }
      }
      partien++;
    }
  }
  check(`Bots spielen ${partien} Partien regelgerecht zu Ende (${zuege} Züge)`, ok, grund);
}

// ---- der Bot mitten in einem angefangenen Zug: wählt etwas Erlaubtes
{
  setzeZufall(fester(9));
  const bot = neuerBot();
  let ok = true;
  for (let i = 0; i < 300 && ok; i++) {
    const s = neuesSpiel(4, 0, true);
    s.stand = [0, 1, 2, 3].map(() => 50 * zufallsZahl(119));
    zieheKarte(s, []);
    if (s.ende || s.dran !== 0 || s.zug.phase !== 'wahl') continue;
    const w = bot.wahl(s);
    const wahl = pruefeWahl(s, w.positionen);
    ok = !!wahl && erlaubteAktionen(s.zug.karte, s.zug.wuerfel - wahl.k, s.zug.klee).includes(w.aktion);
  }
  check('der Bot wählt nur Erlaubtes', ok);
}

// ---- zu zweit, Karte jedes Mal neu gemischt (so läuft das Training): spielt regelgerecht zu Ende.
// Ob der Erste so oft gewinnt, wie die Tabelle sagt (47,94 %), prüft werkzeug/partien.mjs mit Tausenden
// Partien – das dauert Minuten und läuft deshalb nicht bei jedem Test mit (README „Der Solver“).
{
  setzeZufall(fester(21));
  let erster = 0, runden = 0;
  const N = 40;
  for (let p = 0; p < N; p++) {
    const s = neuesSpiel(2, 0, false);
    const bot = neuerBot();
    while (!s.ende) bot.zug(s, []);
    erster += s.ende.sieger.includes(0) ? 1 / s.ende.sieger.length : 0;
    runden += s.runde;
  }
  check(`${N} Partien Bot gegen Bot: plausibel (Anteil des Ersten, Rundenzahl)`, erster / N > 0.2 && erster / N < 0.8 && runden / N > 8 && runden / N < 25, [erster / N, runden / N]);
  const s = neuesSpiel(2, 1, false);
  check('Rechenlage passt zum Platz', rechenLage(s).pos === 0);
  setzeZufall();
}

// ---- Leicht und Mittel
{
  const STUFEN = ['leicht', 'mittel', 'schwer'];
  check('Leicht zockt mehr als Mittel, Mittel mehr als der reine Punkteschnitt', ZOCKEN.leicht > ZOCKEN.mittel && ZOCKEN.mittel > 1 && !('schwer' in ZOCKEN));
  check('die Nutzen-Rechnung wird je Stufe nur einmal gemacht', nutzenRechnung(ZOCKEN.leicht) === nutzenRechnung(ZOCKEN.leicht) && nutzenRechnung(ZOCKEN.leicht) !== nutzenRechnung(ZOCKEN.mittel));

  // Ganze Partien, jede Stufe an einem eigenen Platz, zu zweit bis zu fünft.
  setzeZufall(fester(31));
  let ok = true, grund = '', partien = 0;
  for (let n = 2; n <= 5 && ok; n++) {
    for (let p = 0; p < 4 && ok; p++) {
      const s = neuesSpiel(n, zufallsZahl(n), p % 2 === 0);
      const bot = neuerBot();
      let zuege = 0;
      while (!s.ende && ok) {
        const nr = s.zugNr, bilder = [];
        const r = bot.zug(s, bilder, undefined, STUFEN[s.dran % 3]);
        if (!r.ok) { ok = false; grund = r.grund; }
        if (!s.ende && s.zugNr !== nr + 1) { ok = false; grund = 'der Zug ging nicht genau einen weiter'; }
        if (++zuege > 3000) { ok = false; grund = 'hört nicht auf'; }
      }
      partien++;
    }
  }
  check(`gemischte Stufen: ${partien} Partien regelgerecht zu Ende`, ok, grund);

  // Eine Lage mit fester Karte und festem Wurf; was tut welche Stufe?
  const lage = (stand, karte, wuerfe, { ziel = -1, dran = 0, starter = 0 } = {}) => {
    const s = neuesSpiel(stand.length, starter, false);
    s.stand = stand.slice(); s.dran = dran; s.ziel = ziel;
    zieheKarte(s, [], { karten: [karte], wuerfe });
    return s;
  };
  // 200er-Karte, Wurf 1 1 1 2 3 4: Drei 1er sind 1.000 Punkte, übrig blieben drei Würfel. Weiterwürfeln geht in
  // gut einem Viertel der Fälle schief.
  const bot = neuerBot();
  const tut = (stufe, s) => bot.wahl(s, stufe).aktion;
  gleich('1.000 Punkte und noch drei Würfel: Schwer und Mittel schreiben auf, Leicht würfelt weiter', STUFEN.map((x) => tut(x, lage([0, 0], '200', [[1, 1, 1, 2, 3, 4]]))), ['weiter', 'stopp', 'stopp']);
  // Am Ziel rechnen alle richtig: 5.000 + 1.000 = 6.000 als Letzter der Runde – gewonnen.
  gleich('reicht Aufhören zum Sieg, hört jede Stufe auf', STUFEN.map((x) => tut(x, lage([5000, 3000], '200', [[1, 1, 1, 2, 3, 4]], { starter: 1 }))), ['stopp', 'stopp', 'stopp']);
  // Letzter Zug, 1.000 reichen nicht: Aufhören hieße verlieren.
  gleich('letzter Zug und es reicht nicht: Keine Stufe gibt auf', STUFEN.map((x) => tut(x, lage([3000, 6200], '200', [[1, 1, 1, 2, 3, 4]], { ziel: 1, starter: 1 }))), ['weiter', 'weiter', 'weiter']);

  // Die Straße (aus der Familie, 31.12.2026: „bei Straße nehmen die Bots immer nur einen raus“).
  const raus = (stufe, s) => { const w = bot.wahl(s, stufe); return [w.positionen.map((p) => s.zug.wurf[p]).sort().join(''), w.aktion]; };
  gleich('Straße, vier neue Zahlen im ersten Wurf: Leicht und Mittel legen alle raus', STUFEN.slice(0, 2).map((x) => raus(x, lage([0, 0], 'strasse', [[3, 1, 2, 3, 4, 4]]))), [['1234', 'weiter'], ['1234', 'weiter']]);
  gleich('… Schwer legt eine raus und würfelt mit fünf weiter', [raus('schwer', lage([0, 0], 'strasse', [[3, 1, 2, 3, 4, 4]]))].map(([z, a]) => [z.length, a])[0], [1, 'weiter']);
  gleich('… auch im letzten Zug', STUFEN.slice(0, 2).map((x) => raus(x, lage([3000, 6200], 'strasse', [[3, 1, 2, 3, 4, 4]], { ziel: 1, starter: 1 }))[0]), ['1234', '1234']);
  gleich('… und alle sechs auf einmal sind für jede Stufe die fertige Straße', STUFEN.map((x) => raus(x, lage([0, 0], 'strasse', [[6, 5, 4, 3, 2, 1]]))[0]), ['123456', '123456', '123456']);
  // Was die Regeln in der App dazu sagen („in 20 von 100 Fällen, mit ‚immer alle raus‘ in 16“) und die Tabelle im README
  // („Feuerwerk und Straße“), nachgerechnet: m Zahlen fehlen, m Würfel rollen, raus(m, neue) davon kommen zur Seite.
  const klappt = (zurSeite) => {
    const w = [1];
    for (let m = 1; m <= 6; m++) {
      let summe = 0;
      for (let x = 0; x < 6 ** m; x++) { let y = x; const neu = new Set(); for (let i = 0; i < m; i++) { if (y % 6 < m) neu.add(y % 6); y = Math.floor(y / 6); } if (neu.size) summe += w[m - zurSeite(m, neu.size)]; }
      w.push(summe / 6 ** m);
    }
    return w[6];
  };
  const quoten = [STRASSE_CHANCE[6], klappt((m, neue) => (neue === m ? m : 1)), klappt((m, neue) => neue)].map((x) => (100 * x).toFixed(2));
  gleich('Straße schaffen: mit der besten Wahl, „immer nur eine raus“, „immer alle raus“', quoten, ['19.69', '18.52', '16.28']);
  // Ein Mensch verschwindet mitten in seinem Feuerwerk: Der Bot würfelt es zu Ende.
  {
    const s = neuesSpiel(2, 0, false), v = { karten: ['feuerwerk'], wuerfe: [[1, 2, 2, 3, 3, 4], [5, 2, 3, 4, 6], [2, 3, 4, 6]] };
    zieheKarte(s, [], v, true);
    const w = bot.wahl(s, 'schwer');
    check('Feuerwerk mitten im Zug übernommen: Der Bot spielt es bis zur Niete durch', w.aktion === 'weiter' && entscheide(s, w.positionen, w.aktion, [], v).ok && s.stand[0] === 150 && s.dran === 1, s.stand);
  }

  // Nur Erlaubtes, mitten im Zug und mit jeder Karte.
  setzeZufall(fester(77));
  let erlaubt = true, lagen = 0;
  for (let i = 0; i < 900 && erlaubt; i++) {
    const s = neuesSpiel(2 + zufallsZahl(4), 0, true);
    s.stand = s.stand.map(() => 50 * zufallsZahl(119));
    zieheKarte(s, []);
    for (let k = 0; k < 3 && erlaubt && !s.ende && s.dran === 0 && s.zug.phase === 'wahl'; k++) {
      const w = bot.wahl(s, STUFEN[i % 3]);
      const wahl = pruefeWahl(s, w.positionen);
      erlaubt = !!wahl && erlaubteAktionen(s.zug.karte, s.zug.wuerfel - wahl.k, s.zug.klee).includes(w.aktion);
      lagen++;
      if (!erlaubt || !entscheide(s, w.positionen, w.aktion, []).ok) break;
    }
  }
  check(`jede Stufe wählt nur Erlaubtes (${lagen} Lagen)`, erlaubt && lagen > 500, lagen);

  // Grob nachgemessen, mit festem Zufall: Schwer schlägt Leicht deutlich (genau: README „Bots“, 26 %).
  setzeZufall(fester(5));
  let siege = 0;
  const N = 60;
  for (let p = 0; p < N; p++) {
    const s = neuesSpiel(2, p % 2, false);
    const b = neuerBot();
    while (!s.ende) b.zug(s, [], undefined, s.dran === 0 ? 'leicht' : 'schwer');
    if (s.ende.sieger.includes(0)) siege += 1 / s.ende.sieger.length;
  }
  check(`Leicht gewinnt gegen Schwer deutlich seltener als die Hälfte (${siege} von ${N})`, siege / N > 0.08 && siege / N < 0.42, siege / N);
  setzeZufall();
}

fertig('Bot');
