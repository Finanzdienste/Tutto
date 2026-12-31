/*
 * Die Statistik (js/statistik.js), ohne Browser: Zählt jede Partie genau einmal, mit dem richtigen Rang, und bleibt
 * richtig, wenn Partien nachkommen, die Liste lang wird oder der alte Stand von vor t10 dazukommt?
 *
 * Tobi, 31.12.2026: „dass Siege usw getrackt werden und so“.
 */
import { check, gleich, fertig, fester } from './pruefen.mjs';
import { raenge, neuesSpiel, setzeZufall } from '../js/spiel.js';
import { neuerTisch, trainingsTisch, tu } from '../js/tisch.js';
import { neuerBot } from '../js/bot.js';

// Der Speicher des Handys.
const lager = new Map();
globalThis.localStorage = { getItem: (k) => (lager.has(k) ? lager.get(k) : null), setItem: (k, v) => { lager.set(k, String(v)); }, removeItem: (k) => { lager.delete(k); } };
const { statistik, dazu, leer, MERKE, LETZTE } = await import('../js/statistik.js');
const gemerkt = () => JSON.parse(lager.get('tutto.statistik') || '{}');

const ICH = 'pich000000000001', KIM = 'pkim000000000002', JO = 'pjo0000000000003', CODE = 'abcd-efgh-jkmn';
const mensch = (id, name, mehr) => ({ id, name, art: 'mensch', ...mehr });
const bot = (nr, stufe = 'mittel') => ({ id: `b${nr}`, name: 'Blechi', art: 'bot', stufe });
const eigenes = (platz, art, mehr) => ({ art, platz, ...mehr });
/** Ein Tisch, an dem Partie nr gerade zu Ende ist. */
const zuEnde = (nr, plaetze, punkte, sieger, mehr) => ({ f: 1, phase: 'ende', partie: nr, plaetze, spiel: { n: plaetze.length, stand: punkte, runde: 6, ende: { sieger, art: 'punkte' } }, ...mehr });
const spieleMit = (st, code = CODE, bilder = [eigenes(st.plaetze.findIndex((p) => p.id === ICH), 'wurf')]) => statistik.zug(st, code, ICH, bilder);

// ---------- Der Rang am Ende ----------
gleich('Rang nach Punkten', raenge([6100, 4000, 5000], [0]), [1, 3, 2]);
gleich('gleich viele teilen sich einen Rang', raenge([6100, 4000, 4000, 1000], [0]), [1, 2, 2, 4]);
gleich('unentschieden: beide sind Erste, danach kommt der Dritte', raenge([6100, 6100, 4000], [0, 1]), [1, 1, 3]);
gleich('mit dem Kleeblatt gewinnt auch, wer weniger Punkte hat', raenge([5900, 200, 3000], [1]), [2, 1, 3]);

// ---------- Der alte Stand von vor t10 ----------
lager.set('tutto.coach', JSON.stringify({ verlauf: [], bilanz: { spiele: 9, siege: 4, entscheidungen: 70, optimal: 60 } }));
statistik.start();
let s = statistik.summen();
gleich('beim ersten Start kommt die Bilanz gegen Bots von vor t10 mit', [s.b.p, s.b.s, s.t.p], [9, 4, 0]);
lager.set('tutto.coach', JSON.stringify({ bilanz: { spiele: 99, siege: 99 } }));
statistik.start();
gleich('… nur beim ersten Mal', statistik.summen().b.p, 9);
gleich('die Stufen bleiben leer: Die stand damals nicht dabei', statistik.summen().stufen, { leicht: [0, 0], mittel: [0, 0], schwer: [0, 0] });
lager.clear();
lager.set('tutto.coach', 'kaputt{');
statistik.start();
gleich('ein kaputter alter Stand macht nichts', statistik.summen().b.p, 0);
lager.clear();
statistik.start();

// ---------- Am Tisch mit anderen ----------
const drei = [mensch(KIM, 'Kim', { freund: 'a'.repeat(24) }), mensch(ICH, 'Ich'), mensch(JO, 'Jo')];
let st = zuEnde(1, drei, [4000, 6200, 5000], [1]);
check('wer in einer Partie nie selbst gewürfelt hat, für den zählt sie nicht', statistik.zaehle(st, CODE, ICH) === false && statistik.summen().t.p === 0);
statistik.zug({ ...st, phase: 'spiel' }, CODE, ICH, [eigenes(1, 'karte'), eigenes(1, 'tutto'), eigenes(1, 'aus', { gebucht: 1350 }), eigenes(2, 'aus', { gebucht: 5000 }), eigenes(2, 'tutto')]);
statistik.zug({ ...st, phase: 'spiel' }, CODE, ICH, [eigenes(1, 'aus', { gebucht: 0 })]);
check('zu Ende: Sie zählt', statistik.zaehle(st, CODE, ICH) === true);
s = statistik.summen();
gleich('gewonnen: Partie, Sieg, Punkte, bester eigener Zug, eigene Tuttos (nicht die der anderen)', [s.t.p, s.t.s, s.t.stand, s.t.zug, s.t.tutto, s.b.p], [1, 1, 6200, 1350, 1, 0]);
check('dieselbe Partie zählt kein zweites Mal – auch nicht nach dem Neuladen', statistik.zaehle(st, CODE, ICH) === false && statistik.zaehle(JSON.parse(JSON.stringify(st)), CODE, ICH) === false && statistik.summen().t.p === 1);
statistik.zug(st, CODE, ICH, [eigenes(1, 'aus', { gebucht: 2000 }), eigenes(1, 'tutto')]);
s = statistik.summen();
gleich('die letzten Bilder kommen erst nach dem Zählen: Bester Zug und Tuttos stimmen trotzdem', [s.t.p, s.t.zug, s.t.tutto], [1, 2000, 2]);
gleich('gegen wen: Kim und Jo, beide hinter mir', s.gegen, { [KIM]: { p: 1, vorn: 1, hinten: 0, zeit: s.gegen[KIM].zeit }, [JO]: { p: 1, vorn: 1, hinten: 0, zeit: s.gegen[JO].zeit } });
gleich('die Namen, und Kims Kennung für die Freundesliste', statistik.leute(), { [KIM]: { n: 'Kim', f: 'a'.repeat(24) }, [JO]: { n: 'Jo', f: '' } });
check('gemerkt sind weder der ganze Code des Tischs noch die Punkte der anderen', !lager.get('tutto.statistik').includes(CODE) && !lager.get('tutto.statistik').includes('4000'));

st = zuEnde(2, [mensch(KIM, 'Kimi', { freund: 'a'.repeat(24) }), mensch(ICH, 'Ich'), mensch(JO, 'Jo')], [6300, 5000, 5000], [0]);
spieleMit(st);
statistik.zaehle(st, CODE, ICH);
s = statistik.summen();
gleich('verloren: Rang 2, die Serie ist gerissen, die längste bleibt', [s.t.p, s.t.s, s.t.zuletzt, s.t.serie, s.t.laengste], [2, 1, [1, 2], 0, 1]);
gleich('gleichauf mit Jo: weder vorn noch hinten', [s.gegen[JO].p, s.gegen[JO].vorn, s.gegen[JO].hinten], [2, 1, 0]);
gleich('gegen Kim steht es 1 : 1, und der neue Name gilt', [s.gegen[KIM].vorn, s.gegen[KIM].hinten, statistik.leute()[KIM].n], [1, 1, 'Kimi']);
st = zuEnde(3, drei, [5900, 100, 3000], [1]);
spieleMit(st);
statistik.zaehle(st, CODE, ICH);
gleich('mit dem Kleeblatt gewonnen ist gewonnen, auch mit 100 Punkten', statistik.partien('t', 1).map((e) => [e.r, e.p, e.m]), [[1, 100, [[KIM, 2], [JO, 3]]]]);
st = zuEnde(1, [mensch(ICH, 'Ich'), bot(1), bot(2)], [6000, 6500, 100], [1]);
spieleMit(st, 'zzzz-yyyy-xxxx');
statistik.zaehle(st, 'zzzz-yyyy-xxxx', ICH);
s = statistik.summen();
gleich('ein Online-Tisch, an dem außer mir nur Bots sitzen, zählt als „gegen Bots“ – mit ihrer Stufe', [s.t.p, s.b.p, s.stufen.mittel], [3, 1, [1, 0]]);
st = zuEnde(1, [mensch(KIM, 'Kim'), mensch(JO, 'Jo')], [6000, 100], [0]);
check('nur zugeschaut: nichts zählt', statistik.zug(st, 'wwww-yyyy-xxxx', ICH, [eigenes(0, 'wurf')]) === undefined && statistik.zaehle(st, 'wwww-yyyy-xxxx', ICH) === false);

// ---------- Das Ende verpasst: Der Tisch hat die letzten Ergebnisse aufgehoben ----------
{
  lager.clear();
  statistik.start();
  setzeZufall(fester(7));
  const ktx = (ich) => ({ ich, bot: neuerBot() });
  let tisch = neuerTisch({ id: KIM, name: 'Kim' });
  tisch = tu(tisch, { art: 'beitreten', name: 'Ich' }, ktx(ICH)).stand;
  tisch = tu(tisch, { art: 'start' }, ktx(KIM)).stand;
  gleich('ein frischer Tisch hat noch keine Ergebnisse', tisch.fertig, undefined);
  // In der ersten Partie habe ich gewürfelt, dann war mein Handy weg.
  spieleMit(tisch);
  const beenden = (t, punkte, sieger) => ({ ...t, phase: 'ende', spiel: { ...t.spiel, stand: punkte, zug: null, ende: { sieger, art: 'punkte' } } });
  tisch = tu(beenden(tisch, [5000, 6400], [1]), { art: 'nochmal' }, ktx(KIM)).stand;
  check('„Nochmal spielen“ hebt das Ergebnis am Tisch auf', tisch.fertig.length === 1 && tisch.fertig[0].nr === 1 && tisch.partie === 2 && tisch.phase === 'spiel', tisch.fertig);
  gleich('… nur Kennungen, Punkte und Sieger, keine Namen', Object.keys(tisch.fertig[0]).sort(), ['nr', 'punkte', 'sieger', 'wer', 'z']);
  check('ich komme erst zur zweiten Partie zurück: Die erste zählt nach', statistik.zaehle(tisch, CODE, ICH) === true && statistik.summen().t.s === 1);
  check('… einmal', statistik.zaehle(tisch, CODE, ICH) === false);
  tisch = tu(beenden(tisch, [6100, 300], [0]), { art: 'lobby' }, ktx(KIM)).stand;
  check('zurück in die Lobby hebt es auch auf. An der zweiten habe ich nicht gewürfelt: Sie zählt nicht', tisch.fertig.length === 2 && tisch.phase === 'lobby' && statistik.zaehle(tisch, CODE, ICH) === false && statistik.summen().t.p === 1);
  for (let i = 0; i < 6; i++) {
    tisch = tu(tisch, { art: 'start' }, ktx(KIM)).stand;
    tisch = tu(beenden(tisch, [6100, 300], [0]), { art: 'lobby' }, ktx(KIM)).stand;
  }
  gleich('es bleiben die letzten fünf', tisch.fertig.map((f) => f.nr), [4, 5, 6, 7, 8]);
  tisch = tu(tu(tisch, { art: 'start' }, ktx(KIM)).stand, { art: 'lobby' }, ktx(KIM)).stand;
  gleich('eine abgebrochene Partie hat kein Ergebnis', tisch.fertig.at(-1).nr, 8);
  // Am vollen Tisch mit langen Kennungen bleibt der Stand weit unter der Grenze des Servers (12.000 Zeichen).
  let voll = neuerTisch({ id: 'p'.repeat(40), name: 'W'.repeat(14) });
  for (let i = 0; i < 5; i++) voll = tu(voll, { art: 'beitreten', name: `${i}${'W'.repeat(13)}` }, ktx(`${i}`.repeat(40))).stand;
  for (const p of voll.plaetze) p.freund = 'f'.repeat(24);
  for (let i = 0; i < 7; i++) {
    voll = tu(voll, { art: 'start' }, ktx('p'.repeat(40))).stand;
    voll = tu(beenden(voll, [10000, 10000, 10000, 10000, 10000, 10000], [0, 1, 2, 3, 4, 5]), { art: 'lobby' }, ktx('p'.repeat(40))).stand;
  }
  voll = tu(voll, { art: 'start' }, ktx('p'.repeat(40))).stand;
  check('auch der vollste Tisch bleibt klein', JSON.stringify(voll).length < 6000, JSON.stringify(voll).length);
  // Was vom Tisch kommt, ist fremde Eingabe.
  for (const kaputt of [{ fertig: 'x' }, { fertig: [null, 7, {}, { nr: 1 }, { nr: 9, wer: [ICH], punkte: [], sieger: [] }, { nr: 10, wer: [ICH, KIM], punkte: ['x', {}], sieger: 'nein' }] }]) {
    let fehler = '';
    try { statistik.zaehle({ ...tisch, ...kaputt }, CODE, ICH); } catch (e) { fehler = e.message; }
    check(`kaputte Ergebnisse vom Tisch stören nicht (${JSON.stringify(kaputt).slice(0, 30)})`, fehler === '' && statistik.summen().t.p === 1, fehler);
  }
  setzeZufall(null);
}

// ---------- Allein gegen Bots ----------
{
  lager.clear();
  statistik.start();
  const spiel = (nr, stufe, bots) => { const t = trainingsTisch({ id: ICH }, 0, stufe, bots).stand; t.nr = nr; return t; };
  const ende = (t, punkte, sieger) => ({ ...t, phase: 'ende', spiel: { ...t.spiel, stand: punkte, zug: null, ende: { sieger, art: 'punkte' } } });
  const eins = spiel('spiel001', 'leicht', 1);
  statistik.zug(eins, '', ICH, [eigenes(0, 'aus', { gebucht: 700 })]);
  check('gegen einen Bot auf Leicht: gewonnen', statistik.zaehle(ende(eins, [6000, 2000], [0]), '', ICH) === true && statistik.zaehle(ende(eins, [6000, 2000], [0]), '', ICH) === false);
  const zwei = spiel('spiel002', 'schwer', 3);
  spieleMit(zwei, '');
  statistik.zaehle(ende(zwei, [3000, 6200, 5000, 100], [1]), '', ICH);
  s = statistik.summen();
  gleich('je Stufe gezählt, gegen drei Bots Rang 3', [s.b.p, s.b.s, s.stufen, s.b.zuletzt, s.t.p], [2, 1, { leicht: [1, 1], mittel: [0, 0], schwer: [1, 0] }, [1, 3], 0]);
  const alt = { ...ende(spiel('x', 'mittel', 1), [6000, 0], [0]), nr: 'alt' };
  spieleMit(alt, '');
  check('ein Spiel, das schon vor t10 zu Ende war, zählt nicht noch einmal (es steckt in der alten Bilanz)', statistik.zaehle(alt, '', ICH) === false);
  const ohne = ende(spiel('x', 'mittel', 1), [6000, 0], [0]);
  delete ohne.nr;
  check('ohne Nummer wird nichts gezählt', statistik.zaehle(ohne, '', ICH) === false);
  check('gegen Bots gibt es keine Mitspieler', Object.keys(statistik.leute()).length === 0 && Object.keys(statistik.summen().gegen).length === 0);
  // Mehr angefangene Partien, als es sich merkt: Die ältesten fallen heraus.
  for (let i = 0; i < 9; i++) spieleMit(spiel(`lauf000${i}`, 'mittel', 1), '');
  check('von angefangenen Partien bleiben höchstens vier gemerkt', Object.keys(gemerkt().lauf).length === 4);
}

// ---------- Was Freunde sehen, und die Serien ----------
{
  lager.clear();
  statistik.start();
  [1, 1, 1, 2, 1, 1, 3, 2, 1, 1, 1, 1].forEach((r, i) => {
    const t = zuEnde(i + 1, drei, r === 1 ? [100, 6000 + i, 50] : (r === 2 ? [6000, 5000, 50] : [6000, 40, 50]), r === 1 ? [1] : [0]);
    spieleMit(t);
    statistik.zaehle(t, CODE, ICH);
  });
  const w = statistik.fuerFreunde();
  gleich('Freunde sehen Zahlen', { ...w }, { p: 12, s: 9, stand: 6011, zug: 0, tutto: 0, serie: 4, laengste: 4, zuletzt: [1, 2, 1, 1, 3, 2, 1, 1, 1, 1], bp: 0, bs: 0 });
  check('… und keine Namen und keine Kennungen', !/[a-z]{3,}0{3}/.test(JSON.stringify(w)) && !JSON.stringify(w).includes('Kim'));
  check('die Ränge sind die letzten zehn', w.zuletzt.length === LETZTE);
  gleich('die letzten Partien, die neueste zuerst', statistik.partien('t', 3).map((e) => [e.r, e.p]), [[1, 6011], [1, 6010], [1, 6009]]);
}

// ---------- Eine lange Liste: Die Summen stimmen auch nach dem Zusammenlegen ----------
{
  lager.clear();
  statistik.start();
  const zufall = fester(3), soll = leer();
  for (let i = 0; i < MERKE + 60; i++) {
    const tisch = zufall() < 0.6, r = 1 + Math.floor(zufall() * 3);
    const punkte = [6000, 4000, 5000], sieger = [0];
    const platz = r === 1 ? 0 : (r === 2 ? 2 : 1);
    const plaetze = [KIM, JO, 'plea000000000004'].map((id, k) => (tisch ? mensch(id, `N${k}`) : bot(k + 1, 'schwer')));
    plaetze[platz] = mensch(ICH, 'Ich');
    const t = zuEnde(i + 1, plaetze, punkte, sieger);
    statistik.zug(t, CODE, ICH, [eigenes(platz, 'aus', { gebucht: i }), eigenes(platz, 'tutto')]);
    statistik.zaehle(t, CODE, ICH);
    const e = statistik.partien(tisch ? 't' : 'b', 1)[0];
    dazu(soll, JSON.parse(JSON.stringify(e)));
  }
  s = statistik.summen();
  gleich('nach dem Zusammenlegen dieselben Summen wie Partie für Partie', s, soll);
  check('auf dem Handy liegen weiter höchstens MERKE + 50 Partien einzeln', gemerkt().partien.length <= MERKE + 50 && gemerkt().partien.length >= MERKE, gemerkt().partien.length);
  check('das bleibt klein genug für den Speicher, den sich alle Apps teilen', lager.get('tutto.statistik').length < 100000, lager.get('tutto.statistik').length);
  statistik.zuruecksetzen();
  s = statistik.summen();
  gleich('zurückgesetzt: alles auf null, die Namen der Mitspieler bleiben', [s.t.p, s.b.p, Object.keys(s.gegen).length, Object.keys(statistik.leute()).length], [0, 0, 0, 3]);
  statistik.start();
  gleich('… auch nach dem nächsten Start', statistik.summen().b.p, 0);
}

// ---------- Ein kaputter oder fehlender Speicher ----------
{
  lager.set('tutto.statistik', '{"partien":[null,{"k":1},{"k":"t|x|1","a":"t","r":9}],"basis":5,"leute":[],"lauf":"x"}');
  let fehler = '';
  try { statistik.start(); s = statistik.summen(); spieleMit(zuEnde(1, drei, [1, 6000, 2], [1])); statistik.zaehle(zuEnde(1, drei, [1, 6000, 2], [1]), CODE, ICH); } catch (e) { fehler = e.message; }
  gleich('kaputte Einträge werden übergangen, danach zählt es normal weiter', [fehler, s.t.p, statistik.summen().t.p], ['', 0, 1]);
  const echt = globalThis.localStorage;
  globalThis.localStorage = { getItem() { throw new Error('zu'); }, setItem() { throw new Error('voll'); }, removeItem() {} };
  try { statistik.start(); spieleMit(zuEnde(5, drei, [1, 6000, 2], [1])); statistik.zaehle(zuEnde(5, drei, [1, 6000, 2], [1]), CODE, ICH); s = statistik.summen(); } catch (e) { fehler = e.message; }
  gleich('ohne Speicher zählt es nicht, wirft aber auch nichts', [fehler, s.t.p], ['', 0]);
  globalThis.localStorage = echt;
}

check('neuesSpiel kennt keine Nummer – die vergibt die Sitzung', !('nr' in neuesSpiel(2, 0, false)));
fertig('Statistik');
