/*
 * „Freunde einladen“ (Tobi, 30.12.2026: „Lass mal in die app noch ne Knopf einbauen "Einen Freund einladen" oder
 * so mit dem sie ihre Freunde per WhatsApp einladen können“) – im Browser.
 *
 * Von der Startseite geht die Adresse der App hinaus, vom Tisch der Link dieses Tischs. Geprüft wird, was in
 * WhatsApp ankäme (der Text im Link wa.me/?text=…), dass ein Freund mit genau diesem Text an den Tisch kommt,
 * und die beiden anderen Wege: das Teilen-Menü des Handys und Kopieren. WhatsApp selbst gibt es im Test nicht –
 * wa.me beantwortet der Test. Wer Tutto noch nicht kennt, kann in der Lobby das Tutorial spielen; der Tisch
 * läuft so lange weiter.
 */
import { check, gleich, fertig } from './pruefen.mjs';
import { starteBrowser, starteServer, handy, APP_URL, text, UA } from './browser.mjs';
import { neueDatenbank } from './datenbank.mjs';
import { SCHRITTE } from '../js/tutorial.js';

const D = await neueDatenbank();
const server = await starteServer();
const browser = await starteBrowser();
const plaetze = (seite) => seite.evaluate(() => [...document.querySelectorAll('#lobby-plaetze li .wer b')].map((b) => b.textContent));
const sitzt = (seite, name) => seite.waitForFunction((n) => [...document.querySelectorAll('#lobby-plaetze li .wer b')].some((b) => b.textContent === n), name, { timeout: 15000 });
/** Was in WhatsApp stünde: Adresse und Text aus dem Link des grünen Knopfs. */
async function whatsapp(seite) {
  const k = seite.locator('#einladen-whatsapp');
  const url = new URL(await k.getAttribute('href'));
  return { wohin: url.origin + url.pathname, nachricht: url.searchParams.get('text'), nurText: [...url.searchParams.keys()].join() === 'text', ziel: await k.getAttribute('target'), rel: await k.getAttribute('rel') };
}
const nachrichtImBlatt = async (seite) => `${await text(seite, '#einladen-text')} ${await text(seite, '#einladen-link')}`;

const tobi = await handy(browser, { datenbank: D, ua: UA.android });
const T = tobi.seite;
await tobi.ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(APP_URL).origin });
const gerufen = [];
await tobi.ctx.route('https://wa.me/**', (r) => { gerufen.push(r.request().url()); return r.fulfill({ status: 200, contentType: 'text/html', body: 'WhatsApp' }); });

// ---------- Von der Startseite: die App weitergeben ----------
await T.goto(`${APP_URL}?quelle=test`);
await T.click('#einladen-knopf');
await T.waitForSelector('#blatt-einladen:not([hidden])');
let w = await whatsapp(T);
gleich('Startseite: WhatsApp bekommt genau die Nachricht, die im Blatt steht', w.nachricht, await nachrichtImBlatt(T));
check('… mit der Adresse der App, ohne alles dahinter', w.nachricht.endsWith(` ${APP_URL}`) && /Tutto/.test(w.nachricht) && !/tisch=|quelle/.test(w.nachricht), w.nachricht);
check('der Link geht zu wa.me, ohne Telefonnummer: Den Freund sucht man in WhatsApp aus', w.wohin === 'https://wa.me/' && w.nurText && w.ziel === '_blank' && /noopener/.test(w.rel), w);
check('wer gleich zusammen spielen will, kann von hier einen Tisch aufmachen', await T.locator('#einladen-tisch').isVisible());
const [fenster] = await Promise.all([tobi.ctx.waitForEvent('page'), T.click('#einladen-whatsapp')]);
await fenster.waitForLoadState();
check('der grüne Knopf öffnet WhatsApp mit dem fertigen Text', gerufen.length === 1 && new URL(gerufen[0]).searchParams.get('text') === w.nachricht, gerufen);
await fenster.close();
await T.waitForFunction(() => document.getElementById('schleier').hidden, null, { timeout: 5000 });
check('danach ist das Blatt zu, die App steht noch da', await T.locator('#s-start').isVisible());

// ---------- „Tisch aufmachen und einladen“: ein Tipp, und der Link an den Tisch liegt bereit ----------
await T.click('#einladen-knopf');
await T.click('#einladen-tisch');
check('ohne Namen fragt die App erst danach', await T.locator('#s-start').isVisible() && !(await T.locator('#blatt-einladen').isVisible()) && /Namen/.test(await text(T, '#start-meldung')) && await T.evaluate(() => document.activeElement.id === 'name'));
await T.fill('#name', 'Tobi');
await T.click('#einladen-knopf');
await T.click('#einladen-tisch');
await T.waitForSelector('#s-lobby:not([hidden])');
await T.waitForSelector('#blatt-einladen:not([hidden])');
check('mit Namen: Der Tisch ist offen, und das Blatt zeigt gleich seinen Link', /#tisch=/.test((await whatsapp(T)).nachricht) && !(await T.locator('#einladen-gleich').isVisible()));
await T.click('#blatt-einladen [data-zu]');
await sitzt(T, 'Tobi');

// ---------- Vom Tisch: der Link dieses Tischs ----------
await T.click('#lobby-einladen');
await T.waitForSelector('#blatt-einladen:not([hidden])');
w = await whatsapp(T);
gleich('Lobby: Auch hier steht im Blatt genau, was hinausgeht', w.nachricht, await nachrichtImBlatt(T));
check('… mit dem Link an diesen Tisch', /#tisch=[a-z2-9]{4}-[a-z2-9]{4}-[a-z2-9]{4}$/.test(w.nachricht) && /sitzt gleich mit an diesem Tisch/.test(await text(T, '#einladen-wozu')), w.nachricht);
check('das Blatt ragt nicht über den Rand', await T.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
const ausWhatsApp = w.nachricht.match(/https?:\/\/\S+/)[0];

// Kopieren: genau der Link, eine kurze Meldung, das Blatt geht zu.
await T.click('#einladen-kopieren');
await T.waitForSelector('#toast:not([hidden])');
gleich('„Link kopieren“ legt den Link in die Zwischenablage', await T.evaluate(() => navigator.clipboard.readText()), ausWhatsApp);
check('… sagt es und schließt das Blatt', /Link kopiert/.test(await text(T, '#toast')) && !(await T.locator('#blatt-einladen').isVisible()));

// Ein Freund tippt in WhatsApp auf den Link, trägt seinen Namen ein und sitzt am Tisch.
const kim = await handy(browser, { datenbank: D, ua: UA.iphone });
const K = kim.seite;
await K.goto(ausWhatsApp);
await K.waitForSelector('#start-zurueck:not([hidden])');
check('der Freund wird begrüßt und nur nach seinem Namen gefragt – das Tutorial drängt sich nicht dazwischen', /eingeladen/.test(await text(K, '#start-zurueck-titel')) && await K.locator('#name').isVisible() && !(await K.locator('#start-neu').isVisible()));
check('… und kann sich nicht vertippen: Das Namensfeld steht direkt über „An den Tisch“, „Tisch aufmachen“ ist weg', await K.evaluate(() => document.getElementById('start-zurueck').contains(document.getElementById('name'))) && !(await K.locator('#tisch-neu').isVisible()));
await K.click('#start-zurueck-knopf');
check('ohne Namen: ein Satz, direkt bei der Einladung', /Namen/.test(await text(K, '#start-zurueck #start-meldung')));
await K.click('#start-vergessen');
check('„Nicht jetzt“: die normale Startseite, mit dem Namensfeld an seinem Platz', !(await K.locator('#start-zurueck').isVisible()) && await K.locator('#tisch-neu').isVisible() && await K.evaluate(() => document.getElementById('start-zusammen').contains(document.getElementById('name'))) && await K.locator('#start-neu').isVisible());
await K.evaluate((l) => { location.href = l; }, ausWhatsApp);
await K.waitForSelector('#start-zurueck:not([hidden])');
await K.fill('#name', 'Kim');
await K.press('#name', 'Enter');
await sitzt(K, 'Kim');
await sitzt(T, 'Kim');
gleich('Kim sitzt am Tisch', await plaetze(T), ['Tobi', 'Kim']);
await K.click('#lobby-einladen');
await K.waitForSelector('#blatt-einladen:not([hidden])');
check('auch Gäste dürfen weiter einladen, mit demselben Link', (await whatsapp(K)).nachricht.endsWith(ausWhatsApp));
await K.click('#blatt-einladen [data-zu]');

// ---------- Kim kennt Tutto noch nicht: das Tutorial beim Warten ----------
const kimDa = () => T.evaluate(() => [...document.querySelectorAll('#lobby-plaetze li')].find((li) => li.querySelector('.wer b')?.textContent === 'Kim')?.dataset.weg === 'false');
const bereit = (seite, titel) => seite.waitForFunction((t) => document.getElementById('tutor-titel').textContent === t && !document.getElementById('tutor').classList.contains('wartet'), titel, { timeout: 15000 });
async function macheSchritt(seite, st) {
  await bereit(seite, st.titel);
  if (st.art === 'wahl') {
    const fehlt = seite.locator('#wurf .w.zeig');
    while (await fehlt.count()) await fehlt.first().click();
    await seite.click(st.aktion === 'stopp' ? '#k-links' : '#k-rechts');
  } else await seite.click('#k-rechts');
}
check('die Lobby fragt, ob Tutto neu ist – auch den Gastgeber, der noch nie gespielt hat', await K.locator('#lobby-neu').isVisible() && /holt dich die App zurück/.test(await text(K, '#lobby-neu-text')) && /Dein Tisch bleibt so lange offen/.test(await text(T, '#lobby-neu-text')));
await K.click('#lobby-neu-knopf');
await macheSchritt(K, SCHRITTE[0]);
await bereit(K, SCHRITTE[1].titel);
// Das Lebenszeichen am Tisch kommt weiter an: Älter machen, und es wird von selbst wieder frisch. Erst wenn der
// Server es so sieht (und Tobis Handy danach noch einmal nachgesehen hat), zählt, was in Tobis Lobby steht.
await D.sql("update tutto_da set zuletzt = now() - interval '90 seconds'");
const frisch = async () => (await D.sql("select count(*)::int as n from tutto_da where zuletzt > now() - interval '20 seconds'")).rows[0].n;
for (let i = 0; i < 300 && await frisch() < 2; i++) await T.waitForTimeout(50);
await T.waitForTimeout(300);
await T.waitForFunction(() => [...document.querySelectorAll('#lobby-plaetze li')].filter((li) => li.dataset.weg === 'false').length === 2, null, { timeout: 15000 });
check('während Kim übt, sitzt sie für die anderen weiter am Tisch', await kimDa() && await K.locator('#tutor').isVisible());
await K.goBack();
await K.waitForSelector('#s-lobby:not([hidden])');
check('die Zurück-Taste führt aus dem Tutorial in die Lobby, nicht zur Startseite; gefragt wird nicht noch einmal', !(await K.locator('#lobby-neu').isVisible()) && (await plaetze(K)).join() === 'Tobi,Kim');
await K.goBack();
await K.waitForSelector('#s-start:not([hidden])');
check('… und noch einmal Zurück zur Startseite, der Tisch bleibt gemerkt', await K.locator('#start-zurueck').isVisible());
await K.evaluate(() => localStorage.removeItem('tutto.tutorial'));
await K.click('#start-zurueck-knopf');
await K.waitForSelector('#lobby-neu:not([hidden])');
await K.click('#lobby-neu-knopf');
for (const st of SCHRITTE.slice(0, -1)) await macheSchritt(K, st);
await bereit(K, SCHRITTE.at(-1).titel);
check('durchgespielt: ein Knopf, zurück an den Tisch', (await text(K, '#k-rechts')) === 'Zurück an den Tisch dort wartet deine Runde' && !(await K.locator('#k-links').isVisible()));
await K.click('#k-rechts');
await K.waitForSelector('#s-lobby:not([hidden])');
check('wieder in der Lobby, das Tutorial ist als geschafft gemerkt', (await plaetze(K)).join() === 'Tobi,Kim' && await K.evaluate(() => localStorage.getItem('tutto.tutorial') === '"fertig"') && !(await K.locator('#lobby-neu').isVisible()));

// ---------- „Anders teilen“: das Teilen-Menü des Handys ----------
check('ohne Teilen-Menü kein Knopf dafür', !(await T.evaluate(() => !!navigator.share)) && await T.evaluate(() => document.getElementById('einladen-teilen').hidden));
const teilen = (wie) => T.evaluate((art) => {
  window.__geteilt = null;
  navigator.share = (d) => {
    window.__geteilt = d;
    if (art === 'ok') return Promise.resolve();
    return Promise.reject(Object.assign(new Error(art), { name: art }));
  };
}, wie);
const geteilt = () => T.evaluate(() => window.__geteilt);
const toastText = () => T.evaluate(() => { const t = document.getElementById('toast'); return t.hidden ? '' : t.textContent; });
await T.evaluate(() => { document.getElementById('toast').hidden = true; });
await teilen('AbortError');
await T.click('#lobby-einladen');
await T.click('#einladen-teilen');
await T.waitForFunction(() => window.__geteilt);
const g = await geteilt();
check('das Teilen-Menü bekommt Text und Link getrennt', g.url === ausWhatsApp && w.nachricht === `${g.text} ${g.url}` && g.title === 'Tutto', g);
await T.waitForTimeout(60);
check('abgebrochen: keine Meldung, das Blatt bleibt offen', (await toastText()) === '' && await T.locator('#blatt-einladen').isVisible());
await teilen('NotAllowedError');
await T.click('#einladen-teilen');
await T.waitForFunction(() => !document.getElementById('toast').hidden);
check('geht das Teilen nicht: ein Satz, was stattdessen geht', /Link kopieren/.test(await toastText()));
await teilen('ok');
await T.click('#einladen-teilen');
await T.waitForFunction(() => document.getElementById('schleier').hidden);
check('geteilt: Das Blatt ist zu', !(await T.locator('#blatt-einladen').isVisible()));

// ---------- Mitten in der Partie, und ohne Netz ----------
// Startet Tobi, während Kim gerade im Tutorial ist, holt die App sie an den Tisch.
await K.evaluate(() => localStorage.removeItem('tutto.tutorial'));
await K.reload();
await K.waitForSelector('#lobby-neu:not([hidden])');
await K.click('#lobby-neu-knopf');
await macheSchritt(K, SCHRITTE[0]);
await T.click('#lobby-start');
await T.waitForSelector('#s-spiel:not([hidden])');
await K.waitForFunction(() => document.getElementById('tutor').hidden && !document.getElementById('s-spiel').hidden && [...document.querySelectorAll('#tafel .n')].map((n) => n.textContent).join() === 'Tobi,Du', null, { timeout: 15000 });
check('die Partie beginnt: Kim ist sofort am Tisch, mit Kopfzeile und einer kurzen Meldung', /Es geht los/.test(await text(K, '#toast')) && await K.locator('#spielkopf').isVisible() && await K.locator('#menue-knopf').isVisible());
await K.reload();
await K.waitForFunction(() => document.querySelectorAll('#tafel .spieler').length === 2);
check('neu geladen: weiter am Tisch', !(await K.locator('#tutor').isVisible()));
await T.click('#menue-knopf');
await T.click('#menue-einladen');
await T.waitForSelector('#blatt-einladen:not([hidden])');
check('aus der Partie heraus: derselbe Link (wer jetzt kommt, schaut zu oder steigt für einen Bot ein)', (await whatsapp(T)).nachricht.endsWith(ausWhatsApp) && !(await T.locator('#blatt-menue').isVisible()));
await T.click('#blatt-einladen [data-zu]');
tobi.netz.an = false;
await T.waitForFunction(() => /Keine Verbindung/.test(document.getElementById('spiel-band-text').textContent), null, { timeout: 15000 });
await T.evaluate(() => navigator.clipboard.writeText('leer'));
await T.click('#menue-knopf');
await T.click('#menue-einladen');
await T.click('#einladen-kopieren');
await T.waitForFunction(() => document.getElementById('schleier').hidden);
gleich('ohne Netz: Der Link lässt sich trotzdem kopieren', await T.evaluate(() => navigator.clipboard.readText()), ausWhatsApp);

// ---------- Die Einladung kommt an, aber gerade ist kein Netz da ----------
const jo = await handy(browser, { datenbank: D, ua: UA.android });
const J = jo.seite;
await J.goto(APP_URL);
await J.fill('#name', 'Jo');
jo.netz.an = false;
await J.evaluate((l) => { location.href = l; }, ausWhatsApp);
await J.waitForSelector('#start-meldung:not([hidden])');
check('ohne Netz: Die Einladung ist vorgemerkt und steht auf der Startseite', /Sobald du Internet hast, geht es von selbst an den Tisch/.test(await text(J, '#start-meldung')) && (await text(J, '#start-zurueck-titel')) === 'Deine Einladung wartet' && (await text(J, '#start-zurueck-knopf')) === 'An den Tisch');
await J.reload();
check('… auch nach dem Neuladen', (await text(J, '#start-zurueck-titel')) === 'Deine Einladung wartet' && /Sobald du Internet hast/.test(await text(J, '#start-zurueck-text')));
await J.click('#bots-knopf');
jo.netz.an = true;
await J.waitForTimeout(500);
check('mit Netz, aber gerade ist ein Blatt offen: Es reißt niemanden weg', await J.locator('#blatt-bots').isVisible() && await J.locator('#s-start').isVisible());
await J.click('#blatt-bots [data-zu]');
await J.waitForSelector('#s-spiel:not([hidden])', { timeout: 15000 });
check('danach geht es von selbst an den Tisch (die Partie läuft schon: Jo schaut zu)', /Du schaust zu/.test(await text(J, '#spiel-band')) && await J.evaluate(() => !JSON.parse(localStorage.getItem('tutto.tisch')).offen));
await J.click('#menue-knopf');
await J.click('#menue-start');
jo.netz.an = false;
await J.click('#start-zurueck-knopf');
await J.waitForSelector('#start-meldung:not([hidden])');
await J.click('#start-vergessen');
jo.netz.an = true;
await J.waitForTimeout(500);
check('„Vergessen“ gilt auch fürs Vormerken: kein Tisch mehr, und nichts geht von selbst los', await J.locator('#s-start').isVisible() && !(await J.locator('#start-zurueck').isVisible()) && await J.evaluate(() => localStorage.getItem('tutto.tisch') === null));

// Eine alte Einladung führt niemanden mehr von selbst an den Tisch, nur noch auf einen Tipp.
await J.evaluate((l) => localStorage.setItem('tutto.tisch', JSON.stringify({ code: l.split('=')[1], offen: true, z: Date.now() - 4 * 3600000 })), ausWhatsApp);
await J.reload();
await J.waitForTimeout(600);
check('nach drei Stunden: Die Einladung steht da, aber es geht nicht mehr von selbst los', await J.locator('#s-start').isVisible() && /wenn du noch mitspielen möchtest/.test(await text(J, '#start-zurueck-text')), await text(J, '#start-zurueck-text'));
await J.click('#start-zurueck-knopf');
await J.waitForSelector('#s-spiel:not([hidden])', { timeout: 15000 });

for (const [name, h] of [['Tobi', tobi], ['Kim', kim], ['Jo', jo]]) check(`kein Fehler in der Seite (${name})`, h.fehler.length === 0, h.fehler.slice(0, 3));

await browser.close();
server.close();
await D.zu();
fertig('Freunde einladen');
