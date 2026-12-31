/*
 * Die Freundesliste auf dem Server (supabase/tutto.sql, „Freunde“): Tut sie, was die App von ihr erwartet, und sieht
 * wirklich niemand mehr, als er soll? Gegen ein echtes Postgres (tests/datenbank.mjs), als Rolle anon wie die App.
 * Die Rechte an Tabellen und Helfern prüft tests/test-sql.mjs für alle Funktionen zusammen.
 */
import { createHash } from 'node:crypto';
import { check, gleich, fertig } from './pruefen.mjs';
import { neueDatenbank } from './datenbank.mjs';

const D = await neueDatenbank();
const gut = async (name, params) => { const r = await D.ruf(name, params); if (r.status !== 200) throw new Error(`${name}: ${r.body.message}`); return r.body; };
const fehler = async (name, params) => { const r = await D.ruf(name, params); return r.status === 200 ? 'kein Fehler' : r.body.message; };
const zeilen = async (text, werte) => (await D.sql(text, werte)).rows;
const zahl = async (tab, wo = '') => (await zeilen(`select count(*)::int as n from ${tab} ${wo}`))[0].n;
const hash = (t) => createHash('sha256').update(t).digest('hex');

/** Ein Handy: sein Schlüssel und was es sich daraus rechnet – so wie js/freunde.js. */
function handy(name) {
  const s = name.toLowerCase().padEnd(32, '0');
  const h = { s, name, nr: hash(`tutto-freund:${s}`).slice(0, 24), link: hash(`tutto-einladen:${s}`).slice(0, 20) };
  h.sieh = () => gut('tutto_freunde', { p_schluessel: s });
  h.melde = (werte = { p: 1, s: 1 }, wo = '') => gut('tutto_freunde', { p_schluessel: s, p_wer: name, p_werte: werte, p_wo: wo });
  h.tu = (was, wen, code) => gut('tutto_freund_tun', { p_schluessel: s, p_was: was, p_an: wen.nr, ...(code ? { p_code: code } : {}) });
  h.nicht = (was, wen, code) => fehler('tutto_freund_tun', { p_schluessel: s, p_was: was, p_an: wen.nr, ...(code ? { p_code: code } : {}) });
  h.oeffne = (wessen, ja) => gut('tutto_freund_link', { p_schluessel: s, p_link: wessen.link, ...(ja === undefined ? {} : { p_ja: ja }) });
  return h;
}
const namen = (liste) => liste.map((f) => f.wer);
const befreundet = async (x, y) => (await x.sieh()).freunde.some((f) => f.nr === y.nr) && (await y.sieh()).freunde.some((f) => f.nr === x.nr);
const leere = () => D.sql('truncate tutto_profil, tutto_freund, tutto_einladung');

const kim = handy('Kim'), jo = handy('Jo'), lea = handy('Lea'), tobi = handy('Tobi');

// ---------- Nur nachsehen hinterlässt nichts ----------
let r = await kim.sieh();
gleich('nachsehen ohne alles: leer, und die Kennung ist dieselbe wie auf dem Handy', r, { nr: kim.nr, profil: false, freunde: [], anfragen: [], gefragt: [], einladungen: [] });
gleich('… und in der Datenbank steht davon nichts', [await zahl('tutto_profil'), await zahl('tutto_freund')], [0, 0]);

// ---------- Fragen und Ja ----------
gleich('ohne Profil kann man niemanden fragen (der andere wüsste nicht, wer fragt)', await kim.nicht('fragen', jo), 'kein Profil');
await kim.melde({ p: 9, s: 4, stand: 7200, zug: 3100, tutto: 12, serie: 1, laengste: 3, bp: 20, bs: 8, zuletzt: [1, 2, 1] });
r = await kim.tu('fragen', jo);
gleich('gefragt: Bei Kim steht nur die Kennung, noch kein Name und keine Zahlen von Jo', [r.gefragt, r.freunde, r.anfragen], [[jo.nr], [], []]);
r = await jo.sieh();
gleich('Jo – noch ohne Profil – sieht die Frage: Name und Kennung, keine Siege', [r.profil, r.anfragen, r.freunde], [false, [{ nr: kim.nr, wer: 'Kim' }], []]);
gleich('Lea sieht davon nichts', [(await lea.sieh()).anfragen, (await lea.sieh()).freunde], [[], []]);
gleich('Ja sagen geht erst mit Namen', await jo.nicht('ja', kim), 'kein Profil');
await jo.melde({ p: 2, s: 0, zuletzt: [2, 3] }, 'tisch');
r = await jo.tu('ja', kim);
gleich('Jo sagt Ja und sieht Kim mit Zahlen', r.freunde, [{ nr: kim.nr, wer: 'Kim', da: true, wo: '', werte: { p: 9, s: 4, stand: 7200, zug: 3100, tutto: 12, serie: 1, laengste: 3, bp: 20, bs: 8, zuletzt: [1, 2, 1] } }]);
r = await kim.sieh();
gleich('… und Kim sieht Jo, der gerade spielt', [namen(r.freunde), r.freunde[0].wo, r.freunde[0].werte, r.gefragt, r.anfragen], [['Jo'], 'tisch', { p: 2, s: 0, zuletzt: [2, 3] }, [], []]);
await jo.tu('ja', kim); await kim.tu('fragen', jo); await jo.tu('nein', kim);
check('kommt etwas doppelt oder zu spät an, ändert sich nichts', await befreundet(kim, jo) && await zahl('tutto_freund') === 1);
gleich('sich selbst fragen geht nicht', await kim.nicht('fragen', kim), 'ungültige Kennung');
gleich('Ja ohne Frage geht nicht', await kim.nicht('ja', lea), 'keine Frage');
await lea.melde();
await kim.tu('fragen', lea); r = await lea.tu('fragen', kim);
check('fragen sich zwei gegenseitig, sind sie befreundet', namen(r.freunde).includes('Kim') && await befreundet(kim, lea));
gleich('die Liste kommt nach Namen sortiert', namen((await kim.sieh()).freunde), ['Jo', 'Lea']);

// ---------- Ein Nein bleibt unter sich ----------
await leere(); for (const h of [kim, jo, lea, tobi]) await h.melde();
await kim.tu('fragen', jo); await jo.tu('nein', kim);
r = await kim.sieh();
gleich('Kim erfährt das Nein nicht: Es steht weiter „gefragt“ da', [r.gefragt, r.freunde], [[jo.nr], []]);
await kim.tu('fragen', jo); await kim.tu('fragen', jo);
gleich('… und noch einmal fragen kommt bei Jo nicht an', (await jo.sieh()).anfragen, []);
await kim.tu('weg', jo); await kim.tu('fragen', jo);
gleich('… auch nicht über „zurückziehen und neu fragen“', [(await jo.sieh()).anfragen, (await kim.sieh()).gefragt], [[], [jo.nr]]);
await D.sql("update tutto_freund set zeit = now() - interval '61 days'"); await kim.tu('fragen', jo);
gleich('… und nicht nach zwei Monaten', [(await jo.sieh()).anfragen, (await kim.sieh()).gefragt], [[], [jo.nr]]);
await jo.tu('fragen', kim);
check('fragt Jo später selbst, sind sich beide einig: gleich befreundet', await befreundet(kim, jo));

// ---------- Aus der Liste nehmen ----------
await jo.tu('weg', kim);
gleich('entfernt: Beide sehen sich nicht mehr', [(await jo.sieh()).freunde, (await kim.sieh()).freunde, (await kim.sieh()).gefragt], [[], [], []]);
await kim.tu('fragen', jo);
gleich('wer entfernt wurde, kommt mit einer neuen Frage nicht durch', [(await jo.sieh()).anfragen, (await kim.sieh()).gefragt], [[], [jo.nr]]);
gleich('… und über Jos Link auch nicht', [await kim.oeffne(jo), await kim.oeffne(jo, true)], [{ gibt: false }, { gibt: false }]);
r = await jo.oeffne(kim, true);
check('wer entfernt hat, kann über den Link des anderen wieder Ja sagen', r.gibt && await befreundet(kim, jo));
await jo.tu('weg', kim); await D.sql("update tutto_freund set von = null"); await jo.tu('fragen', kim);
gleich('… oder fragen: Dann entscheidet der andere neu', [(await kim.sieh()).anfragen, await befreundet(kim, jo)], [[{ nr: jo.nr, wer: 'Jo' }], false]);
await jo.tu('weg', kim);
gleich('eine eigene Frage lässt sich zurückziehen, dann ist sie ganz weg', [(await kim.sieh()).anfragen, await zahl('tutto_freund')], [[], 0]);
await kim.tu('fragen', jo); await jo.tu('weg', kim);
gleich('Ja und gleich wieder „entfernen“, beides ohne Netz: Es bleibt beim Nein', [(await jo.sieh()).anfragen, (await kim.sieh()).gefragt, await befreundet(kim, jo)], [[], [jo.nr], false]);

// ---------- Der Freundeslink ----------
await leere();
gleich('ein Link, den der Server noch nicht kennt', await kim.oeffne(tobi), { gibt: false });
gleich('ein Link in falscher Form', await fehler('tutto_freund_link', { p_schluessel: kim.s, p_link: 'x' }), 'ungültiger Link');
await tobi.melde({ p: 3, s: 2 });
gleich('geöffnet: nur, wessen Link es ist', await kim.oeffne(tobi), { gibt: true, nr: tobi.nr, wer: 'Tobi', schon: false });
gleich('… und nichts davon wird gemerkt', [await zahl('tutto_freund'), await zahl('tutto_profil')], [0, 1]);
gleich('Ja ohne Profil geht nicht', await fehler('tutto_freund_link', { p_schluessel: kim.s, p_link: tobi.link, p_ja: true }), 'kein Profil');
await kim.melde();
r = await kim.oeffne(tobi, true);
gleich('Ja: sofort befreundet, ohne dass Tobi noch einmal zustimmt', [r.gibt, r.schon, namen(r.blick.freunde), await befreundet(kim, tobi)], [true, false, ['Tobi'], true]);
r = await kim.oeffne(tobi, true);
check('noch einmal antippen ändert nichts', r.gibt && r.schon === true && await zahl('tutto_freund') === 1, r);
gleich('der eigene Link', await tobi.oeffne(tobi), { gibt: true, ich: true });
await jo.melde(); await tobi.tu('fragen', jo); await jo.tu('nein', tobi);
r = await jo.oeffne(tobi, true);
check('erst Nein gesagt, dann doch über den Link: befreundet', namen(r.blick.freunde).includes('Tobi') && await befreundet(jo, tobi));
check('vom Zeichen im Link steht in der Tabelle nur der Hash, vom Schlüssel gar nichts',
  (await zeilen('select row_to_json(p)::text as t from tutto_profil p')).every(({ t }) => [kim, jo, tobi].every((h) => !t.includes(h.link) && !t.includes(h.s))));

// ---------- An den Tisch einladen ----------
const CODE = 'abcd-efgh-jkmn', stand = (phase, n) => ({ f: 1, phase, plaetze: Array.from({ length: n }, (x, i) => ({ id: `p${i}` })), spiel: null });
await gut('tutto_neu', { p_code: CODE, p_wer: 'ptobi000000000001', p_stand: stand('lobby', 1) });
r = await tobi.tu('einladen', kim, CODE);
gleich('eingeladen: Bei Tobi ändert sich nichts Sichtbares', r.einladungen, []);
gleich('Kim sieht, wer sie einlädt, wohin, und wie voll der Tisch ist', (await kim.sieh()).einladungen, [{ nr: tobi.nr, wer: 'Tobi', code: CODE, phase: 'lobby', sitzen: 1 }]);
gleich('Jo sieht davon nichts', (await jo.sieh()).einladungen, []);
await gut('tutto_schreiben', { p_code: CODE, p_wer: 'ptobi000000000001', p_version: 1, p_stand: stand('spiel', 4) });
gleich('läuft die Partie, steht das dabei', (await kim.sieh()).einladungen.map((e) => [e.phase, e.sitzen]), [['spiel', 4]]);
gleich('einladen darf nur, wer befreundet ist', await kim.nicht('einladen', jo, CODE), 'nicht befreundet');
gleich('… an einen Tisch, den es gibt', await tobi.nicht('einladen', kim, 'zzzz-zzzz-zzzz'), 'kein Tisch');
gleich('… und mit einem Code', [await tobi.nicht('einladen', kim), await tobi.nicht('einladen', kim, 'x')], ['ungültiger Code', 'ungültiger Code']);
await D.sql("update tutto_da set zuletzt = now() - interval '11 minutes'");
gleich('sitzt dort seit zehn Minuten niemand mehr, ist die Einladung nicht mehr zu sehen', (await kim.sieh()).einladungen, []);
await gut('tutto_lesen', { p_code: CODE, p_wer: 'ptobi000000000001' });
gleich('… und wieder da, sobald dort jemand ist', (await kim.sieh()).einladungen.length, 1);
await D.sql("update tutto_einladung set zeit = now() - interval '181 minutes'");
gleich('nach drei Stunden gilt sie nicht mehr', (await kim.sieh()).einladungen, []);
await gut('tutto_neu', { p_code: 'neu1-neu1-neu1', p_wer: 'ptobi000000000001', p_stand: stand('lobby', 2) });
await tobi.tu('einladen', kim, CODE); await tobi.tu('einladen', kim, 'NEU1-neu1-neu1');
gleich('eine neue Einladung ersetzt die alte', (await kim.sieh()).einladungen.map((e) => e.code), ['neu1-neu1-neu1']);
await kim.tu('einladung_weg', tobi); r = await kim.tu('einladung_weg', tobi);
gleich('angenommen oder abgelehnt: weg, auch doppelt', [r.einladungen, await zahl('tutto_einladung')], [[], 0]);
await tobi.tu('einladen', kim, CODE); await kim.tu('weg', tobi);
gleich('nicht mehr befreundet: Auch die Einladung ist weg', await zahl('tutto_einladung'), 0);

// ---------- Was ein Handy schickt, ist fremde Eingabe ----------
await leere();
await kim.melde({ p: 5.9, s: -3, stand: 99999999, zug: '800', tutto: null, serie: true, fremd: 'x', bs: { a: 1 }, zuletzt: [0, 1, 7, 2, '3', null, 6, 1.5, 1, 1, 1, 1, 1, 1, 1, 2] });
gleich('nur bekannte Felder, nur ganze Zahlen in Grenzen, die letzten zehn Ränge', (await zeilen('select werte from tutto_profil'))[0].werte, { p: 5, s: 0, stand: 1000000, zuletzt: [2, 6, 1, 1, 1, 1, 1, 1, 1, 2] });
gleich('zu viel auf einmal', await fehler('tutto_freunde', { p_schluessel: kim.s, p_wer: 'Kim', p_werte: { x: 'a'.repeat(1000) } }), 'Werte zu groß');
gleich('kein Objekt', await fehler('tutto_freunde', { p_schluessel: kim.s, p_wer: 'Kim', p_werte: [1] }), 'Werte zu groß');
await gut('tutto_freunde', { p_schluessel: kim.s, p_wer: '  Kim\n\tvon  nebenan und noch viel länger ' });
r = (await zeilen('select wer, werte from tutto_profil'))[0];
gleich('der Name: eine Zeile, höchstens 14 Zeichen; ohne Zahlen bleiben die alten', [r.wer, r.werte.stand], ['Kim von nebena', 1000000]);
gleich('ein leerer Name legt kein Profil an', [await fehler('tutto_freunde', { p_schluessel: jo.s, p_wer: ' \n ' }), await zahl('tutto_profil')], ['Name fehlt', 1]);
for (const [was, params] of [['tutto_freunde', {}], ['tutto_freund_tun', { p_was: 'fragen', p_an: jo.nr }], ['tutto_freund_link', { p_link: jo.link }], ['tutto_freunde_weg', {}]]) {
  gleich(`${was} ohne richtigen Schlüssel`, [await fehler(was, { p_schluessel: 'kurz', ...params }), await fehler(was, { p_schluessel: null, ...params }), await fehler(was, { p_schluessel: `${'a'.repeat(31)}'`, ...params })], ['ungültiger Schlüssel', 'ungültiger Schlüssel', 'ungültiger Schlüssel']);
}
gleich('eine Kennung in falscher Form', [await kim.nicht('fragen', { nr: 'x' }), await kim.nicht('fragen', { nr: null })], ['ungültige Kennung', 'ungültige Kennung']);
gleich('etwas, das es nicht gibt', await kim.nicht('zaubern', jo), 'unbekannt');
await jo.melde({ p: 1, s: 1 }, 'irgendwo'); await kim.tu('fragen', jo); await jo.tu('ja', kim);
gleich('wo: nur „tisch“ kommt an', (await kim.sieh()).freunde[0].wo, '');
await D.sql("update tutto_profil set zuletzt = now() - interval '80 seconds' where nr = $1", [jo.nr]);
gleich('wer sich länger nicht gemeldet hat, ist nicht da', (await kim.sieh()).freunde[0].da, false);

// ---------- Grenzen ----------
await leere(); await kim.melde(); await jo.melde(); await lea.melde();
await D.sql("insert into tutto_freund (a, b, von) select least($1, x), greatest($1, x), $1 from (select lpad(to_hex(g), 24, '0') as x from generate_series(1, 30) g) y", [kim.nr]);
gleich('31 offene Fragen auf einmal', [await kim.nicht('fragen', jo), await zahl('tutto_freund', `where a = '${jo.nr}' or b = '${jo.nr}'`)], ['zu viele Fragen', 0]);
await D.sql('truncate tutto_freund');
await D.sql("insert into tutto_freund (a, b, von) select least($1, x), greatest($1, x), x from (select lpad(to_hex(g), 24, '0') as x from generate_series(1, 30) g) y", [jo.nr]);
gleich('dreißig haben denselben gefragt, mehr geht nicht', await kim.nicht('fragen', jo), 'zu viele Fragen');
await D.sql('truncate tutto_freund');
await D.sql("insert into tutto_freund (a, b, von) select 'x' || lpad(g::text, 6, '0'), 'y' || lpad(g::text, 6, '0'), 'x' || lpad(g::text, 6, '0') from generate_series(1, 20000) g");
gleich('ist die Tabelle voll, kommt keine Frage mehr dazu', await kim.nicht('fragen', jo), 'zu viele Fragen');
await D.sql('truncate tutto_freund');
await D.sql("insert into tutto_freund (a, b, von, seit) select least($1, x), greatest($1, x), x, now() from (select lpad(to_hex(g), 24, '0') as x from generate_series(1, 100) g) y", [jo.nr]);
await kim.tu('fragen', jo);
gleich('hundert Freunde sind die Grenze: beim Ja …', await jo.nicht('ja', kim), 'zu viele Freunde');
gleich('… und über den Link', [await fehler('tutto_freund_link', { p_schluessel: lea.s, p_link: jo.link, p_ja: true }), await fehler('tutto_freund_link', { p_schluessel: jo.s, p_link: lea.link, p_ja: true })], ['zu viele Freunde', 'zu viele Freunde']);
await leere();
await D.sql("insert into tutto_profil (nr, link, wer, angelegt, zuletzt) select 'a' || g, 'a' || g, 'x', now() - interval '2 days', now() from generate_series(1, 1799) g");
await D.sql("insert into tutto_profil (nr, link, wer) select 'n' || g, 'n' || g, 'x' from generate_series(1, 200) g");
gleich('mehr als 200 neue Profile am Tag gibt es nicht', await fehler('tutto_freunde', { p_schluessel: kim.s, p_wer: 'Kim' }), 'zu viele neue Profile');
await D.sql("update tutto_profil set angelegt = now() - interval '2 days'"); await kim.melde();
gleich('und nicht mehr als 2.000', [await zahl('tutto_profil'), await fehler('tutto_freunde', { p_schluessel: jo.s, p_wer: 'Jo' })], [2000, 'zu viele Profile']);
await kim.melde({ p: 2, s: 2 });
gleich('wer schon eins hat, merkt davon nichts', (await zeilen('select werte from tutto_profil where nr = $1', [kim.nr]))[0].werte, { p: 2, s: 2 });
await D.sql("update tutto_profil set zuletzt = now() - interval '401 days' where nr <> $1", [kim.nr]); await jo.melde();
gleich('nach 400 Tagen ohne Lebenszeichen macht ein Profil Platz', await zahl('tutto_profil'), 2);

// ---------- Aufräumen und löschen ----------
await leere(); for (const h of [kim, jo, lea]) await h.melde();
await kim.tu('fragen', tobi); await kim.tu('fragen', jo); await jo.tu('ja', kim); await lea.tu('fragen', kim);
await D.sql("update tutto_freund set zeit = now() - interval '61 days' where seit is null");
gleich('eine Frage ist nach 60 Tagen nicht mehr zu sehen', [(await tobi.sieh()).anfragen, (await kim.sieh()).anfragen, (await kim.sieh()).gefragt], [[], [], []]);
await kim.tu('fragen', tobi);
gleich('… und wieder da, wenn man neu fragt', [namen((await tobi.sieh()).anfragen), (await kim.sieh()).gefragt], [['Kim'], [tobi.nr]]);
await kim.tu('fragen', lea);
gleich('eine abgelaufene Frage der anderen ist kein Ja mehr: Es wird eine neue Frage daraus', [namen((await lea.sieh()).anfragen), await befreundet(kim, lea)], [['Kim'], false]);
await D.sql("update tutto_freund set zeit = now() - interval '61 days' where seit is null"); await tobi.melde();
gleich('das nächste neue Profil räumt alte Fragen weg, Freundschaften bleiben', [await zahl('tutto_freund'), await befreundet(kim, jo)], [1, true]);
await kim.tu('einladen', jo, CODE);
gleich('„Freundesliste löschen“', await gut('tutto_freunde_weg', { p_schluessel: kim.s }), 1);
gleich('… nimmt alles mit: Profil, Freundschaften, Einladungen', [(await kim.sieh()).profil, (await jo.sieh()).freunde, await zahl('tutto_freund'), await zahl('tutto_einladung')], [false, [], 0, 0]);
gleich('… auch der Link gilt nicht mehr', await jo.oeffne(kim), { gibt: false });
gleich('… und noch einmal schadet nicht', await gut('tutto_freunde_weg', { p_schluessel: kim.s }), 0);

// ---------- Noch einmal einspielen ----------
await kim.melde({ p: 7, s: 5 }); await kim.tu('fragen', jo); await jo.tu('ja', kim);
await D.einspielen();
gleich('die Datei noch einmal eingespielt: Freunde und Zahlen bleiben', (await jo.sieh()).freunde.map((f) => [f.wer, f.werte.s]), [['Kim', 5]]);

await D.zu();
fertig('SQL der Freundesliste');
