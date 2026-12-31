/*
 * Tut supabase/tutto.sql, was die App von ihm erwartet – und kommt wirklich niemand an die Tabellen?
 * Läuft gegen ein echtes Postgres (tests/datenbank.mjs), als Rolle anon wie die App. Die Freundesliste hat einen eigenen
 * Test (test-sql-freunde.mjs); ihre Rechte stehen hier bei den anderen.
 */
import { check, gleich, fertig } from './pruefen.mjs';
import { neueDatenbank } from './datenbank.mjs';

const D = await neueDatenbank();
const ruf = async (name, params) => (await D.ruf(name, params));
const gut = async (name, params) => { const r = await D.ruf(name, params); if (r.status !== 200) throw new Error(`${name}: ${r.body.message}`); return r.body; };
const CODE = 'abcd-efgh-jkmn', KIM = 'pkim0000000000001', JO = 'pjo00000000000002';
const stand = (x) => ({ f: 1, phase: 'lobby', plaetze: [], spiel: null, x });

// ---- Tisch aufmachen und lesen
gleich('neu', await gut('tutto_neu', { p_code: CODE, p_wer: KIM, p_stand: stand(1) }), { gibt: true, version: 1, bild: 0 });
let r = await gut('tutto_lesen', { p_code: CODE, p_wer: JO });
check('lesen: Stand, Version, keine Bilder', r.gibt && r.version === 1 && r.stand.x === 1 && r.bilder.length === 0 && r.bild === 0, r);
check('lesen: beide sind da', r.anwesend[KIM] === 0 && r.anwesend[JO] === 0, r.anwesend);
r = await gut('tutto_lesen', { p_code: CODE, p_wer: JO, p_version: 1, p_bild: 0 });
check('lesen mit bekannter Version: kein Stand', r.gibt && !('stand' in r) && r.version === 1);
r = await gut('tutto_lesen', { p_code: 'ABCD-EFGH-JKMN', p_wer: JO, p_version: 0 });
check('der Code gilt groß wie klein', r.gibt && r.stand.x === 1);
gleich('unbekannter Tisch', await gut('tutto_lesen', { p_code: 'zzzz-zzzz-zzzz', p_wer: JO }), { gibt: false });
r = await ruf('tutto_neu', { p_code: CODE, p_wer: JO, p_stand: stand(9) });
check('Code vergeben', r.status === 400 && /Code vergeben/.test(r.body.message), r);

// ---- schreiben: nur auf der geltenden Version
r = await gut('tutto_schreiben', { p_code: CODE, p_wer: KIM, p_version: 1, p_stand: stand(2), p_bilder: [{ art: 'zug' }, { art: 'karte' }], p_bild: 0 });
gleich('schreiben', r, { gibt: true, ok: true, version: 2, bild: 2 });
r = await gut('tutto_schreiben', { p_code: CODE, p_wer: JO, p_version: 1, p_stand: stand(3), p_bilder: [{ art: 'wurf' }], p_bild: 0 });
check('zu spät: abgelehnt, mit dem neuen Stand und den Bildern', r.ok === false && r.gibt && r.version === 2 && r.stand.x === 2 && r.bilder.length === 2 && r.bilder[0].nr === 1 && r.bilder[1].art === 'karte', r);
r = await gut('tutto_schreiben', { p_code: CODE, p_wer: JO, p_version: 2, p_stand: stand(3), p_bilder: [{ art: 'wurf' }], p_bild: 2 });
gleich('danach auf der neuen Version: angenommen', r, { gibt: true, ok: true, version: 3, bild: 3 });
r = await gut('tutto_lesen', { p_code: CODE, p_wer: KIM, p_version: 2, p_bild: 2 });
check('lesen: nur das neue Bild', r.bilder.length === 1 && r.bilder[0].nr === 3 && r.bilder[0].art === 'wurf' && r.stand.x === 3, r);
r = await gut('tutto_schreiben', { p_code: CODE, p_wer: KIM, p_version: 3, p_stand: stand(4) });
gleich('schreiben ohne Bilder', r, { gibt: true, ok: true, version: 4, bild: 3 });
gleich('schreiben an einen Tisch, den es nicht gibt', await gut('tutto_schreiben', { p_code: 'zzzz-zzzz-zzzz', p_wer: KIM, p_version: 1, p_stand: stand(1) }), { gibt: false, ok: false });

// ---- es bleiben die letzten 80 Bilder, die Nummern laufen weiter
let version = 4;
for (let i = 0; i < 3; i++) {
  r = await gut('tutto_schreiben', { p_code: CODE, p_wer: KIM, p_version: version, p_stand: stand(5), p_bilder: Array.from({ length: 40 }, (x, k) => ({ art: 'wurf', k })), p_bild: 0 });
  version = r.version;
}
check('Bilder: Nummer läuft weiter', r.bild === 123);
r = await gut('tutto_lesen', { p_code: CODE, p_wer: JO, p_version: 0, p_bild: 0 });
check('Bilder: die letzten 80, in Reihenfolge', r.bilder.length === 80 && r.bilder[0].nr === 44 && r.bilder[79].nr === 123 && r.bilder.every((b, i) => i === 0 || b.nr === r.bilder[i - 1].nr + 1));
check('Bilder: in der Tabelle liegen nicht mehr', (await D.sql('select jsonb_array_length(bilder) as n from tutto_tisch')).rows[0].n === 80);

// ---- Grenzen
r = await ruf('tutto_schreiben', { p_code: CODE, p_wer: KIM, p_version: version, p_stand: { x: 'a'.repeat(12001) } });
check('Stand zu groß', r.status === 400 && /Stand zu groß/.test(r.body.message), r);
r = await ruf('tutto_schreiben', { p_code: CODE, p_wer: KIM, p_version: version, p_stand: [1, 2] });
check('Stand muss ein Objekt sein', r.status === 400 && /Stand zu groß/.test(r.body.message));
r = await ruf('tutto_schreiben', { p_code: CODE, p_wer: KIM, p_version: version, p_stand: stand(1), p_bilder: Array.from({ length: 81 }, () => ({})) });
check('zu viele Bilder', r.status === 400 && /zu viele Bilder/.test(r.body.message));
r = await ruf('tutto_schreiben', { p_code: CODE, p_wer: KIM, p_version: version, p_stand: stand(1), p_bilder: [1, 'x'] });
check('Bilder müssen Objekte sein', r.status === 400 && /zu viele Bilder/.test(r.body.message));
r = await ruf('tutto_schreiben', { p_code: CODE, p_wer: KIM, p_version: version, p_stand: stand(1), p_bilder: [{ t: 'x'.repeat(40000) }] });
check('Bilder zu groß', r.status === 400 && /zu viele Bilder/.test(r.body.message));
check('nach den Fehlversuchen unverändert', (await gut('tutto_lesen', { p_code: CODE, p_wer: KIM })).version === version);
for (const code of ['abcd-efgh', 'abcd_efgh_jkmn', 'abcdefghjkmn', '', "a'; drop table tutto_tisch; --"]) {
  r = await ruf('tutto_lesen', { p_code: code, p_wer: KIM });
  check(`ungültiger Code „${code.slice(0, 14)}“`, r.status === 400 && /ungültiger Code/.test(r.body.message), r);
}
for (const wer of ['kurz', 'MIT-GROSS-UND-STRICH', 'x'.repeat(41), '']) {
  r = await ruf('tutto_lesen', { p_code: CODE, p_wer: wer });
  check(`ungültige Kennung „${wer.slice(0, 12)}“`, r.status === 400 && /ungültige Kennung/.test(r.body.message), r);
}

// ---- Anwesenheit
await D.sql("update tutto_da set zuletzt = now() - interval '47 seconds' where wer = $1", [JO]);
r = await gut('tutto_lesen', { p_code: CODE, p_wer: KIM, p_version: version, p_bild: 123 });
check('Anwesenheit: Sekunden seit dem letzten Nachsehen', r.anwesend[JO] === 47 && r.anwesend[KIM] <= 1, r.anwesend);
await D.sql("update tutto_da set zuletzt = now() - interval '11 minutes' where wer = $1", [JO]);
r = await gut('tutto_lesen', { p_code: CODE, p_wer: KIM, p_version: version, p_bild: 123 });
check('Anwesenheit: nach zehn Minuten nicht mehr dabei', !(JO in r.anwesend));
for (let i = 0; i < 45; i++) await gut('tutto_lesen', { p_code: CODE, p_wer: `pgast${String(i).padStart(10, '0')}` });
check('Anwesenheit: höchstens 40 Kennungen je Tisch', (await D.sql('select count(*)::int as n from tutto_da')).rows[0].n === 40);

// ---- Nutzung für Tobis Übersicht „Meine Apps“ (t3): mit Namen nur, was ein Gerät nach „Okay“ selbst schickt
const G1 = `g1${'a'.repeat(22)}`, G2 = `g2${'b'.repeat(22)}`;
const vor = (min) => new Date(Date.now() - min * 60000).toISOString();
const heute = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date());
const tagVor = (n) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date(Date.now() - n * 86400000));
const zeilen = async (tabelle, wo = '') => (await D.sql(`select * from ${tabelle} ${wo}`)).rows;
const meldung = {
  p_geraet: G1, p_wer: '  Kim\n', p_fassung: 't3', p_als_app: true,
  p_zeiten: [{ zeit: vor(10), wo: 'start' }, { zeit: vor(10), wo: 'tisch' }, { zeit: vor(6), wo: 'tisch' }, { zeit: vor(6), wo: 'tisch' }],
  p_tun: [{ nr: 'nr000001', zeit: vor(9), was: 'tisch_neu', mehr: '' }, { nr: 'nr000002', zeit: vor(5), was: 'partie_ende', mehr: ' gewonnen · 6.200 Punkte\t· 3 am Tisch ' }],
};
gleich('melden: drei Zeiten (dieselben zwei Minuten am selben Ort zählen einmal), zwei Ereignisse', await gut('tutto_melden', meldung), { zeiten: 3, tun: 2 });
gleich('melden: dasselbe noch einmal ändert nichts', await gut('tutto_melden', meldung), { zeiten: 0, tun: 0 });
r = (await zeilen('tutto_geraet'))[0];
check('melden: das Gerät mit sauberem Namen, Fassung und „als App“', r.geraet === G1 && r.wer === 'Kim' && r.fassung === 't3' && r.als_app === true, r);
check('melden: der Text eines Ereignisses ohne Steuerzeichen und Ränder', (await zeilen('tutto_tun', "where nr = 'nr000002'"))[0].mehr === 'gewonnen · 6.200 Punkte · 3 am Tisch');
gleich('melden: der Ort steht je Zeile', (await zeilen('tutto_nutzung', 'order by zeit, wo')).map((z) => z.wo), ['start', 'tisch', 'tisch']);
r = await gut('tutto_melden', { ...meldung, p_wer: 'Kimi', p_fassung: 'böse<script>', p_als_app: false,
  p_zeiten: [{ zeit: vor(2), wo: 'keller' }, { zeit: new Date(Date.now() + 3600000).toISOString(), wo: 'tisch' }, { zeit: vor(60 * 24 * 31), wo: 'tisch' }, { zeit: 'gestern', wo: 'tisch' }, 'x', null],
  p_tun: [{ nr: 'nr000003', zeit: vor(1), was: 'drop table', mehr: '' }, { nr: 'KURZ', zeit: vor(1), was: 'tisch_neu' }, { nr: 'nr000004', zeit: 'morgen', was: 'tisch_neu' }, 7] });
gleich('melden: unbekannter Ort, Zukunft, älter als 30 Tage, kaputte Zeit, unbekanntes Ereignis – alles übergangen', r, { zeiten: 0, tun: 0 });
r = (await zeilen('tutto_geraet'))[0];
check('melden: neuer Name und neue Angaben überschreiben die alten, eine unsaubere Fassung wird leer', r.wer === 'Kimi' && r.fassung === '' && r.als_app === false, r);
for (const geraet of ['kurz', 'MIT-GROSS', '', "a'; drop table tutto_geraet; --"]) {
  r = await ruf('tutto_melden', { ...meldung, p_geraet: geraet });
  check(`melden: ungültige Kennung „${geraet.slice(0, 12)}“`, r.status === 400 && /ungültige Kennung/.test(r.body.message), r);
}
r = await ruf('tutto_melden', { ...meldung, p_zeiten: Array.from({ length: 301 }, () => ({ zeit: vor(3), wo: 'start' })) });
check('melden: mehr als 300 Zeiten auf einmal werden abgelehnt', r.status === 400 && /zu viel auf einmal/.test(r.body.message), r);
r = await ruf('tutto_melden', { ...meldung, p_tun: { kein: 'Feld' } });
check('melden: Ereignisse müssen eine Liste sein', r.status === 400 && /zu viel auf einmal/.test(r.body.message), r);
await gut('tutto_melden', { ...meldung, p_geraet: G2, p_wer: 'Jo' });
gleich('vergessen („Lieber nicht“): das Gerät ist weg', await gut('tutto_vergessen', { p_geraet: G1 }), 1);
check('… mit seinen Zeiten und Ereignissen, das andere Gerät bleibt', (await zeilen('tutto_nutzung')).every((z) => z.geraet === G2) && (await zeilen('tutto_tun')).every((z) => z.geraet === G2) && (await zeilen('tutto_nutzung')).length === 3);
gleich('vergessen: ein zweites Mal ist nichts mehr da', await gut('tutto_vergessen', { p_geraet: G1 }), 0);
r = await ruf('tutto_vergessen', { p_geraet: 'x' });
check('vergessen: ungültige Kennung', r.status === 400 && /ungültige Kennung/.test(r.body.message));
await D.sql("update tutto_nutzung set zeit = now() - interval '121 days' where wo = 'start'");
await gut('tutto_melden', { ...meldung, p_geraet: G2, p_wer: 'Jo', p_zeiten: [], p_tun: [] });
check('nach 120 Tagen fallen Zeiten weg', (await zeilen('tutto_nutzung')).length === 2);

// Ohne Namen: Zahlen je Tag. Jede Nummer zählt einmal.
const zahlen = [{ nr: 'z00000000001', tag: heute, was: 'offen' }, { nr: 'z00000000002', tag: heute, was: 'training' }, { nr: 'z00000000003', tag: heute, was: 'training' }, { nr: 'z00000000004', tag: tagVor(2), was: 'offen' }];
await gut('tutto_zaehlen', { p_zahlen: zahlen });
const tage = async () => Object.fromEntries((await D.sql("select to_char(tag, 'YYYY-MM-DD') as tag, offen, training, partien from tutto_tage")).rows.map((z) => [z.tag, [z.offen, z.training, z.partien]]));
gleich('zählen: heute ein Gerät und zwei Trainings, vorgestern ein Gerät', await tage(), { [heute]: [1, 2, 0], [tagVor(2)]: [1, 0, 0] });
await gut('tutto_zaehlen', { p_zahlen: [...zahlen, { nr: 'z00000000005', tag: heute, was: 'offen' }] });
gleich('zählen: dieselben Nummern noch einmal zählen nicht, die neue schon', (await tage())[heute], [2, 2, 0]);
await gut('tutto_zaehlen', { p_zahlen: [{ nr: 'z00000000006', tag: tagVor(40), was: 'offen' }, { nr: 'z00000000007', tag: '2026-13-45', was: 'offen' }, { nr: 'z00000000008', tag: heute, was: 'alles' }, { nr: 'kurz', tag: heute, was: 'offen' }, 'x'] });
gleich('zählen: zu alt, kein Datum, unbekannt, kaputte Nummer – alles übergangen', Object.keys(await tage()).length, 2);
check('zählen: gemerkt sind nur Nummern, keine Kennung', Object.keys((await zeilen('tutto_gezaehlt'))[0]).sort().join() === 'nr,zeit' && (await zeilen('tutto_gezaehlt')).length === 5);
r = await ruf('tutto_zaehlen', { p_zahlen: Array.from({ length: 61 }, (x, i) => ({ nr: `z9${String(i).padStart(10, '0')}`, tag: heute, was: 'offen' })) });
check('zählen: mehr als 60 auf einmal werden abgelehnt', r.status === 400 && /zu viel auf einmal/.test(r.body.message), r);

// Partien am Tisch zählt der Server selbst: wenn der Stand eines Tischs auf „ende“ wechselt.
const T2 = 'zaeh-zaeh-zaeh';
const mitPhase = (phase) => ({ f: 1, phase, plaetze: [], spiel: null });
await gut('tutto_neu', { p_code: T2, p_wer: KIM, p_stand: mitPhase('lobby') });
let v2 = 1;
const schreib = async (phase) => { const a = await gut('tutto_schreiben', { p_code: T2, p_wer: KIM, p_version: v2, p_stand: mitPhase(phase) }); v2 = a.version; return a; };
await schreib('spiel'); await schreib('spiel');
gleich('Partie läuft: noch nichts gezählt', (await tage())[heute][2], 0);
await schreib('ende'); await schreib('ende');
gleich('Partie zu Ende: eine gezählt, auch wenn danach noch jemand schreibt', (await tage())[heute][2], 1);
await schreib('spiel'); await schreib('ende'); await schreib('lobby');
gleich('nochmal gespielt: zwei', (await tage())[heute][2], 2);
await D.sql('alter table tutto_tage rename to tutto_tage_weg');
r = await schreib('spiel'); r = await schreib('ende');
check('scheitert das Zählen, geht der Zug am Tisch trotzdem durch', r.ok === true && r.version === v2, r);
await D.sql('alter table tutto_tage_weg rename to tutto_tage');

// Grenzen: nicht mehr als 40 neue Geräte am Tag und 300 im Ganzen.
await D.sql("insert into tutto_geraet (geraet) select 'neu' || lpad(g::text, 21, '0') from generate_series(1, 39) g");
r = await ruf('tutto_melden', { ...meldung, p_geraet: `g3${'c'.repeat(22)}` });
check('das 41. neue Gerät an einem Tag wird abgelehnt', r.status === 400 && /zu viele neue Geräte/.test(r.body.message), r);
gleich('… ein bekanntes Gerät meldet weiter', (await ruf('tutto_melden', { ...meldung, p_geraet: G2, p_wer: 'Jo' })).status, 200);
await D.sql("update tutto_geraet set erstmals = now() - interval '2 days'");
await D.sql("insert into tutto_geraet (geraet, erstmals) select 'alt' || lpad(g::text, 21, '0'), now() - interval '2 days' from generate_series(1, 260) g");
r = await ruf('tutto_melden', { ...meldung, p_geraet: `g3${'c'.repeat(22)}` });
check('das 301. Gerät wird abgelehnt', r.status === 400 && /zu viele Geräte/.test(r.body.message), r);
await D.sql("update tutto_geraet set zuletzt = now() - interval '121 days' where geraet like 'alt%'");
gleich('Geräte, die 120 Tage still waren, machen Platz', (await ruf('tutto_melden', { ...meldung, p_geraet: `g3${'c'.repeat(22)}` })).status, 200);
await D.sql("insert into tutto_geraet (geraet, wer, zuletzt) values ('still' || repeat('0', 19), 'Lea', now() - interval '121 days')");
await D.sql("update tutto_geraet set zuletzt = now() - interval '130 days' where geraet = $1", [G2]);
await gut('tutto_melden', { ...meldung, p_geraet: G2, p_wer: 'Jo', p_zeiten: [], p_tun: [] });
check('wer 120 Tage still war, fällt weg – auch wenn kein neues Gerät Platz braucht; wer sich gerade meldet, bleibt',
  (await zeilen('tutto_geraet', "where geraet like 'still%'")).length === 0 && (await zeilen('tutto_geraet', `where geraet = '${G2}'`)).length === 1);
await D.sql("delete from tutto_geraet where geraet like 'neu%'");
const nutzungVorher = (await zeilen('tutto_nutzung')).length;

// ---- Rechte: nur die Funktionen der App, und nur für anon
for (const tab of ['tutto_tisch', 'tutto_da', 'tutto_geraet', 'tutto_nutzung', 'tutto_tun', 'tutto_tage', 'tutto_gezaehlt', 'tutto_profil', 'tutto_freund', 'tutto_einladung']) {
  for (const rolle of ['anon', 'authenticated', 'service_role']) {
    let zu = false;
    await D.sql(`set role ${rolle}`);
    try { await D.sql(`select * from ${tab} limit 1`); } catch { zu = true; }
    await D.sql('reset role');
    check(`${rolle} kommt nicht an ${tab}`, zu);
  }
  check(`${tab}: Zeilensicherheit an`, (await D.sql('select relrowsecurity as an from pg_class where relname = $1', [tab])).rows[0].an === true);
}
for (const [name, params] of [['tutto_raum', { p_code: CODE }], ['tutto_wer', { p_wer: KIM }], ['tutto_pruefe_stand', { p_stand: {} }], ['tutto_blick', { p_code: CODE }], ['tutto_partie_zaehlen', {}]]) {
  r = await ruf(name, params);
  check(`Helfer ${name} ist von außen zu`, r.status !== 200, r);
}
// Was wer aufrufen darf, sagt die Datenbank auch selbst: anon genau die zehn Funktionen der App, alle anderen Rollen keine.
const RUFT = ['tutto_freund_link', 'tutto_freund_tun', 'tutto_freunde', 'tutto_freunde_weg', 'tutto_lesen', 'tutto_melden', 'tutto_neu', 'tutto_schreiben', 'tutto_vergessen', 'tutto_zaehlen'];
const darf = async (rolle) => (await D.sql("select proname from pg_proc where proname like 'tutto\\_%' and has_function_privilege($1, oid, 'execute') order by proname", [rolle])).rows.map((f) => f.proname);
gleich('anon darf genau die Funktionen aufrufen, die die App braucht', await darf('anon'), RUFT);
gleich('… authenticated und service_role keine', [await darf('authenticated'), await darf('service_role')], [[], []]);
for (const rolle of ['authenticated', 'service_role']) {
  r = await D.ruf('tutto_lesen', { p_code: CODE, p_wer: KIM }, rolle);
  check(`tutto_lesen nur für anon, nicht für ${rolle}`, r.status !== 200);
  r = await D.ruf('tutto_vergessen', { p_geraet: G1 }, rolle);
  check(`tutto_vergessen nur für anon, nicht für ${rolle}`, r.status !== 200);
  r = await D.ruf('tutto_zaehlen', { p_zahlen: [] }, rolle);
  check(`tutto_zaehlen nur für anon, nicht für ${rolle}`, r.status !== 200);
}
const funktionen = (await D.sql("select proname, prosecdef, proconfig from pg_proc where proname like 'tutto\\_%' order by proname")).rows;
gleich('genau diese Funktionen', funktionen.map((f) => f.proname), [...RUFT, 'tutto_blick', 'tutto_freunde_zahl', 'tutto_freundesblick', 'tutto_link_hash', 'tutto_partie_zaehlen', 'tutto_profil_nr', 'tutto_pruefe_stand', 'tutto_raum', 'tutto_wer', 'tutto_werte'].sort());
check('alle mit festem Suchpfad', funktionen.every((f) => (f.proconfig || []).some((c) => c.startsWith('search_path='))));
gleich('mit den Rechten des Besitzers laufen nur die, die die App ruft, und der Zähler am Tisch', funktionen.filter((f) => f.prosecdef).map((f) => f.proname), [...RUFT, 'tutto_partie_zaehlen'].sort());
check('in der Tabelle steht nicht der Code, sondern sein Hash', (await D.sql('select tisch from tutto_tisch')).rows.every((z) => /^[0-9a-f]{64}$/.test(z.tisch)));

// ---- die Datei lässt sich noch einmal einspielen, die Tische bleiben
await D.einspielen();
r = await gut('tutto_lesen', { p_code: CODE, p_wer: KIM });
check('zweimal einspielen: Tisch und Rechte bleiben', r.gibt && r.version === version);
check('zweimal einspielen: gemeldete Nutzung und Zahlen bleiben, der Zähler hängt einmal am Tisch', (await zeilen('tutto_nutzung')).length === nutzungVorher && (await tage())[heute][0] === 2
  && (await D.sql("select count(*)::int as n from pg_trigger where tgname = 'tutto_partie'")).rows[0].n === 1);

// ---- aufräumen und Obergrenzen
await D.sql("update tutto_tisch set geaendert = now() - interval '31 days'");
await gut('tutto_neu', { p_code: 'neu1-neu1-neu1', p_wer: KIM, p_stand: stand(1) });
gleich('nach 30 Tagen ohne Änderung ist ein Tisch weg', await gut('tutto_lesen', { p_code: CODE, p_wer: KIM }), { gibt: false });
check('… mit seiner Anwesenheit', (await D.sql('select count(*)::int as n from tutto_da')).rows[0].n === 1);
await D.sql("insert into tutto_tisch (tisch, stand, angelegt) select 'x' || g, '{}'::jsonb, now() - interval '2 hours' from generate_series(1, 240) g");
for (let i = 0; i < 59; i++) await gut('tutto_neu', { p_code: `voll-voll-${String(i).padStart(4, '0')}`, p_wer: KIM, p_stand: stand(1) });
r = await ruf('tutto_neu', { p_code: 'voll-voll-9999', p_wer: KIM, p_stand: stand(1) });
check('Server voll beim 301. Tisch', r.status === 400 && /Server voll/.test(r.body.message), r);
await D.sql("delete from tutto_tisch where tisch like 'x%'");
r = await ruf('tutto_neu', { p_code: 'voll-voll-9999', p_wer: KIM, p_stand: stand(1) });
check('zu viele neue Tische in einer Stunde', r.status === 400 && /zu viele neue Tische/.test(r.body.message), r);

await D.zu();
fertig('SQL');
