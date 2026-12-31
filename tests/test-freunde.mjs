/*
 * Freundesliste und Statistik im Browser (js/freunde.js, js/profil.js, js/statistik.js): mehrere Handys (360 × 740)
 * gegen das echte SQL in PGlite. Der Freundeslink, die Frage nach einer Partie, Ja und Nein, die Rangliste, einladen an
 * den Tisch, ohne Netz, entfernen, löschen – und dass jede Partie auf jedem Handy genau einmal zählt.
 * Was der Server prüft und wer was sieht, steht in tests/test-sql-freunde.mjs, die Rechnung in tests/test-statistik.mjs.
 */
import { check, gleich, fertig } from './pruefen.mjs';
import { starteBrowser, starteServer, handy, APP_URL, text, einladungsLink, hatFeuerwerk, gegenBots } from './browser.mjs';
import { neueDatenbank } from './datenbank.mjs';

const D = await neueDatenbank();
const server = await starteServer();
const browser = await starteBrowser();
const alle = [];
/**
 * Ein Handy; rufe: welche Funktionen des Servers es aufgerufen hat. leitung.halt: ein Versprechen, auf das jedes
 * Nachsehen wartet, bevor der Server antwortet; leitung.haengt: Es wartet gerade eins.
 */
async function neu(name = '', mehr = {}) {
  const rufe = [], leitung = { halt: null, haengt: false };
  const ruf = async (f, p) => { rufe.push(f); if (f === 'tutto_freunde' && leitung.halt) { leitung.haengt = true; await leitung.halt; leitung.haengt = false; } return D.ruf(f, p); };
  const h = await handy(browser, { datenbank: { ruf }, ...mehr });
  if (name) await h.ctx.addInitScript((n) => { if (!localStorage.getItem('tutto.ich')) localStorage.setItem('tutto.ich', JSON.stringify({ id: `p${n.toLowerCase().replace(/[^a-z0-9]/g, '').padEnd(15, '0')}`, name: n })); }, name);
  // Fragen, um die es hier nicht geht: das Tutorial und ob Tobi zusehen darf.
  await h.ctx.addInitScript(() => { localStorage.setItem('tutto.tutorial', '"fertig"'); localStorage.setItem('tutto.melden', JSON.stringify({ okay: false, gefragt: true })); });
  alle.push(h);
  return { ...h, rufe, leitung, name };
}
const bis = async (was, f, ms = 15000) => {
  const t0 = Date.now();
  for (;;) { if (await f()) return true; if (Date.now() - t0 > ms) { check(`dauert zu lange: ${was}`, false); return false; } await new Promise((r) => setTimeout(r, 30)); }
};
const zahl = async (tab, wo = '') => (await D.sql(`select count(*)::int as n from ${tab} ${wo}`)).rows[0].n;
const karten = (s, ort) => s.evaluate((o) => [...document.querySelectorAll(`#${o} .kachel h2`)].map((x) => x.textContent), ort);
const toast = (s) => s.evaluate(() => { const t = document.getElementById('toast'); return t.hidden ? '' : t.textContent; });
const toastWeg = (s) => s.evaluate(() => { document.getElementById('toast').hidden = true; });
const zu = (s, blatt) => s.click(`#${blatt} [data-zu]`);
/** Was im Blatt „Freunde“ in der Rangliste steht: „1. Tobi (du) 3 von 5“. */
const rangliste = (s) => s.evaluate(() => [...document.querySelectorAll('#freunde-liste .rangzeile')].map((z) => `${z.querySelector('.rang').textContent} ${z.querySelector('b').textContent} ${z.querySelector('.siege b').textContent} ${z.querySelector('.siege small').textContent}`));
const listeZeigt = async (s) => { await s.click('#freunde-knopf'); await s.waitForSelector('#blatt-freunde:not([hidden])'); const r = await rangliste(s); await zu(s, 'blatt-freunde'); return r; };
const gemerkt = (s) => s.evaluate(() => JSON.parse(localStorage.getItem('tutto.freunde') || '{}'));
const statistik = (s) => s.evaluate(() => { const d = JSON.parse(localStorage.getItem('tutto.statistik') || '{}'); return (d.partien || []).map((e) => `${e.a}${e.r}/${e.n}`); });
const passt = (s) => s.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && [...document.querySelectorAll('.blatt:not([hidden]) *')].every((e) => e.getBoundingClientRect().right <= window.innerWidth + 1));
const inLobby = (s) => s.waitForSelector('#s-lobby:not([hidden])', { timeout: 15000 });

/** Tut auf diesem Handy, was gerade dran ist. */
async function zug(s) {
  try {
    const r = s.locator('#k-rechts');
    if (await r.isVisible() && await r.isEnabled() && (await r.getAttribute('data-aktion')) === 'ziehen') { await r.click({ timeout: 800 }); return true; }
    if (await s.locator('#alle-knopf').isVisible()) {
      await s.click('#alle-knopf', { timeout: 800 });
      const l = s.locator('#k-links');
      if (await l.isVisible() && await l.isEnabled()) await l.click({ timeout: 800 }); else await r.click({ timeout: 800 });
      return true;
    }
    if (await hatFeuerwerk(s)) { await r.click({ timeout: 800 }); return true; }
  } catch { /* inzwischen hat sich der Tisch geändert */ }
  return false;
}
/** Spielt die Partie, die gerade läuft, schnell zu Ende: Alle stehen kurz vor 6.000. ende: Handys, die das Ergebnis sehen sollen. */
async function schnellZuEnde(spieler, punkte, ende = spieler) {
  await D.sql("update tutto_tisch set version = version + 1, stand = jsonb_set(stand, '{spiel,stand}', $1::jsonb) where stand ->> 'phase' = 'spiel'", [JSON.stringify(punkte)]);
  const t0 = Date.now();
  while (!(await Promise.all(ende.map((h) => h.seite.locator('#blatt-ende').isVisible()))).every(Boolean)) {
    if (Date.now() - t0 > 60000) { check('dauert zu lange: Partie zu Ende', false); return; }
    let getan = false;
    for (const h of spieler) getan = (await zug(h.seite)) || getan;
    if (!getan) await new Promise((r) => setTimeout(r, 25));
  }
}

// ---------- Wer die Freundesliste nicht benutzt, ruft niemanden ----------
const tobi = await neu('Tobi'), T = tobi.seite;
await T.goto(APP_URL);
await T.waitForTimeout(400);
gleich('Tobi hat die App offen: kein einziger Aufruf für die Freundesliste, nichts in der Datenbank', [tobi.rufe, await zahl('tutto_profil')], [[], 0]);
await T.click('#freunde-knopf');
check('Freunde, noch leer: ein Satz, was das ist, und „Freunde einladen“', /Noch steht hier niemand/.test(await text(T, '#freunde-leer')) && await T.locator('#freunde-einladen').isVisible() && !(await T.locator('#freunde-rang').isVisible()) && !(await T.locator('#freunde-weg').isVisible()));

// ---------- Der Freundeslink ----------
await T.click('#freunde-einladen');
const link = (await text(T, '#einladen-link'));
check('Freunde einladen: Der Link ist die Adresse der App mit dem eigenen Zeichen', new RegExp(`^${APP_URL}#freund=[0-9a-f]{20}$`).test(link), link);
check('… und der Satz sagt, was dann passiert', /in deine Freundesliste/.test(await text(T, '#einladen-wozu')) && (await T.getAttribute('#einladen-whatsapp', 'href')).endsWith(encodeURIComponent(link)));
gleich('nur ansehen verrät noch nichts', await zahl('tutto_profil'), 0);
await tobi.ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: APP_URL.replace(/\/$/, '') });
await T.click('#einladen-kopieren');
await bis('Tobis Profil', async () => (await zahl('tutto_profil')) === 1);
check('verschickt: Jetzt kennt der Server Tobis Namen – mehr als Namen und Zahlen steht da nicht', (await D.sql('select wer, werte from tutto_profil')).rows[0].wer === 'Tobi');

// Kim hat die App noch nie offen gehabt und tippt den Link an.
const kim = await neu(''), K = kim.seite;
await K.goto(link);
await K.waitForSelector('#post-start .kachel');
gleich('Kim tippt den Link an und wird gefragt', await karten(K, 'post-start'), ['Mit Tobi befreundet sein?']);
check('das Zeichen steht nicht mehr in der Adresse', !K.url().includes('#'));
check('die Karte sagt, was man dann voneinander sieht', /gegenseitig eure Siege und wer gerade da ist/.test(await text(K, '#post-start')) && await passt(K));
await K.click('#post-start .knopf.haupt');
check('ohne Namen fragt die App erst danach', /Namen/.test(await text(K, '#start-meldung')) && await K.evaluate(() => document.activeElement.id === 'name'));
await K.fill('#name', 'Kim');
await K.press('#name', 'Enter');
await bis('Kim und Tobi', async () => (await gemerkt(K)).liste?.length === 1);
check('mit dem Namen geht das Ja von selbst hinaus', /Tobi steht jetzt in deiner Freundesliste/.test(await toast(K)) && (await karten(K, 'post-start')).length === 0 && !(await K.locator('#start-meldung').isVisible()), await toast(K));
await bis('Tobi sieht Kim', async () => (await gemerkt(T)).liste?.length === 1);
check('Tobi erfährt es ohne einen Handgriff', /Kim steht jetzt in deiner Freundesliste/.test(await toast(T)) && /Kim ist gerade da/.test(await text(T, '#freunde-knopf')), [await toast(T), await text(T, '#freunde-knopf')]);
gleich('beide stehen in der Rangliste, man selbst auch', [await listeZeigt(T), await listeZeigt(K)], [['1. Tobi (du) 0 von 0', '1. Kim 0 von 0'], ['1. Kim (du) 0 von 0', '1. Tobi 0 von 0']]);
await K.goto(link); await K.waitForTimeout(300);
check('denselben Link noch einmal: keine Frage, nur ein Satz', /Tobi steht schon in deiner Freundesliste/.test(await toast(K)) && (await karten(K, 'post-start')).length === 0, await toast(K));
await toastWeg(T); await T.goto(link); await T.waitForTimeout(300);
check('der eigene Link', /dein eigener Link/.test(await toast(T)), await toast(T));

// ---------- An den Tisch einladen, mit einem Tipp ----------
await T.click('#freunde-knopf');
await T.click('#freunde-liste .rangzeile:has-text("Kim")');
check('das Blatt eines Freundes: Name, ob er da ist, einladen', (await text(T, '#freund-h')) === 'Kim' && /gerade offen/.test(await text(T, '#freund-da')) && await T.locator('#freund-einladen').isVisible() && !(await T.locator('#freund-beide').isVisible()) && await passt(T));
await T.click('#freund-einladen');
await inLobby(T);
await K.waitForSelector('#post-start .kachel[data-was="tisch"]', { timeout: 15000 });
gleich('Kim sieht auf der Startseite, dass Tobi sie einlädt', [await karten(K, 'post-start'), await text(K, '#post-start .knopf.haupt')], [['Tobi lädt dich ein'], 'Mitspielen']);
await K.click('#post-start .knopf.haupt');
await inLobby(K);
await bis('Kim am Tisch', async () => (await T.locator('#lobby-plaetze li .wer b').count()) === 2);
gleich('ein Tipp, und Kim sitzt am Tisch; die Einladung ist erledigt', await zahl('tutto_einladung'), 0);

// Jo kommt über den Link des Tischs und ist mit niemandem befreundet.
const tischLink = await einladungsLink(T);
const jo = await neu('Jo'), J = jo.seite;
await J.goto(tischLink);
await inLobby(J);
await bis('Jo am Tisch', async () => (await T.locator('#lobby-plaetze li .wer b').count()) === 3);
await T.click('#lobby-einladen');
await T.waitForSelector('#blatt-einladen:not([hidden])');
check('am Tisch stehen die Freunde im Blatt „Freunde einladen“ obenan', /Kim sitzt mit am Tisch/.test(await text(T, '#einladen-freunde-liste')) && (await T.locator('#einladen-freunde-liste .knopf').count()) === 0, await text(T, '#einladen-freunde-liste'));
await zu(T, 'blatt-einladen');

// ---------- Eine Partie zählt auf jedem Handy einmal ----------
await T.click('#lobby-start');
for (const s of [T, K, J]) await s.waitForSelector('#s-spiel:not([hidden])');
// Jeder muss einmal selbst gewürfelt haben, bevor es ans Ende geht.
await D.ohneKleeblatt();
await bis('alle haben gewürfelt', async () => { for (const s of [T, K, J]) await zug(s); return (await Promise.all([T, K, J].map((s) => s.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('tutto.statistik') || '{}').lauf || {}).length)))).every((n) => n === 1); }, 40000);
await schnellZuEnde([tobi, kim, jo], [5950, 5950, 5950]);
const erste = await Promise.all([T, K, J].map(statistik));
check('nach der Partie steht auf jedem Handy genau eine, am Tisch zu dritt', erste.every((e) => e.length === 1 && /^t[123]\/3$/.test(e[0])), erste);
const meinRang = (s) => s.evaluate(() => [...document.querySelectorAll('#ende-rang li')].find((li) => li.querySelector('.wer').textContent === 'Du').querySelector('.rang').textContent);
gleich('… mit dem Rang, der im Ergebnis steht', erste.map((e) => `${e[0][1]}.`), await Promise.all([T, K, J].map(meinRang)));
check('… und mindestens einem Sieger', erste.some((e) => e[0] === 't1/3'), erste);
check('das Ergebnis sagt den neuen Stand der eigenen Statistik', /^Am Tisch bisher: (1 Sieg|Noch kein Sieg) in 1 Partie$/.test(await text(T, '#ende-statistik')), await text(T, '#ende-statistik'));

// ---------- Fragen, wer noch nicht in der Liste steht ----------
check('Jo steht noch nicht in Tobis Liste, Kim schon', /^Jo steht noch nicht in deiner Freundesliste/.test(await text(T, '#ende-freund')) && await passt(T), await text(T, '#ende-freund'));
await T.click('#ende-freund-knopf');
check('gefragt', /Jo ist gefragt/.test(await toast(T)) && !(await T.locator('#ende-freund').isVisible()), await toast(T));
await J.waitForSelector('#post-ende .kachel', { timeout: 15000 });
gleich('Jo sieht die Frage gleich im Ergebnis', await karten(J, 'post-ende'), ['Mit Tobi befreundet sein?']);
// Er tippt Ja, während sein Handy gerade nachsieht – da weiß der Server noch nichts von ihm, nicht einmal den Namen.
let weiter;
jo.leitung.halt = new Promise((r) => { weiter = r; });
await bis('Jos Handy sieht gerade nach', () => jo.leitung.haengt);
await J.click('#post-ende .knopf.haupt');
jo.leitung.halt = null; weiter();
await bis('Tobi und Jo', async () => (await gemerkt(T)).liste?.length === 2 && (await gemerkt(J)).liste?.length === 1);
gleich('Jo hat Ja gesagt: beide haben sich, mit den Zahlen vom anderen Handy', [(await gemerkt(J)).liste.map((f) => [f.wer, f.werte.p]), (await gemerkt(T)).liste.map((f) => [f.wer, f.werte.p]).sort()], [[['Tobi', 1]], [['Jo', 1], ['Kim', 1]]]);
// Kim fragt Jo, und Jo möchte nicht.
await K.click('#ende-freund-knopf');
await J.waitForSelector('#post-ende .kachel', { timeout: 15000 });
await J.click('#post-ende .knopf:not(.haupt)');
await bis('Nein ist beim Server', async () => (await zahl('tutto_freund', 'where nein is not null')) === 1);
await K.waitForTimeout(800);
check('ein Nein erfährt der andere nicht: Bei Kim steht weiter „Gefragt“, ohne Meldung', (await gemerkt(K)).gefragt.length === 1 && !/nicht|abgelehnt/i.test(await toast(K)), await toast(K));

// ---------- Nichts doppelt: neu laden, und ein verpasster Schluss ----------
await K.reload(); await K.waitForSelector('#blatt-ende:not([hidden])', { timeout: 15000 });
gleich('neu geladen, das Ergebnis liegt noch da: Es bleibt bei einer Partie', (await statistik(K)).length, 1);
for (const s of [T, K, J]) if (await s.locator('#blatt-ende').isVisible()) await zu(s, 'blatt-ende');
await T.click('#warte-knopf'); await T.click('#ende-neu');
await bis('nächste Partie', async () => (await K.locator('#ansage').innerText()).includes('Runde 1') && (await J.locator('#ansage').innerText()).includes('Runde 1'));
await D.ohneKleeblatt();
await bis('alle haben wieder gewürfelt', async () => { for (const s of [T, K, J]) await zug(s); return (await Promise.all([T, K, J].map((s) => s.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('tutto.statistik')).lauf).length)))).every((n) => n === 1); }, 40000);
// Jo verliert das Netz, für ihn würfelt ein Bot; die Partie geht ohne ihn zu Ende, und Tobi startet gleich die nächste.
jo.netz.an = false;
await D.sql("update tutto_tisch set version = version + 1, stand = jsonb_set(stand, '{plaetze,2,auto}', 'true') where stand ->> 'phase' = 'spiel'");
await schnellZuEnde([tobi, kim], [5950, 5950, 0], [tobi, kim]);
await T.click('#ende-neu');
await bis('dritte Partie', async () => (await D.sql("select stand ->> 'partie' as p from tutto_tisch")).rows[0].p === '3');
gleich('Jo weiß noch nichts davon', (await statistik(J)).length, 1);
jo.netz.an = true;
await bis('Jo zählt nach', async () => (await statistik(J)).length === 2);
const zweite = await statistik(J);
check('zurück am Tisch läuft schon die nächste – die verpasste Partie zählt trotzdem, einmal', zweite.length === 2 && /^t[23]\/3$/.test(zweite[1]), zweite);
gleich('auf den anderen Handys auch zwei', (await Promise.all([T, K].map(statistik))).map((e) => e.length), [2, 2]);

// ---------- Die Rangliste rechnet mit ----------
await bis('Tobi sieht die Zahlen der anderen', async () => (await gemerkt(T)).liste.every((f) => f.werte.p === 2));
await T.click('#menue-knopf'); await T.click('#menue-start'); await T.waitForSelector('#s-start:not([hidden])');
const siege = Object.fromEntries((await Promise.all([[T, 'Tobi (du)'], [K, 'Kim'], [J, 'Jo']].map(async ([s, n]) => [n, (await statistik(s)).filter((e) => e.startsWith('t1')).length]))));
const rang = await listeZeigt(T);
check('Rangliste nach Siegen, jeder mit seinem Stand', rang.length === 3 && rang.every((z, i) => { const [, p, n, s] = z.match(/^(\d)\. (.+) (\d+) von 2$/) || []; return siege[n] === Number(s) && (i === 0 || Number(rang[i - 1].match(/ (\d+) von/)[1]) >= Number(s)) && Number(p) >= 1; }), [rang, siege]);
check('die Startseite nennt die eigenen Siege', /in 2 Partien$/.test(await text(T, '#statistik-knopf-klein')), await text(T, '#statistik-knopf-klein'));
await T.click('#freunde-knopf');
await T.click('#freunde-liste .rangzeile:has-text("Jo")');
const beide = await T.evaluate(() => [...document.querySelectorAll('#freund-beide-zahlen > div')].map((d) => d.innerText.replace(/\s+/g, ' ')));
check('„Ihr beide“: wie oft wer vorn lag, aus den gemeinsamen Partien', beide.length === 3 && /^\d mal lagst du vorn$/.test(beide[0]) && /^\d mal lag Jo vorn$/.test(beide[1]) && beide[2] === '2 Partien zusammen' && await passt(T), beide);
await zu(T, 'blatt-freund');
await T.click('#statistik-knopf');
check('Statistik: Siege, letzte Partien mit Namen, wer öfter vorn lag', /in 2 Partien/.test(await text(T, '#statistik-bilanz')) && (await T.locator('#statistik-letzte-liste li').count()) === 2 && /gegen Kim und Jo|gegen Jo und Kim/.test(await text(T, '#statistik-letzte-liste')) && /Du und Kim/.test(await text(T, '#statistik-gegen-liste')) && await passt(T), await text(T, '#blatt-statistik'));
await T.click('#blatt-statistik [data-art="b"]');
check('gegen Bots steht getrennt davon', /noch keine Partie zu Ende/.test(await text(T, '#statistik-leer')) && !(await T.locator('#statistik-bilanz').isVisible()));
await zu(T, 'blatt-statistik');

// ---------- Mitten im Spiel gegen Bots kommt eine Einladung ----------
await K.click('#menue-knopf'); await K.click('#menue-verlassen').catch(() => {});
await bis('Kim auf der Startseite', async () => { if (await K.locator('#verlassen-ja').isVisible().catch(() => false)) await K.click('#verlassen-ja'); return K.locator('#s-start').isVisible(); });
await gegenBots(K, { stufe: 'leicht', bots: 1 });
await T.click('#freunde-knopf'); await T.click('#freunde-liste .rangzeile:has-text("Kim")'); await T.click('#freund-einladen');
await inLobby(T);
await K.waitForSelector('#spiel-post:not([hidden])', { timeout: 15000 });
gleich('Kim spielt gegen einen Bot: Die Einladung steht als Zeile da und unterbricht nichts', [await text(K, '#spiel-post-text'), await K.locator('#s-spiel').isVisible()], ['Tobi lädt dich an den Tisch ein.', true]);
await K.click('#spiel-post-knopf');
await inLobby(K);
check('Hingehen führt an den Tisch, das Spiel gegen den Bot bleibt liegen', await K.evaluate(() => JSON.parse(localStorage.getItem('tutto.training')).stand.phase === 'spiel'));

// ---------- Ohne Netz ----------
const lea = await neu('Lea'), L = lea.seite;
await L.goto(APP_URL);
lea.netz.an = false;
await L.goto(link); await L.waitForTimeout(400);
check('ein Freundeslink ohne Netz: Er bleibt gemerkt, und die App sagt es', /Keine Verbindung/.test(await toast(L)) && (await gemerkt(L)).link.z === link.split('=')[1] && (await karten(L, 'post-start')).length === 0, await toast(L));
await L.reload();
lea.netz.an = true;
await L.evaluate(() => window.dispatchEvent(new Event('online')));
await L.waitForSelector('#post-start .kachel');
gleich('… mit Netz kommt die Frage von selbst, auch nach dem Neuladen', await karten(L, 'post-start'), ['Mit Tobi befreundet sein?']);
lea.netz.an = false;
await L.click('#post-start .knopf.haupt');
await L.waitForTimeout(300);
await L.click('#freunde-knopf');
check('Ja ohne Netz: steht da als „wartet auf Internet“', await L.locator('#freunde-wartet').isVisible() && await zahl('tutto_profil', "where wer = 'Lea'") === 0);
await zu(L, 'blatt-freunde');
// Das Gemeinste: Der Server hat gearbeitet, aber keine Antwort kommt an.
lea.netz.an = true; lea.netz.verlust = true;
await L.evaluate(() => window.dispatchEvent(new Event('online')));
await bis('Leas Ja beim Server', async () => { if ((await zahl('tutto_profil', "where wer = 'Lea'")) === 1) { lea.netz.verlust = false; return true; } return false; });
await L.evaluate(() => window.dispatchEvent(new Event('online')));
await bis('Lea und Tobi', async () => (await gemerkt(L)).liste?.length === 1);
gleich('… und kommt genau einmal an, auch wenn Antworten verloren gehen', [(await gemerkt(L)).liste.map((f) => f.wer), (await gemerkt(L)).link, await zahl('tutto_freund', `where seit is not null and '${(await gemerkt(L)).liste[0].nr}' in (a, b)`)], [['Tobi'], null, 3]);
// Entfernen ohne Netz: hier gleich weg, beim anderen, sobald Netz da ist.
lea.netz.an = false;
await L.click('#freunde-knopf'); await L.click('#freunde-liste .rangzeile:has-text("Tobi")');
await L.click('#freund-weg'); await L.click('#freund-weg-ja');
check('entfernen ohne Netz: hier sofort weg', await L.locator('#freunde-leer').isVisible() || !(await L.locator('#freunde-rang').isVisible()));
await zu(L, 'blatt-freunde');
await bis('Tobi hat Lea', async () => (await gemerkt(T)).liste.some((f) => f.wer === 'Lea'));
lea.netz.an = true;
await L.evaluate(() => window.dispatchEvent(new Event('online')));
await bis('Lea ist auch bei Tobi weg', async () => !(await gemerkt(T)).liste.some((f) => f.wer === 'Lea'));
gleich('… und sagt es dem anderen nicht mit einer Meldung', /Lea/.test(await toast(T)) && !/steht jetzt/.test(await toast(T)), false);

// ---------- Der Link kommt an, bevor das Handy des anderen wieder Netz hatte ----------
const mia = await neu('Mia'), M = mia.seite;
await M.goto(APP_URL); mia.netz.an = false;
await M.click('#einladen-knopf');
const miasLink = await text(M, '#einladen-link');
await mia.ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: APP_URL.replace(/\/$/, '') });
await M.click('#einladen-kopieren');
await toastWeg(L); await L.goto(miasLink); await L.waitForTimeout(500);
check('der Server kennt den Link noch nicht: Die App sagt es und sieht weiter nach', /weiß ich noch nicht/.test(await toast(L)) && (await gemerkt(L)).link.z === miasLink.split('=')[1], await toast(L));
mia.netz.an = true;
await M.evaluate(() => window.dispatchEvent(new Event('online')));
await L.waitForSelector('#post-start .kachel', { timeout: 15000 });
gleich('… sobald er ihn kennt, steht die Frage da', await karten(L, 'post-start'), ['Mit Mia befreundet sein?']);
await L.click('#post-start .knopf:not(.haupt)');
gleich('Nein zu einem Link: Es bleibt nichts davon übrig', [await karten(L, 'post-start'), (await gemerkt(L)).link], [[], null]);

// ---------- Namen sind fremde Eingabe ----------
const boese = await neu('<img src=x>'), B = boese.seite;
await B.goto(link); await B.waitForSelector('#post-start .kachel'); await B.click('#post-start .knopf.haupt');
await bis('der mit dem komischen Namen', async () => (await gemerkt(T)).liste.some((f) => f.wer.startsWith('<img')));
if (await T.locator('#s-lobby').isVisible()) { await T.click('#lobby-zurueck'); await T.waitForSelector('#s-start:not([hidden])'); }
await T.click('#freunde-knopf');
check('ein Name mit Spitzklammern bleibt Text', (await rangliste(T)).some((z) => z.includes('<img src=x>')) && (await T.locator('#blatt-freunde img').count()) === 0);

// ---------- Freundesliste löschen ----------
await T.click('#freunde-weg'); await T.click('#freunde-weg-ja');
check('gelöscht: Die Liste ist leer, die Statistik bleibt', await T.locator('#freunde-leer').isVisible() && (await statistik(T)).length === 2);
await zu(T, 'blatt-freunde');
await bis('Tobi ist beim Server weg', async () => (await zahl('tutto_profil', "where wer = 'Tobi'")) === 0);
await bis('und bei den anderen', async () => !(await gemerkt(K)).liste.some((f) => f.wer === 'Tobi'));
await T.click('#einladen-knopf');
check('danach gilt ein neuer Link', /#freund=[0-9a-f]{20}$/.test(await text(T, '#einladen-link')) && (await text(T, '#einladen-link')) !== link);
await zu(T, 'blatt-einladen');
await T.click('#statistik-knopf'); await T.click('#statistik-null'); await T.click('#statistik-null-ja');
gleich('Statistik zurücksetzen', [(await statistik(T)).length, await T.locator('#statistik-bilanz').isVisible()], [0, false]);
await zu(T, 'blatt-statistik');

// ---------- Schmale Handys, lange Namen ----------
{
  const eng = await neu('Maximiliane-Xx', { breite: 320 }), E = eng.seite;
  await E.goto(APP_URL);
  await E.evaluate(() => {
    const f = (nr, wer, s) => ({ nr: nr.repeat(24), wer, werte: { p: 1234, s, stand: 12350, zug: 9950, tutto: 1111, serie: 12, laengste: 33, bp: 0, bs: 0, zuletzt: [1, 2, 3, 4, 5, 6, 1, 1, 2, 1] }, da: true, spielt: true });
    localStorage.setItem('tutto.freunde', JSON.stringify({ ...JSON.parse(localStorage.getItem('tutto.freunde')), an: true, um: Date.now(), liste: [f('a', 'Wilhelmine-Mar', 1200), f('b', 'Jo', 3)], anfragen: [{ nr: 'c'.repeat(24), wer: 'Friederike-Lot' }] }));
    const partien = [1, 3, 2, 6, 5, 4, 1, 1, 2, 1].map((r, i) => ({ k: `t|x|${i}`, z: 1798700000 + i * 60, a: i % 3 ? 't' : 'b', n: 6, r, p: 12350, zug: 9950, tt: 30, ...(i % 3 ? { m: [['pw', 2], ['pj', 3], ['pk', 4]] } : { st: 'schwer' }) }));
    localStorage.setItem('tutto.statistik', JSON.stringify({ basis: {}, partien, leute: { pw: { n: 'Wilhelmine-Mar', f: 'a'.repeat(24) }, pj: { n: 'Jo', f: '' }, pk: { n: 'Karl-Friedrich', f: 'd'.repeat(24) } }, lauf: {} }));
  });
  eng.netz.an = false;                                  // sonst käme der leere Blick des Servers dazwischen
  await E.reload();
  const breit = {};
  breit.start = await passt(E);
  for (const [knopf, blatt] of [['#freunde-knopf', 'blatt-freunde'], ['#statistik-knopf', 'blatt-statistik']]) { await E.click(knopf); breit[blatt] = await passt(E); await zu(E, blatt); }
  await E.click('#freunde-knopf'); await E.click('#freunde-liste .rangzeile:has-text("Wilhelmine")'); breit['blatt-freund'] = await passt(E); await zu(E, 'blatt-freund');
  gleich('320 Pixel breit, lange Namen, große Zahlen: Nichts ragt über den Rand', breit, { start: true, 'blatt-freunde': true, 'blatt-statistik': true, 'blatt-freund': true });
}

gleich('kein Fehler in einer der Seiten', alle.map((h) => h.fehler).flat().slice(0, 5), []);
await browser.close();
server.close();
await D.zu();
fertig('Freundesliste und Statistik im Browser');
