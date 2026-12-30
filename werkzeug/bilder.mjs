/*
 * Macht die vier Bilder, die Android im Installieren-Dialog zeigt (manifest.webmanifest „screenshots“):
 * bilder/tisch.png, lobby.png, training.png, start.png – je 720 × 1480 (ein Handy mit 360 × 740).
 * Die App läuft dafür vom Testserver gegen das SQL in PGlite; Karten und Würfe sind vorgegeben.
 *
 *   node werkzeug/bilder.mjs            # mit TUTTO_CHROMIUM=<Pfad>, wenn Playwrights Browser fehlt
 */
import { starteBrowser, starteServer, handy, APP_URL } from '../tests/browser.mjs';
import { neueDatenbank } from '../tests/datenbank.mjs';
import { STAPEL } from '../js/logik.js';

const ziel = (name) => new URL(`../bilder/${name}.png`, import.meta.url).pathname;
const K = (id) => { let n = 0; for (const k of STAPEL) { if (k.id === id) return (n + 0.5) / 56; n += k.anzahl; } throw new Error(id); };
const W = (...augen) => augen.map((a) => (a - 0.5) / 6);
const gibVor = (seite, werte) => seite.evaluate((w) => { const q = w.slice(); window.__TUTTO_TEST.zufall(() => (q.length ? q.shift() : Math.random())); }, werte);

/** Bildschirmfoto ohne die kurze Meldung am unteren Rand. */
async function foto(seite, name) {
  await seite.evaluate(() => { document.getElementById('toast').hidden = true; });
  await seite.screenshot({ path: ziel(name) });
}

const D = await neueDatenbank();
const server = await starteServer();
const browser = await starteBrowser();
// Als wäre die App schon installiert: ohne das Band „Tutto als App“.
const neu = () => handy(browser, { datenbank: D, alsApp: true });
const tobi = await neu(), kim = await neu(), jo = await neu();
const T = tobi.seite;

// ---- Lobby: Tobi, Kim, Jo und ein Bot
await T.goto(APP_URL);
await T.fill('#name', 'Tobi');
await T.click('#tisch-neu');
await T.waitForSelector('#s-lobby:not([hidden])');
await T.click('#lobby-einladen');
await T.waitForSelector('#lobby-link:not([hidden])');
const link = (await T.locator('#lobby-link').innerText()).trim();
for (const [h, name] of [[kim, 'Kim'], [jo, 'Jo']]) {
  await h.seite.goto(APP_URL);
  await h.seite.fill('#name', name);
  await h.seite.evaluate((l) => { location.href = l; }, link);
  await h.seite.waitForSelector('#s-lobby:not([hidden])');
}
await T.click('#lobby-bot');
await T.waitForFunction(() => document.querySelectorAll('#lobby-plaetze li .wer b').length === 4);
await T.evaluate(() => { document.getElementById('lobby-link').hidden = true; });
await foto(T, 'lobby');

// ---- Am Tisch: Tobi ist dran, Bonus 400, ein Drilling liegt im Wurf
await T.click('#lobby-start');
await T.waitForSelector('#s-spiel:not([hidden])');
await new Promise((r) => setTimeout(r, 400));
await D.sql(`update tutto_tisch set version = version + 1, stand = jsonb_set(jsonb_set(jsonb_set(jsonb_set(jsonb_set(stand,
  '{spiel,stand}', '[2350, 3100, 1800, 950]'), '{spiel,dran}', '0'), '{spiel,starter}', '0'), '{spiel,runde}', '6'),
  '{spiel,zug}', '{"punkte":0,"karte":null,"karten":0,"wuerfel":6,"wurf":null,"seite":[],"liegt":[],"klee":0,"abzug":0,"phase":"karte","ergebnis":null}')`);
await T.waitForFunction(() => { const k = document.getElementById('k-rechts'); return !k.hidden && k.dataset.aktion === 'ziehen' && document.querySelector('#tafel .spieler .punkte').textContent === '2.350'; });
await gibVor(T, [K('400'), ...W(1, 4, 4, 5, 4, 2)]);
await T.click('#k-rechts');
await T.waitForFunction(() => !document.getElementById('alle-knopf').hidden);
await T.click('#wurf [data-pos="0"]');
await T.click('#wurf [data-pos="1"]');
await foto(T, 'tisch');
await T.click('#menue-knopf'); await T.click('#menue-start');

// ---- Startseite (mit gemerktem Namen)
await T.waitForSelector('#s-start:not([hidden])');
await T.evaluate(() => { localStorage.removeItem('tutto.tisch'); });
await T.reload();
await T.waitForSelector('#name-zeile:not([hidden])');
await foto(T, 'start');

// ---- Training: eine Entscheidung, die nicht optimal war
await gibVor(T, [K('600'), ...W(1, 5, 2, 2, 3, 4), K('stop'), K('300'), ...W(1, 1, 5, 3, 4, 6)]);
await T.click('#training-knopf');
await T.waitForFunction(() => !document.getElementById('alle-knopf').hidden);
await T.click('#alle-knopf');
await T.click('#k-links');
await T.waitForFunction(() => document.getElementById('urteil-titel').textContent !== 'Coach' && !document.getElementById('alle-knopf').hidden);
await T.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
await new Promise((r) => setTimeout(r, 900));
await foto(T, 'training');

await browser.close();
server.close();
await D.zu();
console.log('bilder/tisch.png, lobby.png, training.png, start.png geschrieben');
