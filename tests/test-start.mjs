/*
 * Die Startseite als App: Der Name wird einmal eingetragen und bleibt (Tobi, 30.12.2026: „Wenn man einmal nen
 * Namen ausgewählt hat soll sich die app den natürlich merken“), und die Seite bietet an, sich als App
 * installieren zu lassen („es soll Sone richtige app sein die man sich aufs Handy lädt“). Dazu, was die
 * Startseite sonst noch anbietet: „Neu bei Tutto?“, der Becher mit den sechs Würfeln, und der Kurzbefehl am
 * App-Symbol, der gleich zum Spiel gegen Bots führt.
 *
 * Den Dialog des Browsers gibt es im Test nicht – das Ereignis beforeinstallprompt wird nachgestellt.
 */
import { check, gleich, fertig } from './pruefen.mjs';
import { starteBrowser, starteServer, handy, APP_URL, text, UA, imTraining, einladungsLink } from './browser.mjs';
import { neueDatenbank } from './datenbank.mjs';
import { auswahlen } from '../js/logik.js';

const D = await neueDatenbank();
const server = await starteServer();
const browser = await starteBrowser();
const sichtbar = (seite, sel) => seite.locator(sel).isVisible();
const gemerkt = (seite, key) => seite.evaluate((k) => { const t = localStorage.getItem(k); return t ? JSON.parse(t) : null; }, key);
const inLobby = (seite) => seite.waitForSelector('#s-lobby:not([hidden])', { timeout: 15000 });
const plaetze = (seite) => seite.evaluate(() => [...document.querySelectorAll('#lobby-plaetze li .wer b')].map((b) => b.textContent));
/** Die Lobby steht einen Augenblick, bevor der eigene Platz vom Server zurück ist – darauf warten. */
const sitztAmTisch = (seite, name) => seite.waitForFunction((n) => [...document.querySelectorAll('#lobby-plaetze li .wer b')].some((b) => b.textContent === n), name, { timeout: 15000 });
/** Der Browser meldet, dass er die App installieren kann. antwort: was der Mensch in seinem Dialog wählt. */
const browserBietetAn = (seite, antwort) => seite.evaluate((outcome) => {
  const ev = new Event('beforeinstallprompt', { cancelable: true });
  window.__frage = { gefragt: 0, verhindert: false };
  ev.prompt = () => { window.__frage.gefragt++; return Promise.resolve({ outcome }); };
  ev.userChoice = Promise.resolve({ outcome, platform: 'web' });
  window.dispatchEvent(ev);
  window.__frage.verhindert = ev.defaultPrevented;
}, antwort);
const gefragt = (seite) => seite.evaluate(() => window.__frage.gefragt);

// ---------- Der Name ----------
const tobi = await handy(browser, { datenbank: D, ua: UA.android });
const T = tobi.seite;
// Zählen, wie oft die App den Browser bittet, ihren Speicher nicht von sich aus zu leeren.
await tobi.ctx.addInitScript(() => {
  window.__behalten = 0;
  if (navigator.storage) navigator.storage.persist = () => { window.__behalten++; return Promise.resolve(true); };
});
await T.goto(APP_URL);
check('neu hier: „Neu bei Tutto?“ steht da, und die Leiste des Handys hat die Farbe des Filzes', await sichtbar(T, '#start-neu') && await T.evaluate(() => {
  const filz = window.getComputedStyle(document.documentElement).getPropertyValue('--filz').trim();
  return !!filz && [...document.querySelectorAll('meta[name="theme-color"]')].every((m) => m.content === filz);
}));
check('ohne Namen gibt es nichts zu behalten', await T.evaluate(() => window.__behalten === 0));
check('neues Handy: Feld für den Namen, noch keine Namenszeile', await sichtbar(T, '#name') && !(await sichtbar(T, '#name-zeile')) && /merkt ihn sich/.test(await text(T, '#name-feld')));
await T.fill('#name', 'Tobi');
gleich('schon beim Tippen gemerkt', (await gemerkt(T, 'tutto.ich')).name, 'Tobi');
check('mit dem Namen bittet die App den Browser, den Speicher zu behalten', await T.evaluate(() => window.__behalten >= 1));
const kennung = (await gemerkt(T, 'tutto.ich')).id;
await T.reload();
check('auch beim nächsten Start', await T.evaluate(() => window.__behalten >= 1));
check('mit Namen fragt die Startseite nicht mehr „Neu bei Tutto?“', !(await sichtbar(T, '#start-neu')) && await sichtbar(T, '#tutorial-knopf'));
check('nach dem Neuladen: „Du spielst als Tobi“ statt eines leeren Felds', await sichtbar(T, '#name-zeile') && !(await sichtbar(T, '#name')) && (await text(T, '#name-zeile')).startsWith('Du spielst als Tobi'));
const zweite = await tobi.ctx.newPage();
await zweite.goto(APP_URL);
check('App zu und wieder auf: Der Name steht noch da, die Kennung ist dieselbe', (await text(zweite, '#name-anzeige')) === 'Tobi' && (await gemerkt(zweite, 'tutto.ich')).id === kennung);
await zweite.close();

await T.click('#name-aendern');
check('Ändern: Das Feld geht auf, der alte Name steht drin und ist markiert', await sichtbar(T, '#name') && !(await sichtbar(T, '#name-zeile')) && (await T.inputValue('#name')) === 'Tobi'
  && await T.evaluate(() => document.activeElement.id === 'name' && document.activeElement.selectionEnd === 4));
await T.fill('#name', 'Tobias');
await T.reload();
gleich('der neue Name bleibt', await text(T, '#name-anzeige'), 'Tobias');
await T.click('#name-aendern');
await T.fill('#name', '   ');
await T.reload();
check('Name gelöscht: Das Feld ist wieder da', await sichtbar(T, '#name') && !(await sichtbar(T, '#name-zeile')) && (await gemerkt(T, 'tutto.ich')).name === '');
await T.fill('#name', '<i>Tobi</i>');
await T.reload();
check('ein Name ist immer nur Text', await T.evaluate(() => document.getElementById('name-anzeige').children.length === 0) && (await gemerkt(T, 'tutto.ich')).name.length <= 14);
await T.click('#name-aendern');
await T.fill('#name', 'Tobi');

// ---------- Einmal gefragt, dann nie wieder ----------
await T.click('#tisch-neu');
await inLobby(T);
await sitztAmTisch(T, 'Tobi');
check('in der Lobby hat die Leiste des Handys die Farbe der Seite', await T.evaluate(() => {
  const bg = window.getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  return [...document.querySelectorAll('meta[name="theme-color"]')].every((m) => m.content === bg);
}));
check('mit gemerktem Namen sitzt man gleich am Tisch', (await plaetze(T)).join() === 'Tobi' && !(await sichtbar(T, '#lobby-beitreten')));
const link1 = await einladungsLink(T);
const kim = await handy(browser, { datenbank: D, ua: UA.android });
const K = kim.seite;
await K.goto(link1);
await K.waitForSelector('#start-zurueck:not([hidden])');
check('eingeladen ohne Namen: Die App fragt – einmal', /eingeladen/.test(await text(K, '#start-zurueck-titel')) && await sichtbar(K, '#name'));
check('solange es um den Namen geht, drängt sich das Installieren nicht vor', !(await sichtbar(K, '#app-band')) && await sichtbar(K, '#start-installieren'));
await K.fill('#name', 'Kim');
await K.click('#start-zurueck-knopf');
await inLobby(K);
await sitztAmTisch(K, 'Kim');
gleich('Kim sitzt am Tisch', await plaetze(K), ['Tobi', 'Kim']);

// Kim benennt sich am Tisch um – auch das merkt sich das Handy.
await K.click('#lobby-plaetze [data-was="umbenennen"]');
await K.fill('#lobby-name', 'Kimi');
await K.click('#lobby-beitreten-form button');
await sitztAmTisch(K, 'Kimi');
gleich('umbenannt am Tisch: gemerkt fürs nächste Mal', (await gemerkt(K, 'tutto.ich')).name, 'Kimi');
await K.click('#lobby-verlassen');
await K.waitForSelector('#s-start:not([hidden])');
gleich('zurück auf der Startseite steht der neue Name', await text(K, '#name-anzeige'), 'Kimi');

// Ein neuer Tisch, eine neue Einladung: Kim wird nicht noch einmal gefragt.
await T.click('#lobby-verlassen');
await T.waitForSelector('#s-start:not([hidden])');
await T.click('#tisch-neu');
await inLobby(T);
await sitztAmTisch(T, 'Tobi');
const link2 = await einladungsLink(T);
check('ein neuer Tisch hat eine neue Einladung', link2 !== link1 && /#tisch=/.test(link2));
// Mitschreiben, ob die Lobby auch nur für einen Augenblick nach dem Namen fragt.
const merkeFragen = (seite) => seite.evaluate(() => {
  window.__gefragt = 0;
  const lobby = document.getElementById('s-lobby'), frage = document.getElementById('lobby-beitreten');
  new MutationObserver(() => { if (!lobby.hidden && !frage.hidden) window.__gefragt++; }).observe(document.body, { attributes: true, subtree: true, attributeFilter: ['hidden'] });
});
await merkeFragen(K);
await K.goto(link2);
await inLobby(K);
await sitztAmTisch(K, 'Kimi');
check('zweite Einladung: direkt an den Tisch, die Einladung steht nicht mehr in der Adresse', (await plaetze(K)).join() === 'Tobi,Kimi' && !/tisch=/.test(K.url()));
check('… und die App hat keinen Augenblick lang nach dem Namen gefragt', await K.evaluate(() => window.__gefragt === 0) && !(await sichtbar(K, '#lobby-beitreten')), await K.evaluate(() => window.__gefragt));
// Dieselbe Einladung in einem frisch geöffneten Fenster (so kommt ein Link aus WhatsApp an).
const frisch = await kim.ctx.newPage();
await frisch.goto(link2);
await inLobby(frisch);
await sitztAmTisch(frisch, 'Kimi');
gleich('Einladung in neuem Fenster: derselbe Platz, kein zweiter', await plaetze(frisch), ['Tobi', 'Kimi']);
await frisch.close();

// ---------- Als App installieren ----------
check('im Browser: Die Lobby bietet das Installieren an', await sichtbar(T, '#lobby-installieren'));
await T.click('#lobby-zurueck');
await T.waitForSelector('#s-start:not([hidden])');
check('im Browser: oben das Band „Tutto als App“, unten kein zweiter Knopf', await sichtbar(T, '#app-band') && await sichtbar(T, '#installieren') && !(await sichtbar(T, '#start-installieren')));
const breite = (seite) => seite.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
const [b1, b2] = await breite(T);
check('das Band passt auf 360 Pixel', b1 <= b2, [b1, b2]);
check('das Band steht in einer Zeile', await T.evaluate(() => document.getElementById('app-band').offsetHeight <= 64), await T.evaluate(() => document.getElementById('app-band').offsetHeight));

// Der Browser hat sich noch nicht gemeldet: Die App zeigt die Schritte.
await T.click('#installieren');
await T.waitForSelector('#blatt-installieren:not([hidden])');
check('Android: Schritte für Chrome und Samsung Internet, keine fürs iPhone', await sichtbar(T, '#inst-android') && !(await sichtbar(T, '#inst-ios')) && /drei Punkte/.test(await text(T, '#inst-android')) && /Samsung Internet/.test(await text(T, '#inst-android')));
check('ohne Angebot des Browsers kein Knopf „Jetzt installieren“', !(await sichtbar(T, '#inst-jetzt')));
// Jetzt meldet er sich – das Blatt bekommt den direkten Knopf.
await browserBietetAn(T, 'dismissed');
check('der Dialog des Browsers geht nicht von selbst auf', await T.evaluate(() => window.__frage.verhindert && window.__frage.gefragt === 0));
check('meldet sich der Browser, während das Blatt offen ist: „Jetzt installieren“', await sichtbar(T, '#inst-jetzt'));
await T.click('#inst-jetzt');
await T.waitForFunction(() => window.__frage.gefragt === 1);
check('der Knopf stellt die Frage des Browsers und schließt das Blatt', !(await sichtbar(T, '#blatt-installieren')));
check('abgelehnt: Das Angebot bleibt stehen', await sichtbar(T, '#app-band') && (await gemerkt(T, 'tutto.app')) === null);
await T.click('#installieren');
await T.waitForSelector('#blatt-installieren:not([hidden])');
check('jede Frage des Browsers gilt nur einmal: danach wieder die Schritte', await gefragt(T) === 1 && !(await sichtbar(T, '#inst-jetzt')));
await T.click('#blatt-installieren [data-zu]');

await browserBietetAn(T, 'accepted');
await T.click('#installieren');
await T.waitForFunction(() => window.__frage.gefragt === 1 && document.getElementById('app-band').hidden);
check('angenommen: gemerkt, das Band ist weg, kein Blatt', (await gemerkt(T, 'tutto.app')) === 'installiert' && !(await sichtbar(T, '#start-installieren')) && !(await sichtbar(T, '#blatt-installieren')));
await T.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
await T.waitForSelector('#toast:not([hidden])');
check('installiert: kurze Meldung, wo die App jetzt liegt', /bei deinen Apps/.test(await text(T, '#toast')));
await T.reload();
check('installiert und trotzdem im Browser geöffnet: kein Angebot mehr', !(await sichtbar(T, '#app-band')) && !(await sichtbar(T, '#start-installieren')));
await T.click('#start-zurueck-knopf');
await inLobby(T);
await sitztAmTisch(T, 'Tobi');
check('auch die Lobby bietet es dann nicht mehr an', !(await sichtbar(T, '#lobby-installieren')));
await T.click('#lobby-zurueck');
await T.waitForSelector('#s-start:not([hidden])');
await browserBietetAn(T, 'dismissed');
check('App wieder entfernt (der Browser bietet es erneut an): Das Band ist zurück', await sichtbar(T, '#app-band') && (await gemerkt(T, 'tutto.app')) === null);

// „Später“: Das Band geht, ein kleiner Knopf bleibt.
await T.click('#app-band-spaeter');
check('Später: Band weg, unten bleibt „Als App installieren“', !(await sichtbar(T, '#app-band')) && await sichtbar(T, '#start-installieren') && (await gemerkt(T, 'tutto.app')) === 'spaeter');
await T.reload();
check('Später gilt auch nach dem Neuladen', !(await sichtbar(T, '#app-band')) && await sichtbar(T, '#start-installieren'));
await browserBietetAn(T, 'dismissed');
check('Später bleibt Später, auch wenn sich der Browser meldet', !(await sichtbar(T, '#app-band')) && (await gemerkt(T, 'tutto.app')) === 'spaeter');
await T.click('#start-installieren');
await T.waitForFunction(() => window.__frage.gefragt === 1);
check('der kleine Knopf installiert genauso', await gefragt(T) === 1);

// iPhone: nur die Schritte für Safari. Ohne bekanntes Handy: beide.
const iphone = await handy(browser, { ua: UA.iphone, dunkel: true });
await iphone.seite.goto(APP_URL);
await iphone.seite.click('#installieren');
await iphone.seite.waitForSelector('#blatt-installieren:not([hidden])');
check('iPhone: Schritte für Safari (Teilen, Zum Home-Bildschirm), keine für Android', await sichtbar(iphone.seite, '#inst-ios') && !(await sichtbar(iphone.seite, '#inst-android'))
  && /Teilen/.test(await text(iphone.seite, '#inst-ios')) && /Zum Home-Bildschirm/.test(await text(iphone.seite, '#inst-ios')));
check('iPhone: ehrlich, dass die App einmal neu nach dem Namen fragt', /einmal neu nach deinem Namen/.test(await text(iphone.seite, '#inst-ios')));
const anderes = await handy(browser, { breite: 320 });
await anderes.seite.goto(APP_URL);
const [c1, c2] = await breite(anderes.seite);
check('das Band passt auch auf 320 Pixel', c1 <= c2, [c1, c2]);
await anderes.seite.click('#installieren');
await anderes.seite.waitForSelector('#blatt-installieren:not([hidden])');
check('unbekanntes Gerät: beide Anleitungen', await sichtbar(anderes.seite, '#inst-ios') && await sichtbar(anderes.seite, '#inst-android'));
check('das Blatt ist nicht breiter als der Bildschirm', (await breite(anderes.seite))[0] <= 320);
await anderes.seite.keyboard.press('Escape');
check('Escape schließt das Blatt', !(await sichtbar(anderes.seite, '#blatt-installieren')));

// Läuft die Seite schon als App, bietet sie nichts an.
// ---------- Der Becher: sechs Würfel zum Antippen ----------
// Was die Startseite zu einem Wurf sagt, muss stimmen: Nachgerechnet wird mit denselben Regeln wie am Tisch.
const wuerfe = { niete: 0, mit: 0, falsch: [] };
for (let i = 0; i < 60; i++) {
  await anderes.seite.click('#becher');
  const b = await anderes.seite.evaluate(() => ({
    augen: [...document.querySelectorAll('#becher use')].map((u) => Number(u.getAttribute('href').slice(2))),
    zaehlt: [...document.querySelectorAll('#becher svg')].map((e) => e.classList.contains('zaehlt')),
    satz: document.getElementById('marke-zeile').textContent,
  }));
  const beste = auswahlen(b.augen).at(-1) || null;
  const anzahl = (a) => b.augen.filter((x) => x === a).length;
  const soll = b.augen.map((a) => a === 1 || a === 5 || anzahl(a) >= 3);
  // Von vier oder fünf gleichen (keine 1 oder 5) zählen nur drei.
  const uebrig = [2, 3, 4, 6].reduce((n, a) => n + (anzahl(a) >= 3 && anzahl(a) < 6 ? anzahl(a) - 3 : 0), 0);
  const stimmt = b.zaehlt.filter(Boolean).length === soll.filter(Boolean).length - uebrig && b.zaehlt.every((z, k) => !z || soll[k])
    && (beste ? b.satz.includes(`${beste.pts.toLocaleString('de-DE')} Punkte`) && /zähl/.test(b.satz) : /^Niete/.test(b.satz));
  if (!stimmt) wuerfe.falsch.push(b);
  wuerfe[beste ? 'mit' : 'niete']++;
}
check('der Becher sagt zu jedem Wurf das Richtige (60 Würfe)', wuerfe.falsch.length === 0 && wuerfe.mit > 40, wuerfe);
check('… auf 320 Pixeln, ohne überzustehen', (await breite(anderes.seite))[0] <= 320, await breite(anderes.seite));

const app = await handy(browser, { datenbank: D, ua: UA.android, alsApp: true });
const A = app.seite;
await A.goto(APP_URL);
check('als App: kein Band, kein Knopf, und das Handy weiß, dass sie installiert ist', !(await sichtbar(A, '#app-band')) && !(await sichtbar(A, '#start-installieren')) && (await gemerkt(A, 'tutto.app')) === 'installiert');
await A.fill('#name', 'Lea');
await A.click('#tisch-neu');
await inLobby(A);
await sitztAmTisch(A, 'Lea');
check('als App: auch in der Lobby kein Angebot', !(await sichtbar(A, '#lobby-installieren')));
await A.click('#lobby-verlassen');
await A.waitForSelector('#s-start:not([hidden])');

// ---------- Kurzbefehl am App-Symbol: gegen Bots ----------
await A.goto(`${APP_URL}#training`);
await A.waitForSelector('#s-spiel:not([hidden])');
await A.waitForFunction(() => document.querySelectorAll('#tafel .spieler').length === 2);
check('…/#training führt zum Spiel gegen den Bot, das # verschwindet aus der Adresse', await imTraining(A) && !A.url().includes('#'));
await A.goBack();
await A.waitForSelector('#s-start:not([hidden])');
check('zurück: Startseite, der Name steht noch da', (await text(A, '#name-anzeige')) === 'Lea');
await A.evaluate(() => { location.hash = '#training'; });
await A.waitForSelector('#s-spiel:not([hidden])');
await A.waitForFunction(() => document.querySelectorAll('#tafel .spieler').length === 2);
check('Kurzbefehl, während die App schon offen ist: geht auch', await imTraining(A) && !A.url().includes('#'));
await A.reload();
await A.waitForSelector('#s-spiel:not([hidden])');
await A.waitForFunction(() => document.querySelectorAll('#tafel .spieler').length === 2);
check('neu laden: weiter am selben Tisch', await imTraining(A));

for (const [name, h] of [['Tobi', tobi], ['Kim', kim], ['iPhone', iphone], ['schmal', anderes], ['App', app]]) check(`kein Fehler in der Seite (${name})`, h.fehler.length === 0, h.fehler.slice(0, 3));

await browser.close();
server.close();
await D.zu();
fertig('Startseite, Name und Installieren');
