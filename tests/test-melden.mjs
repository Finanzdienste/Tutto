/*
 * Was Tobi von der Nutzung sieht (js/melden.js) – im Browser, gegen das echte SQL in PGlite.
 *
 * Tobi, 30.12.2026: „Außerdem will ich die Nutzung im Detail unter meine Apps sehen können“. Mit Namen meldet
 * ein Gerät erst, wenn sein Besitzer in der App „Okay“ gesagt hat; ohne das gehen nur Zahlen ohne Namen hinaus.
 * Tobis eigene Geräte fragt die App nicht. Geprüft wird, was in der Datenbank ankommt – und was nicht.
 */
import { check, gleich, fertig } from './pruefen.mjs';
import { starteBrowser, starteServer, handy, APP_URL, text, imTraining, gegenBots, einladungsLink } from './browser.mjs';
import { neueDatenbank } from './datenbank.mjs';
import { STAPEL } from '../js/logik.js';
import { trainingsTisch } from '../js/tisch.js';

const D = await neueDatenbank();
const server = await starteServer();
const browser = await starteBrowser();
const MELDEN = { tempo: 0, takt: 0.05, ohneWorker: true, melden: true, meldenWarten: 20 };
const sichtbar = (seite, sel) => seite.locator(sel).isVisible();
const K = (id) => { let n = 0; for (const k of STAPEL) { if (k.id === id) return (n + 0.5) / 56; n += k.anzahl; } throw new Error(id); };
const W = (...augen) => augen.map((a) => (a - 0.5) / 6);
const gibVor = (seite, werte) => seite.evaluate((w) => { const q = w.slice(); window.__TUTTO_TEST.zufall(() => (q.length ? q.shift() : Math.random())); }, werte);
const inLobby = (seite) => seite.waitForSelector('#s-lobby:not([hidden])', { timeout: 15000 });
const sitzt = (seite, name) => seite.waitForFunction((n) => [...document.querySelectorAll('#lobby-plaetze li .wer b')].some((b) => b.textContent === n), name, { timeout: 15000 });
const heute = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date());
const zeilen = async (sql) => (await D.sql(sql)).rows;
const geraete = () => zeilen('select geraet, wer, fassung, als_app from tutto_geraet order by erstmals, geraet');
const tunVon = (wer) => zeilen(`select t.was, t.mehr from tutto_tun t join tutto_geraet g using (geraet) where g.wer = '${wer}' order by t.zeit, t.nr`);
const orteVon = async (wer) => [...new Set((await zeilen(`select n.wo from tutto_nutzung n join tutto_geraet g using (geraet) where g.wer = '${wer}' order by n.zeit, n.wo`)).map((z) => z.wo))].sort();
const zahlenHeute = async () => { const z = (await zeilen(`select offen, training, partien from tutto_tage where tag = '${heute}'`))[0]; return z ? [z.offen, z.training, z.partien] : [0, 0, 0]; };
const gemerkt = (seite) => seite.evaluate(() => JSON.parse(localStorage.getItem('tutto.melden') || '{}'));
const bis = async (was, f, ms = 15000) => {
  const t0 = Date.now();
  for (;;) { if (await f()) return true; if (Date.now() - t0 > ms) { check(`dauert zu lange: ${was}`, false); return false; } await new Promise((r) => setTimeout(r, 30)); }
};
/** Stellt den Tisch kurz vor Schluss: Tobi (Platz 0) hat 5.900 und ist als Letzter der Runde dran. */
const kurzVorSchluss = (punkte) => D.sql(`update tutto_tisch set version = version + 1, stand = jsonb_set(jsonb_set(jsonb_set(jsonb_set(jsonb_set(stand,
  '{spiel,stand}', '${JSON.stringify(punkte)}'), '{spiel,dran}', '0'), '{spiel,starter}', '1'), '{spiel,runde}', '6'),
  '{spiel,zug}', '{"punkte":0,"karte":null,"karten":0,"wuerfel":6,"wurf":null,"seite":[],"liegt":[],"klee":0,"abzug":0,"phase":"karte","ergebnis":null}')
  where stand ->> 'phase' = 'spiel'`);
/** Tobi zieht Bonus 200, würfelt eine 1 und hört auf: 6.000 – die Partie ist vorbei. */
async function machSchluss(seite) {
  await seite.waitForFunction(() => { const k = document.getElementById('k-rechts'); return !k.hidden && !k.disabled && k.dataset.aktion === 'ziehen' && document.querySelector('#tafel .spieler .punkte').textContent === '5.900'; }, null, { timeout: 15000 });
  await gibVor(seite, [K('200'), ...W(1, 2, 2, 3, 3, 4)]);
  await seite.click('#k-rechts');
  await seite.waitForFunction(() => !document.getElementById('alle-knopf').hidden);
  await seite.click('#wurf [data-pos="0"]');
  await seite.click('#k-links');
  await seite.waitForSelector('#blatt-ende:not([hidden])', { timeout: 15000 });
}

// ---------- Tobis Gerät: keine Frage, alles mit Namen ----------
const tobi = await handy(browser, { datenbank: D, test: MELDEN, tobi: true });
const T = tobi.seite;
const aufrufe = [];
tobi.ctx.on('request', (r) => { if (/\/rpc\/tutto_(melden|zaehlen|vergessen)$/.test(r.url())) aufrufe.push([r.url().split('/').pop(), r.postDataJSON()]); });
await T.goto(APP_URL);
await bis('Tobis erstes Lebenszeichen', async () => (await geraete()).length === 1);
check('Tobis Gerät: keine Frage, kein „Was Tobi sieht“', !(await sichtbar(T, '#blatt-tobi')) && !(await sichtbar(T, '#was-tobi-sieht')));
let g = await geraete();
check('angekommen: das Gerät mit Fassung – ohne Namen in der App heißt Tobis eigenes Gerät „Tobi“', g[0].wer === 'Tobi' && /^t\d+$/.test(g[0].fassung) && g[0].als_app === false && /^[a-z0-9]{24}$/.test(g[0].geraet), g[0]);
check('die Kennung fürs Melden ist nicht die, mit der das Handy am Tisch sitzt', await T.evaluate(() => JSON.parse(localStorage.getItem('tutto.melden')).id !== JSON.parse(localStorage.getItem('tutto.ich')).id));
gleich('ohne Namen gezählt: ein Gerät heute', await zahlenHeute(), [1, 0, 0]);
await T.fill('#name', 'Tobi');
await T.click('#tisch-neu');
await inLobby(T); await sitzt(T, 'Tobi');
await bis('Tisch aufgemacht kommt an', async () => (await tunVon('Tobi')).some((z) => z.was === 'tisch_neu'));
gleich('Ereignis: Tisch aufgemacht – und nur das (wer aufmacht, setzt sich nicht „dazu“)', (await tunVon('Tobi')).map((z) => z.was), ['tisch_neu']);
gleich('Orte bisher: Startseite und Lobby', await orteVon('Tobi'), ['lobby', 'start']);
check('der Code des Tischs steht in keiner Meldung', !aufrufe.some(([, body]) => /[a-z0-9]{4}-[a-z0-9]{4}-[a-z0-9]{4}/.test(JSON.stringify(body))));
const link = await einladungsLink(T);

// ---------- Kims Gerät: Die App fragt einmal ----------
const kim = await handy(browser, { datenbank: D, test: MELDEN });
const Kp = kim.seite;
await Kp.goto(APP_URL);
await Kp.waitForSelector('#start-neu:not([hidden])');
await Kp.waitForTimeout(250);
check('beim allerersten Besuch soll man erst ankommen: noch keine Frage, aber „Was Tobi sieht“ steht da', !(await sichtbar(Kp, '#blatt-tobi')) && await sichtbar(Kp, '#was-tobi-sieht') && (await gemerkt(Kp)).antwort === undefined);
await Kp.reload();
await Kp.waitForSelector('#blatt-tobi:not([hidden])');
check('beim zweiten Start fragt sie von selbst: „Darf Tobi sehen, wie du spielst?“', /Darf Tobi sehen/.test(await text(Kp, '#tobi-h')) && await sichtbar(Kp, '#tobi-ja') && await sichtbar(Kp, '#tobi-nein'));
check('die Frage sagt, was mit Okay und was ohne geht', /gegen Bots spielst oder am Tisch sitzt/.test(await text(Kp, '#blatt-tobi')) && /wann und wie lange/.test(await text(Kp, '#blatt-tobi')) && /Zahlen ohne Namen/.test(await text(Kp, '#blatt-tobi')) && /jederzeit/.test(await text(Kp, '#blatt-tobi')) && /löscht/.test(await text(Kp, '#blatt-tobi')));
check('beide Antworten sehen gleich aus – keine ist hervorgehoben', await Kp.evaluate(() => document.getElementById('tobi-ja').className === document.getElementById('tobi-nein').className));
await bis('Kims Gerät zählt ohne Namen', async () => (await zahlenHeute())[0] === 2);
check('vor der Antwort: von Kim liegt nichts mit Namen beim Server, nur die Zahl', (await geraete()).length === 1 && (await gemerkt(Kp)).antwort === undefined && !(await gemerkt(Kp)).zeiten);
await Kp.click('#blatt-tobi [data-zu]');
check('zugemacht ist keine Antwort: weiter nichts mit Namen', (await gemerkt(Kp)).antwort === undefined && await sichtbar(Kp, '#was-tobi-sieht'));
await Kp.fill('#name', 'Kim');
await Kp.reload();
await Kp.waitForSelector('#blatt-tobi:not([hidden])');
check('beim nächsten Start fragt sie noch einmal', await sichtbar(Kp, '#blatt-tobi'));
await Kp.click('#tobi-nein');
await Kp.waitForSelector('#toast:not([hidden])');
check('„Lieber nicht“: gemerkt, kurze Bestätigung', (await gemerkt(Kp)).antwort === 'nein' && /nur Zahlen ohne Namen/.test(await text(Kp, '#toast')) && !(await sichtbar(Kp, '#blatt-tobi')));
await Kp.reload();
await Kp.waitForTimeout(250);
check('danach fragt die App nicht mehr von selbst', !(await sichtbar(Kp, '#blatt-tobi')) && await sichtbar(Kp, '#was-tobi-sieht'));
// Ein Spiel gegen einen Bot bis zum Ende – ohne Okay zählt es nur als Zahl.
const { stand } = trainingsTisch({ id: 'pxxxxxxxxxxxxxxx', name: 'Du' }, 1, 'mittel');
Object.assign(stand.spiel, { stand: [5900, 2000], dran: 0, runde: 7, zugNr: 14 });
const trainiereZuEnde = async (seite) => {
  await seite.evaluate((d) => { localStorage.setItem('tutto.training', JSON.stringify(d)); localStorage.removeItem('tutto.coach'); }, { stand, wids: [] });
  await seite.reload();
  await gibVor(seite, [K('200'), ...W(1, 2, 2, 3, 3, 4)]);
  await gegenBots(seite, { weiter: true });
  await seite.waitForFunction(() => !document.getElementById('alle-knopf').hidden, null, { timeout: 15000 });
  await seite.click('#wurf [data-pos="0"]');
  await seite.click('#k-links');
  await seite.waitForSelector('#blatt-ende:not([hidden])');
  await seite.click('#blatt-ende [data-zu]');
  await seite.click('#menue-knopf');
  await seite.click('#menue-start');
  await seite.waitForSelector('#s-start:not([hidden])');
};
await trainiereZuEnde(Kp);
await bis('das Training zählt ohne Namen', async () => (await zahlenHeute())[1] === 1);
check('ohne Okay: Training gezählt, aber weiter kein Gerät und kein Ereignis von Kim', (await geraete()).length === 1 && (await zeilen('select 1 from tutto_tun t join tutto_geraet g using (geraet) where g.wer <> \'Tobi\'')).length === 0);
check('auf Kims Gerät liegt auch nichts mit Namen bereit', await Kp.evaluate(() => { const s = JSON.parse(localStorage.getItem('tutto.melden')); return !(s.zeiten || []).length && !(s.tun || []).length; }));

// „Was Tobi sieht“ → Okay: ab jetzt mit Namen.
await Kp.click('#was-tobi-sieht');
await Kp.waitForSelector('#blatt-tobi:not([hidden])');
check('„Was Tobi sieht“ zeigt den Stand: nur Zahlen ohne Namen', /Im Moment: Tobi sieht nur Zahlen ohne Namen/.test(await text(Kp, '#tobi-jetzt')));
await Kp.click('#tobi-ja');
await bis('Kims Gerät kommt nach dem Okay an', async () => (await geraete()).some((x) => x.wer === 'Kim'));
gleich('nach dem Okay: Kim ist mit Namen da, zuerst auf der Startseite', await orteVon('Kim'), ['start']);
check('das Training von vorhin wird nicht nachgereicht', (await tunVon('Kim')).length === 0);
await Kp.click('#was-tobi-sieht');
check('„Was Tobi sieht“ zeigt jetzt: Tobi sieht, wie du spielst', /Im Moment: Tobi sieht, wie du spielst/.test(await text(Kp, '#tobi-jetzt')));
await Kp.click('#blatt-tobi [data-zu]');

// ---------- Eine Partie am Tisch: jeder meldet das Eigene ----------
await Kp.goto(link);
await inLobby(Kp); await sitzt(Kp, 'Kim');
await bis('Kim hat sich dazugesetzt', async () => (await tunVon('Kim')).some((z) => z.was === 'tisch_dazu'));
await sitzt(T, 'Kim');
await T.click('#lobby-bot');
await T.waitForFunction(() => document.querySelectorAll('#lobby-plaetze li .wer b').length === 3);
await T.click('#lobby-start');
await T.waitForSelector('#s-spiel:not([hidden])');
await Kp.waitForSelector('#s-spiel:not([hidden])', { timeout: 15000 });
await bis('beide melden den Start der Partie', async () => (await tunVon('Tobi')).some((z) => z.was === 'partie_start') && (await tunVon('Kim')).some((z) => z.was === 'partie_start'));
gleich('Partie gestartet: wie viele am Tisch sitzen, nicht wer', (await tunVon('Kim')).find((z) => z.was === 'partie_start').mehr, '3 am Tisch, davon 1 Bot');
await kurzVorSchluss([5900, 3000, 1000]);
await machSchluss(T);
await Kp.waitForSelector('#blatt-ende:not([hidden])', { timeout: 15000 });
await bis('beide melden das Ende', async () => (await tunVon('Tobi')).some((z) => z.was === 'partie_ende') && (await tunVon('Kim')).some((z) => z.was === 'partie_ende'));
gleich('Tobi: gewonnen, mit seinen Punkten', (await tunVon('Tobi')).find((z) => z.was === 'partie_ende').mehr, 'gewonnen · 6.000 Punkte · 3 am Tisch, davon 1 Bot · 6 Runden');
gleich('Kim: ihr Platz und ihre Punkte', (await tunVon('Kim')).find((z) => z.was === 'partie_ende').mehr, 'Platz 2 von 3 · 3.000 Punkte · 3 am Tisch, davon 1 Bot · 6 Runden');
check('in Kims Meldungen steht kein anderer Name', !(await tunVon('Kim')).some((z) => /Tobi|Blechi/.test(z.mehr)));
gleich('der Server zählt die Partie ohne Namen', (await zahlenHeute())[2], 1);
check('am Tisch gewesen: der Ort „tisch“ bei beiden', (await orteVon('Tobi')).includes('tisch') && (await orteVon('Kim')).includes('tisch'));
await Kp.reload();
await Kp.waitForSelector('#blatt-ende:not([hidden])', { timeout: 15000 });
await T.reload();
await T.waitForSelector('#blatt-ende:not([hidden])', { timeout: 15000 });
await T.waitForTimeout(300);
gleich('neu geladen am Ende der Partie: nichts wird noch einmal gemeldet', [(await tunVon('Tobi')).filter((z) => z.was === 'partie_ende').length, (await tunVon('Kim')).filter((z) => z.was === 'partie_ende').length], [1, 1]);
await T.click('#ende-neu');
await bis('die zweite Partie zählt als neuer Start', async () => (await tunVon('Tobi')).filter((z) => z.was === 'partie_start').length === 2 && (await tunVon('Kim')).filter((z) => z.was === 'partie_start').length === 2);

// ---------- Ohne Netz gemerkt, mit Netz nachgeschickt, nichts doppelt ----------
const vorher = (await tunVon('Kim')).length;
kim.netz.an = false;
await Kp.click('#menue-knopf');
await Kp.click('#menue-start');
await Kp.waitForSelector('#s-start:not([hidden])');
await Kp.waitForTimeout(200);
const liegt = await gemerkt(Kp);
check('ohne Netz: Der Zeitpunkt bleibt auf dem Gerät liegen', liegt.zeiten.length >= 1 && liegt.zeiten.at(-1).wo === 'start', liegt.zeiten);
// Erst kommt die Antwort nicht an (der Server hat aber schon gearbeitet), dann ist das Netz wieder da.
kim.netz.an = true; kim.netz.verlust = true;
await Kp.evaluate(() => window.dispatchEvent(new Event('online')));
await bis('der Server hat es, die Antwort ging verloren', async () => (await orteVon('Kim')).includes('start') && (await zeilen("select count(*)::int as n from tutto_nutzung n join tutto_geraet g using (geraet) where g.wer = 'Kim' and n.wo = 'start'"))[0].n >= 1);
check('… das Gerät weiß das nicht und hält es weiter bereit', (await gemerkt(Kp)).zeiten.length >= 1);
const zeilenVorher = (await zeilen("select count(*)::int as n from tutto_nutzung n join tutto_geraet g using (geraet) where g.wer = 'Kim'"))[0].n;
kim.netz.verlust = false;
await Kp.evaluate(() => window.dispatchEvent(new Event('online')));
await bis('nachgeschickt: Das Gerät hat nichts mehr offen', async () => (await gemerkt(Kp)).zeiten.length === 0);
check('doppelt kommt nichts an', (await zeilen("select count(*)::int as n from tutto_nutzung n join tutto_geraet g using (geraet) where g.wer = 'Kim'"))[0].n === zeilenVorher && (await tunVon('Kim')).length === vorher);

// ---------- „Lieber nicht“ nach einem Okay löscht auch, was schon da ist – auch ohne Netz vorgemerkt ----------
kim.netz.an = false;
await Kp.click('#was-tobi-sieht');
await Kp.click('#tobi-nein');
await Kp.waitForTimeout(200);
check('ohne Netz: Das Löschen ist vorgemerkt, auf dem Gerät liegt nichts mehr bereit', (await gemerkt(Kp)).vergessen === true && (await gemerkt(Kp)).zeiten.length === 0 && (await gemerkt(Kp)).tun.length === 0);
check('… beim Server liegt es noch', (await geraete()).some((x) => x.wer === 'Kim'));
kim.netz.an = true;
await Kp.evaluate(() => window.dispatchEvent(new Event('online')));
await bis('mit Netz ist bei Tobi alles von Kim weg', async () => !(await geraete()).some((x) => x.wer === 'Kim'));
check('Kims Zeiten und Ereignisse sind weg, Tobis bleiben', (await zeilen('select count(distinct geraet)::int as n from tutto_nutzung'))[0].n === 1 && (await tunVon('Tobi')).length >= 4 && (await gemerkt(Kp)).vergessen === false);
await Kp.reload();
await Kp.waitForTimeout(300);
check('danach meldet Kims Gerät nichts mehr mit Namen', !(await geraete()).some((x) => x.wer === 'Kim') && !(await sichtbar(Kp, '#blatt-tobi')));

// ---------- Tobi gegen Bots: mit Stufe und dem, was der Coach gezählt hat ----------
if (await sichtbar(T, '#blatt-ende')) await T.click('#blatt-ende [data-zu]');
await T.click('#menue-knopf');
await T.click('#menue-start');
await T.waitForSelector('#s-start:not([hidden])');
await trainiereZuEnde(T);
await bis('Tobis Training kommt an', async () => (await tunVon('Tobi')).some((z) => z.was === 'training_ende'));
gleich('gegen einen Bot: Ergebnis, Runden, Stufe und die Entscheidungen des Coachs', (await tunVon('Tobi')).find((z) => z.was === 'training_ende').mehr, 'gewonnen · 6.000 : 2.000 · 7 Runden · Stufe Mittel · 1 von 1 Entscheidungen optimal');
// Gegen drei Bots, und diesmal gewinnt einer von ihnen: der eigene Platz, die eigenen Punkte – mehr nicht.
const { stand: viert } = trainingsTisch({ id: 'pxxxxxxxxxxxxxxx', name: 'Du' }, 1, 'leicht', 3);
Object.assign(viert.spiel, { stand: [2300, 6100, 4000, 1000], dran: 0, runde: 9, zugNr: 36, ziel: 1 });
await T.evaluate((d) => { localStorage.setItem('tutto.training', JSON.stringify(d)); localStorage.removeItem('tutto.coach'); }, { stand: viert, naechsterStarter: 0 });
await T.reload();
await gibVor(T, [K('stop')]);
await gegenBots(T, { weiter: true });
await T.waitForSelector('#blatt-ende:not([hidden])', { timeout: 15000 });
await bis('auch das Spiel gegen drei Bots kommt an', async () => (await tunVon('Tobi')).filter((z) => z.was === 'training_ende').length === 2);
gleich('gegen drei Bots: der eigene Platz und die eigenen Punkte', (await tunVon('Tobi')).filter((z) => z.was === 'training_ende').at(-1).mehr, 'Platz 3 von 4 · 2.300 Punkte · gegen 3 Bots · 9 Runden · Stufe Leicht');
await T.click('#blatt-ende [data-zu]');
await T.click('#menue-knopf');
await T.click('#menue-start');
await T.waitForSelector('#s-start:not([hidden])');
// Das Tutorial ist kein Spiel: Es zählt nicht, und Tobis Übersicht sieht dabei nur „Startseite“.
await T.waitForTimeout(200);
const vorTutorial = [await zahlenHeute(), (await tunVon('Tobi')).length], rufeVorher = aufrufe.length;
await T.click('#tutorial-knopf');
await T.waitForSelector('#tutor:not([hidden])');
await T.waitForTimeout(150);
await T.waitForFunction(() => !document.getElementById('tutor').classList.contains('wartet'));
await T.click('#k-rechts');
await T.waitForTimeout(150);
check('im Tutorial geht höchstens „Startseite“ hinaus, kein Ereignis', aufrufe.slice(rufeVorher).every(([was, body]) => was !== 'tutto_melden' || (body.p_zeiten.every((z) => z.wo === 'start') && body.p_tun.length === 0))
  && await T.evaluate(() => (JSON.parse(localStorage.getItem('tutto.melden')).zeiten || []).every((z) => z.wo === 'start')), aufrufe.slice(rufeVorher).map(([was, body]) => [was, body.p_zeiten, body.p_tun]));
await T.click('#tutor-raus');
await T.waitForSelector('#s-start:not([hidden])');
gleich('… und zählt nicht als Spiel', [await zahlenHeute(), (await tunVon('Tobi')).length], vorTutorial);
gleich('gezählt sind heute zwei Geräte, drei Spiele gegen Bots, eine Partie', await zahlenHeute(), [2, 3, 1]);
check('Ort „training“ steht bei Tobi', (await orteVon('Tobi')).includes('training'));
check('es bleibt bei dem einen Gerät, und es heißt Tobi', (await geraete()).length === 1 && (await geraete())[0].wer === 'Tobi');

// ---------- Eingeladen ohne Namen: erst der Name, dann die Frage ----------
const jo = await handy(browser, { datenbank: D, test: MELDEN });
const J = jo.seite;
await T.click('#start-zurueck-knopf');
await T.waitForSelector('#s-spiel:not([hidden])');
await T.click('#menue-knopf');
await T.click('#menue-lobby');
await T.click('#lobby-ja');
await inLobby(T);
await J.goto(link);
await J.waitForSelector('#start-zurueck:not([hidden])');
await J.waitForTimeout(250);
check('eingeladen ohne Namen: Die Frage wartet, bis der Name steht', !(await sichtbar(J, '#blatt-tobi')) && await sichtbar(J, '#name'));
await J.fill('#name', 'Jo');
await J.click('#start-zurueck-knopf');
await inLobby(J);
await J.waitForSelector('#blatt-tobi:not([hidden])');
check('in der Lobby fragt die App dann', await sichtbar(J, '#blatt-tobi'));
await J.click('#tobi-ja');
await bis('Jo ist mit Namen da', async () => (await geraete()).some((x) => x.wer === 'Jo'));
check('nach dem Okay in der Lobby: der Ort stimmt, „dazugesetzt“ von vorher wird nicht nachgereicht', (await orteVon('Jo')).join() === 'lobby' && (await tunVon('Jo')).length === 0);

// ---------- Mitten in einer Partie fragt die App nicht ----------
const lea = await handy(browser, { datenbank: D, test: MELDEN });
const L = lea.seite;
await L.goto(APP_URL);
await L.waitForSelector('#start-neu:not([hidden])');
await gegenBots(L);
await L.waitForFunction(() => document.querySelectorAll('#tafel .spieler').length === 2);
await L.reload();
await L.waitForFunction(() => document.querySelectorAll('#tafel .spieler').length === 2);
await L.waitForTimeout(250);
check('Start mitten im Spiel: keine Frage über dem Tisch', await imTraining(L) && !(await sichtbar(L, '#blatt-tobi')));
await L.click('#menue-knopf');
await L.click('#menue-start');
await L.waitForSelector('#blatt-tobi:not([hidden])');
check('zurück auf der Startseite kommt sie', await sichtbar(L, '#blatt-tobi'));
await L.click('#tobi-ja');
await bis('Okay ohne Namen in der App: Das Gerät kommt ohne Namen an (in der Übersicht heißt es dann „Gerät …“)', async () => (await geraete()).some((x) => x.wer === ''));

// ---------- Alle zwei Minuten ein Zeitpunkt, solange die App vorn ist ----------
const uhr = await handy(browser, { datenbank: D, test: { ...MELDEN, meldenTakt: 120 }, tobi: true });
const U = uhr.seite;
const pulse = [];
uhr.ctx.on('request', (r) => { if (/\/rpc\/tutto_melden$/.test(r.url())) pulse.push(...r.postDataJSON().p_zeiten); });
await U.goto(APP_URL);
await bis('mehrere Zeitpunkte nacheinander', async () => pulse.length >= 3, 5000);
check('solange die App vorn ist, kommt je Takt ein Zeitpunkt', pulse.length >= 3 && pulse.every((z) => z.wo === 'start' && /^\d{4}-\d{2}-\d{2}T/.test(z.zeit)), pulse.length);
await U.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
await U.waitForTimeout(150);
const imHintergrund = pulse.length;
await U.waitForTimeout(500);
check('im Hintergrund kommt nichts dazu', pulse.length === imHintergrund, [imHintergrund, pulse.length]);
await U.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); document.dispatchEvent(new Event('visibilitychange')); });
await bis('zurück vorn: wieder ein Zeitpunkt', async () => pulse.length > imHintergrund, 5000);

// ---------- Kein echtes Gerät (alle anderen Tests, ein Entwicklerrechner): nichts geht hinaus ----------
const probe = await handy(browser, { datenbank: D });
const fort = [];
probe.ctx.on('request', (r) => { if (/\/rpc\/tutto_(melden|zaehlen|vergessen)$/.test(r.url())) fort.push(r.url()); });
await probe.seite.goto(APP_URL);
await probe.seite.fill('#name', 'Probe');
await gegenBots(probe.seite);
await probe.seite.waitForFunction(() => document.querySelectorAll('#tafel .spieler').length === 2);
await probe.seite.waitForTimeout(300);
check('ohne {melden: true}: keine Frage, kein Knopf, kein Aufruf', fort.length === 0 && !(await sichtbar(probe.seite, '#blatt-tobi')) && await probe.seite.evaluate(() => document.getElementById('was-tobi-sieht').hidden));

for (const [name, h] of [['Tobi', tobi], ['Kim', kim], ['Jo', jo], ['Lea', lea], ['Uhr', uhr], ['Probe', probe]]) check(`kein Fehler in der Seite (${name})`, h.fehler.length === 0, h.fehler.slice(0, 3));

await browser.close();
server.close();
await D.zu();
fertig('Melden für Tobis Übersicht');
