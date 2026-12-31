/*
 * Der echte Stapel (README „Der echte Stapel“): Rechnet der Coach richtig mit dem, was noch im Stapel liegt?
 *  - gegen eine zweite Rechnung ohne jede Abkürzung (letzter Zug, alle Würfe und Stapel als Baum),
 *  - gegen gespielte Partien: tests/stapel-gespielt.txt, je Zeile zwei Möglichkeiten und wie weit sie in Millionen
 *    Partien mit echtem Stapel auseinanderlagen (werkzeug/stapel_probe.c),
 *  - und was der Coach dazu sagt.
 */
import { readFileSync } from 'node:fs';
import { check, gleich, fertig, fester } from './pruefen.mjs';
import { STAPEL, MENGEN, NIETE_P, TUTTO_CHANCE, STRASSE_CHANCE, FEUERWERK, BONUS_SCHRITTE, spielRechnung, punkteRechnung, gewinnchance,
  vollerStapel, kartenZahl, ohneKarte, nachZug, pruefeAuswahl } from '../js/logik.js';
import { mehrRechnung, neuerBot } from '../js/bot.js';
import { bewerte, stopSatz } from '../js/coach.js';
import { neuesSpiel, zieheKarte, entscheide, setzeZufall, kartenImStapel } from '../js/spiel.js';

const NR = Object.fromEntries(STAPEL.map((k, i) => [k.id, i]));
/** Ein Stapel aus Namen: stapel({ stop: 2, x2: 1 }) */
const stapel = (was) => STAPEL.map((k) => was[k.id] || 0);

// ---------- Ziehen ----------
{
  let s = vollerStapel();
  check('voller Stapel: 56 Karten', kartenZahl(s) === 56);
  const vorher = s.join();
  s = ohneKarte(s, NR.stop);
  check('eine Stop-Karte weniger, der alte Stapel bleibt, wie er war', s[NR.stop] === 9 && kartenZahl(s) === 55 && vollerStapel().join() === vorher);
  gleich('leer: vor der nächsten Karte kommen alle zurück', ohneKarte(stapel({}), NR['200']), ohneKarte(vollerStapel(), NR['200']));
  const spiel = neuesSpiel(2, 0);
  check('ein neues Spiel hat von sich aus einen Stapel', kartenImStapel(spiel) === 56);
  setzeZufall(fester(5));
  zieheKarte(spiel, []);
  setzeZufall();
  check('nach der ersten Karte liegen noch 55 darin', kartenImStapel(spiel) === 55);
}

// ---------- Letzter Zug: noch einmal gerechnet, als Baum über alle Würfe und Stapel ----------
/** Chance, im letzten Zug mehr als d (50er-Schritte) zu holen. Alles in Einzelschritten, nichts wird abgekürzt. */
function baum(dAnfang, karten) {
  const merk = new Map();
  const ende = (i, d) => (i > d ? 1 : (i === d ? 0.5 : 0));
  const vorWurf = (i, d, c, n, rest) => {
    const key = `w${i},${d},${c},${n},${rest}`;
    if (merk.has(key)) return merk.get(key);
    let v = NIETE_P[n] * ende(0, d);
    for (const s of MENGEN[n]) {
      let best = 0;
      for (let o = 0; o < s.opt.length; o += 2) {
        const r = n - s.opt[o], j = i + s.opt[o + 1];
        const x = r > 0 ? Math.max(ende(j, d), vorWurf(j, d, c, r, rest)) : (() => { const t = c < 5 ? j + BONUS_SCHRITTE[c] : 2 * j; return Math.max(ende(t, d), neueKarte(t, d, rest)); })();
        if (x > best) best = x;
      }
      v += s.p * best;
    }
    merk.set(key, v);
    return v;
  };
  const neueKarte = (i, d, rest) => {
    if (i > d) return ende(i, d);                       // schon gewonnen: Niemand zieht dann noch
    const key = `k${i},${d},${rest}`;
    if (merk.has(key)) return merk.get(key);
    const da = kartenZahl(rest) ? rest : vollerStapel(), n = kartenZahl(da);
    let v = 0;
    da.forEach((anz, c) => {
      if (!anz) return;
      const danach = ohneKarte(da, c), q = TUTTO_CHANCE[6], str = STRASSE_CHANCE[6], aus = ende(0, d);
      let x;
      if (c < 6) x = vorWurf(i, d, c, 6, danach);
      else if (c === NR.stop) x = aus;
      else if (c === NR.feuerwerk) x = FEUERWERK.reduce((sum, p, f) => sum + p * ende(i + f, d), 0);
      else if (c === NR.plusminus) { const d2 = d >= 0 ? d - 20 : d; x = q * Math.max(ende(i + 20, d2), neueKarte(i + 20, d2, danach)) + (1 - q) * aus; } else if (c === NR.strasse) x = str * Math.max(ende(i + 40, d), neueKarte(i + 40, d, danach)) + (1 - str) * aus;
      else x = q * q + (1 - q * q) * aus;
      v += anz / n * x;
    });
    merk.set(key, v);
    return v;
  };
  return neueKarte(0, dAnfang, karten);
}
{
  const decks = {
    'nur noch Stop': stapel({ stop: 1 }),
    'nur noch ein Bonus 600': stapel({ 600: 1 }),
    'vier Karten': stapel({ 200: 1, x2: 1, stop: 1, plusminus: 1 }),
    'zehn Karten, viele Stop': stapel({ 300: 1, 400: 1, 600: 1, x2: 1, stop: 5, feuerwerk: 1 }),
    'zwölf Karten, kein Stop': stapel({ 200: 2, 300: 1, 500: 2, x2: 2, feuerwerk: 1, plusminus: 1, strasse: 2, kleeblatt: 1 }),
    'voller Stapel': vollerStapel(),
  };
  let groesste = 0;
  for (const [name, d] of Object.entries(decks)) {
    for (const rueckstand of [0, 7, 16, 26]) {
      const soll = baum(rueckstand, d), ist = spielRechnung(100, 100 + rueckstand, 1, true, d).NEU[0][0];
      groesste = Math.max(groesste, Math.abs(soll - ist));
      if (Math.abs(soll - ist) > 2e-3) check(`letzter Zug, ${name}, Rückstand ${50 * rueckstand}`, false, { soll, ist });
    }
  }
  check('letzter Zug: dieselbe Chance wie ohne jede Abkürzung', groesste < 2e-3, groesste);
  check('nur noch Stop: Der letzte Zug ist verloren', spielRechnung(100, 107, 1, true, stapel({ stop: 1 })).NEU[0][0] === 0);
}

// ---------- Voller Stapel gegen die Tabelle, zwei Wege für zwei Spieler ----------
{
  let voll = 0, zwei = 0;
  const z = fester(11);
  for (const [a, b, pos] of [[0, 0, 0], [0, 0, 1], [40, 60, 0], [60, 40, 1], [90, 100, 0], [110, 105, 1], [115, 119, 0]]) {
    voll = Math.max(voll, Math.abs(spielRechnung(a, b, pos, false, vollerStapel()).NEU[0][0] - gewinnchance(a, b, pos)));
  }
  check('mit vollem Stapel fast dieselbe Gewinnchance wie „jede Karte aus allen 56“', voll < 2e-3, voll);
  for (let i = 0; i < 12; i++) {
    let d = vollerStapel();
    for (let k = Math.floor(z() * 50); k > 0; k--) { let x = Math.floor(z() * kartenZahl(d)), c = 0; while (x >= d[c]) x -= d[c++]; d = ohneKarte(d, c); }
    const a = Math.floor(z() * 120), b = Math.floor(z() * 120), pos = i % 2, schluss = i % 4 === 3, karte = Math.floor(z() * 7) - 1;
    const x = spielRechnung(a, schluss ? b + 60 : b, pos, schluss, d, karte), y = mehrRechnung([a, schluss ? b + 60 : b], 0, pos === 0 && !schluss ? [1] : [], schluss, d, karte);
    for (const f of ['NEU', 'T', 'stopp']) x[f][0].forEach((v, j) => { if (j < y[f][0].length) zwei = Math.max(zwei, Math.abs(v - y[f][0][j])); });
    x.U.forEach((v, j) => { zwei = Math.max(zwei, x.I === y.I ? Math.abs(v - y.U[j]) : 0); });
  }
  check('zu zweit rechnet der Bot genau wie der Coach, auch mit Stapel', zwei < 1e-12, zwei);
}

// ---------- Was im Stapel liegt, wirkt in die richtige Richtung ----------
{
  const chance = (d, a = 60, b = 60, pos = 0) => spielRechnung(a, b, pos, false, d).NEU[0][0];
  const normal = chance(vollerStapel()), viele = chance(stapel({ 200: 2, 400: 2, x2: 1, stop: 9 })), keine = chance(stapel({ 200: 2, 400: 2, 600: 3, x2: 4, feuerwerk: 3 }));
  check('viele Stop im Rest: Wer dran ist, hat es schwerer; ohne Stop leichter', viele < normal - 0.005 && keine > normal + 0.005, { viele, normal, keine });
  const nur = spielRechnung(60, 60, 0, false, stapel({ stop: 1 }));
  check('die letzte Karte ist Stop: Nach einem Tutto zieht niemand mehr', nur.NEU[0][4] < nur.stopp[0][4] && Math.abs(nur.NEU[0][4] - nur.NEU[0][30]) < 1e-12);
  let raus = 0;
  const z = fester(3);
  for (let i = 0; i < 300; i++) {
    const d = STAPEL.map((k) => Math.floor(z() * (k.anzahl + 1))), n = nachZug(d, 2 + (i % 5));
    for (let j = 0; j < 40; j++) { const x = n.chance(Math.floor(z() * 120), Math.floor(z() * 120), j % 2), y = n.schluss(Math.floor(z() * 260)); if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1)) raus++; }
  }
  check('jede Chance liegt zwischen 0 und 1, bei jedem Stapel', raus === 0, raus);
  const ev = (d) => punkteRechnung(d).NEU[0][0];
  check('Punkteschnitt: voller Stapel wie bisher (365 Punkte), nur Stop gleich 0', Math.abs(ev(vollerStapel()) - 365.6) < 0.3 && ev(stapel({ stop: 3 })) < ev(vollerStapel()) - 300, ev(vollerStapel()));
}

// ---------- Gegen gespielte Partien ----------
{
  const zeilen = readFileSync(new URL('./stapel-gespielt.txt', import.meta.url), 'utf8').split('\n').filter((z) => z && !z.startsWith('#')).map((z) => z.trim().split(/\s+/).map(Number));
  const wert = (dp, art, r, j) => (art === 0 ? dp.stopp[0][Math.min(j, dp.I)] : (art === 1 ? dp.U[r * dp.L + j] : dp.NEU[0][j]));
  const alt = (dp, c, art, r, j) => (art === 0 ? dp.stopp[0][Math.min(j, dp.I)] : (art === 1 ? dp.U[(c * 4 * 7 + r) * dp.L + j] : dp.NEU[0][j]));
  let e2 = 0, a2 = 0, rauschen = 0, max = 0;
  for (const z of zeilen) {
    const [a, b, pos, schluss, c] = z, d = z.slice(6, 17), A = z.slice(17, 20), B = z.slice(20, 23), gespielt = z[23], fehler = z[24];
    const dp = spielRechnung(a, b, pos, !!schluss, d, c < 6 ? c : -1), ohne = spielRechnung(a, b, pos, !!schluss);
    const e = wert(dp, ...A) - wert(dp, ...B) - gespielt;
    e2 += e * e; rauschen += fehler * fehler; max = Math.max(max, Math.abs(e));
    a2 += (alt(ohne, c, ...A) - alt(ohne, c, ...B) - gespielt) ** 2;
  }
  const n = zeilen.length, rms = 100 * Math.sqrt(e2 / n), rmsAlt = 100 * Math.sqrt(a2 / n), zufall = 100 * Math.sqrt(rauschen / n);
  check(`${n} Lagen gegen gespielte Partien: Die Verluste stimmen auf ${rms.toFixed(2)} Prozentpunkte (Zufall der Partien ${zufall.toFixed(2)}, ohne Karten zählen ${rmsAlt.toFixed(2)})`, n >= 60 && rms < 0.13 && rms < rmsAlt / 4 && 100 * max < 0.5, { rms, rmsAlt, zufall, max: 100 * max });
}

// ---------- Was der Coach sagt ----------
{
  const lage = (d, mehr) => ({ karte: '300', punkte: 0, wurf: [1, 1, 5, 2, 2, 2], liegt: [], klee: 0, stapel: d, ...mehr });
  const urteil = (d, aktion, mehr) => {
    const L = lage(d, mehr);
    return bewerte(L, spielRechnung(0, 0, 0, false, d, NR[L.karte]), { a: 0, b: 0, pos: 0, schluss: false }, pruefeAuswahl(L.wurf, [0, 1, 2, 3, 4, 5]), aktion);
  };
  // Tutto mit 750 Punkten: mit vollem Stapel eine neue Karte (Grenze 950), mit lauter Stop im Rest aufhören.
  const stops = stapel({ 200: 2, 400: 2, x2: 1, stop: 8, strasse: 1 }), keine = stapel({ 200: 2, 400: 2, 600: 3, x2: 4, feuerwerk: 3 });
  check('Tutto mit 750: aus vollem Stapel noch eine Karte', urteil(vollerStapel(), 'karte').urteil === 'optimal' && urteil(vollerStapel(), 'stopp').urteil !== 'optimal');
  const zu = urteil(stops, 'karte');
  check('… liegen fast nur noch Stop darin, ist Aufhören richtig', urteil(stops, 'stopp').urteil === 'optimal' && zu.urteil === 'grob' && zu.nurStapel, zu.text);
  check('… und der Coach sagt, wie viele Stop noch kommen und dass es am Stapel liegt', /Von den 14 Karten im Stapel sind 8 Stop \(57\u00a0%\)/.test(zu.text.grund) && /Mit allen 56 Karten wäre deine Wahl richtig gewesen/.test(zu.text.grund), zu.text.grund);
  const mehr = urteil(keine, 'stopp', { wurf: [1, 1, 1, 2, 2, 2], punkte: 0 });
  check('1.500 Punkte und kein Stop mehr im Rest: Aufhören ist zu früh, mit vollem Stapel wäre es richtig', mehr.urteil !== 'optimal' && mehr.nurStapel && /keine mehr Stop/.test(mehr.text.grund), mehr.text);
  const klar = urteil(vollerStapel(), 'stopp', { wurf: [1, 5, 5, 2, 2, 2], punkte: 0 });
  check('liegt es nicht am Stapel, steht das auch nicht da', klar.urteil !== 'optimal' && !klar.nurStapel && !/Mit allen 56/.test(klar.text.grund), klar.text);
  gleich('letzte Karte im Stapel', stopSatz(stapel({ stop: 1 }), 'x'), 'Im Stapel liegt nur noch eine Karte: Stop.');
  gleich('ein Stop', stopSatz(stapel({ stop: 1, 200: 3 }), 'dazu y'), 'Von den 4 Karten im Stapel ist eine Stop (25\u00a0%), dazu y.');
  gleich('leer', stopSatz(stapel({}), 'dazu y'), 'Der Stapel ist leer und wird neu gemischt: Von allen 56 Karten sind 10 Stop (18\u00a0%), dazu y.');
  gleich('ohne Stapel', stopSatz(null, 'dazu y'), 'Von den 56 Karten sind 10 Stop (18\u00a0%), dazu y.');
}

// ---------- Der Bot zählt mit ----------
{
  const s = neuesSpiel(2, 0);
  s.stapel = stapel({ 200: 1, 300: 1, stop: 7 });
  zieheKarte(s, [], { karten: ['300'], wuerfe: [[1, 1, 5, 2, 2, 2]] });
  const schwer = neuerBot().wahl(s, 'schwer'), leicht = neuerBot().wahl(s, 'leicht');
  check('Schwer sieht, dass fast nur noch Stop kommt, und hört auf; Leicht zieht trotzdem', schwer.aktion === 'stopp' && leicht.aktion === 'karte', { schwer: schwer.aktion, leicht: leicht.aktion });
  s.stapel = null;
  check('ohne Stapel (nur zum Nachprüfen) rechnet er wie bisher', neuerBot().wahl(s, 'schwer').aktion === 'karte');
  const t = neuesSpiel(4, 0);
  t.stand = [2000, 5900, 3000, 100]; t.dran = 3; t.ziel = -1;
  const r = zieheKarte(t, [], { karten: ['x2'], wuerfe: [[1, 1, 5, 2, 2, 2]] });
  check('auch am Tisch mit vier Plätzen', r.ok && ['stopp', 'karte'].includes(neuerBot().wahl(t, 'schwer').aktion) && entscheide(t, neuerBot().wahl(t, 'schwer').positionen, 'stopp', []).ok);
}

fertig('Der echte Stapel');
