/*
 * Ohne Netz: Nach dem ersten Besuch liegt die App im Vorrat des Service Workers. Dann wird der Server
 * abgeschaltet (Playwrights setOffline() schnitte die Anfragen des Service Workers nicht ab) – die App muss
 * trotzdem aufgehen, das Training muss laufen, und ein Online-Tisch muss in einem Satz sagen, dass er Netz
 * braucht. Der gemerkte Name steht ohne Netz da, der Kurzbefehl ins Training geht, und die Anleitung zum
 * Installieren auch. Dazu: Die App fragt außer dem Server der Online-Tische niemanden.
 */
import { readFileSync } from 'node:fs';
import { check, gleich, fertig } from './pruefen.mjs';
import { starteBrowser, handy, text, imTraining } from './browser.mjs';
import { starte } from './server.mjs';

const PORT = 8096, URL_APP = `http://127.0.0.1:${PORT}/`;
const version = readFileSync(new URL('../sw.js', import.meta.url), 'utf8').match(/const VERSION = '([^']+)'/)[1];
let server = await starte(PORT, 600);                 // mit Haltbarkeit, wie GitHub Pages
const browser = await starteBrowser();
// Tobis Gerät – dort gibt es den Coach, und der muss ohne Netz urteilen. Ohne Datenbank: Der Server der Tische
// ist nicht erreichbar.
// Es meldet seine Nutzung wie ein echtes Gerät (js/melden.js) – ohne Netz muss das liegen bleiben.
const h = await handy(browser, { test: { tempo: 0, melden: true, meldenWarten: 20 }, tobi: true });
const s = h.seite;
const anfragen = [];
h.ctx.on('request', (r) => anfragen.push(r.url()));

await s.goto(URL_APP);
await s.evaluate(() => navigator.serviceWorker.ready);
const imVorrat = await s.evaluate(async (v) => {
  for (let i = 0; i < 100; i++) {
    const c = await caches.open(`tutto-${v}`);
    const k = await c.keys();
    if (k.length > 20) return k.length;
    await new Promise((r) => setTimeout(r, 100));
  }
  return 0;
}, version);
check(`der Vorrat tutto-${version} ist gefüllt`, imVorrat >= 24, imVorrat);
await s.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 10000 }).catch(() => {});
check('der Worker hat die Seite übernommen', await s.evaluate(() => !!navigator.serviceWorker.controller));
await s.fill('#name', 'Tobi');

// ---- Server aus
await new Promise((r) => { server.closeAllConnections(); server.close(r); });
await s.reload();
check('ohne Server geht die App auf', await s.locator('#s-start').isVisible() && (await text(s, '.marke h1')) === 'Tutto');
check('ohne Netz: Der gemerkte Name steht da', await s.locator('#name-zeile').isVisible() && (await text(s, '#name-anzeige')) === 'Tobi');
check('ohne Netz: Das Symbol im Band „Tutto als App“ kommt aus dem Vorrat', await s.locator('#app-band').isVisible() && await s.evaluate(() => { const b = document.querySelector('#app-band img'); return b.complete && b.naturalWidth > 0; }));
await s.click('#installieren');
check('ohne Netz: Die Anleitung zum Installieren geht auf', await s.locator('#blatt-installieren').isVisible() && await s.locator('#inst-android').isVisible());
await s.click('#blatt-installieren [data-zu]');
check('die Schrift kommt aus dem Vorrat', await s.evaluate(async () => { await document.fonts.ready; return document.fonts.check('800 20px "Bricolage Grotesque"') && document.fonts.check('16px "Atkinson Hyperlegible"'); }));
await s.click('#training-knopf');
await s.waitForFunction(() => !document.getElementById('s-spiel').hidden);
let entscheidungen = 0;
for (let i = 0; i < 3000 && entscheidungen < 12; i++) {
  if (await s.locator('#blatt-ende').isVisible()) break;
  if (await s.locator('#alle-knopf').isVisible()) { await s.click('#alle-knopf'); await s.click('#k-rechts'); entscheidungen++; } else await s.waitForTimeout(5);
}
check('das Training läuft ohne Netz', entscheidungen >= 12 || await s.locator('#blatt-ende').isVisible(), entscheidungen);
check('der Coach urteilt ohne Netz', (await text(s, '#urteil-titel')) !== 'Coach');
await s.reload();
await s.waitForFunction(() => !document.getElementById('s-spiel').hidden);
check('neu laden ohne Netz: zurück im Training, mit dem Coach', await imTraining(s) && await s.locator('#coach').isVisible());
await s.click('#menue-knopf');
await s.click('#menue-start');
await s.goto(`${URL_APP}#training`);
await s.waitForFunction(() => !document.getElementById('s-spiel').hidden);
check('ohne Netz: Der Kurzbefehl …/#training führt ins Training', await imTraining(s) && !s.url().includes('#'));
await s.click('#menue-knopf');
await s.click('#menue-start');
await s.click('#tisch-neu');
await s.waitForSelector('#start-meldung:not([hidden])');
check('ein Online-Tisch sagt ohne Netz, dass er Internet braucht', /Keine Verbindung/.test(await text(s, '#start-meldung')) && /Training auch ohne/.test(await text(s, '#start-meldung')) && await s.locator('#s-start').isVisible());

// ---- Was für Tobis Übersicht gemerkt ist, bleibt ohne Netz auf dem Gerät
const gemerkt = { zeiten: [], tun: [], zahlen: [], ...(await s.evaluate(() => JSON.parse(localStorage.getItem('tutto.melden') || '{}'))) };
const trainingsBeendet = await s.evaluate(() => (JSON.parse(localStorage.getItem('tutto.coach') || '{}').bilanz || {}).spiele || 0);
check('ohne Netz: Zeitpunkte, Ereignisse und Zahlen für Tobis Übersicht bleiben auf dem Gerät liegen', gemerkt.zeiten.some((z) => z.wo === 'training') && gemerkt.zeiten.some((z) => z.wo === 'start')
  && gemerkt.tun.filter((t) => t.was === 'training_ende').length === trainingsBeendet && gemerkt.zahlen.filter((z) => z.was === 'training').length === trainingsBeendet
  && gemerkt.zahlen.some((z) => z.was === 'offen'), { zeiten: gemerkt.zeiten.length, tun: gemerkt.tun, zahlen: gemerkt.zahlen, trainingsBeendet });

// ---- Wen die App gefragt hat
const fremd = [...new Set(anfragen.map((u) => new URL(u).origin))].filter((o) => o !== `http://127.0.0.1:${PORT}` && o !== 'https://vjyohppohmvhhxgwouti.supabase.co');
gleich('die App fragt außer dem eigenen Server und dem der Tische niemanden', fremd, []);
check('kein Fehler in der Seite', h.fehler.length === 0, h.fehler.slice(0, 3));

await browser.close();
server = null;
fertig('Ohne Netz');
