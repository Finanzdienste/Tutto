/*
 * Eine neue Fassung kommt auf Geräte, die schon eine haben – mit echtem Service Worker im Browser.
 *
 * Anlass (30.12.2026, t4): Der Worker holte die Seite frisch vom Netz und alles andere aus seinem Vorrat. Beim
 * ersten Öffnen nach dem Update lief also die neue Seite mit dem alten Code, dem Knöpfe fehlten – die Startseite
 * war tot, bis man die App ein zweites Mal öffnete. Seit t6 kommt beides immer aus einem Guss: neue Worker liefern
 * die App aus dem Vorrat, und index.html fängt ab, was noch von Workern bis t5 bedient wird.
 *
 * Der Test legt das Projekt in ein eigenes Verzeichnis und tauscht dort die Dateien aus wie eine Auslieferung.
 * Damit eine Mischung auffällt, heißt in jeder Probefassung ein Knopf anders – in der Seite und im Code.
 */
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { check, gleich, fertig } from './pruefen.mjs';
import { starteBrowser, handy } from './browser.mjs';
import { neueDatenbank } from './datenbank.mjs';
import { starte } from './server.mjs';
import { neuerTisch } from '../js/tisch.js';

const PORT = 8095, URL_APP = `http://127.0.0.1:${PORT}/`;
const projekt = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const jetzt = readFileSync(path.join(projekt, 'sw.js'), 'utf8').match(/const VERSION = '([^']+)'/)[1];
const spaeter = `t${Number(jetzt.slice(1)) + 1}`, nochSpaeter = `t${Number(jetzt.slice(1)) + 2}`;
const ort = mkdtempSync(path.join(tmpdir(), 'tutto-update-'));
const TEILE = ['index.html', 'sw.js', 'css', 'js', 'schrift', 'bilder', 'icon.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'manifest.webmanifest'];
const lies = (d) => readFileSync(path.join(ort, d), 'utf8');
const aendere = (d, f) => { const vorher = lies(d), neu = f(vorher); if (neu === vorher) throw new Error(`${d}: nichts zu ändern – passt der Test noch?`); writeFileSync(path.join(ort, d), neu); };

/** Liefert eine Fassung aus. nur: Nur diese Dateien kommen an (eine halbe Auslieferung). */
function liefere(fassung, { wieBisT5 = false, nur = null } = {}) {
  for (const t of TEILE) if (!nur || nur.includes(t)) cpSync(path.join(projekt, t), path.join(ort, t), { recursive: true });
  if (fassung === jetzt) return;
  const dabei = (d) => !nur || nur.some((n) => d === n || d.startsWith(`${n}/`));
  for (const d of ['sw.js', 'index.html', 'js/app.js']) if (dabei(d)) aendere(d, (s) => s.replaceAll(`'${jetzt}'`, `'${fassung}'`));
  // Der umbenannte Knopf: Seite und Code passen nur zusammen, wenn sie aus derselben Fassung sind.
  for (const d of ['index.html', 'js/app.js']) if (dabei(d)) aendere(d, (s) => s.replaceAll('tutorial-knopf', `tutorial-knopf-${fassung}`));
  if (!wieBisT5) return;
  // Bis t5: der Code als gewöhnliches Modul, keine Prüfung in der Seite, und der Worker holt die Seite vom Netz.
  aendere('index.html', (s) => s.replace(/<script>\n\/\* Nie zwei Fassungen[\s\S]*?<\/script>\n/, '').replace(/<script>\n\(function \(\) \{\n {2}function starte[\s\S]*?<\/script>/, '<script type="module" src="js/app.js"></script>'));
  aendere('js/app.js', (s) => s.replace("speicher.schreib('tutto.fassung', FASSUNG);\n", '').replace('if (window.TUTTO) window.TUTTO.laeuft = true;\n', ''));
  aendere('sw.js', (s) => s.replace(/ {2}if \(!texte\.every[^\n]*\n/, '').replace('event.respondWith(istApp ? dieSeite().then((hit) => hit || vomNetz()) : vomNetz());', 'event.respondWith(vomNetz());')
    .replace('if (istApp) event.waitUntil(fuellen().catch(() => null));', ''));
}

let server = await starte(PORT, 600, ort);               // mit Haltbarkeit, wie GitHub Pages
const browser = await starteBrowser();
const TEST = { tempo: 0 };                               // mit Service Worker, ohne Pausen
const fassungHier = (s) => s.evaluate(() => document.getElementById('fassung')?.textContent || '');
const vorraete = (s) => s.evaluate(async () => (await caches.keys()).sort().join());
/** Wartet, bis genau dieser eine Vorrat da und voll ist und der Worker die Seite hat (die Seite darf sich dabei neu laden). */
async function laeuftVollstaendig(s, fassung) {
  for (let i = 0; i < 200; i++) {
    const da = await s.evaluate(async (f) => {
      if (!navigator.serviceWorker.controller || (await caches.keys()).join() !== `tutto-${f}`) return false;
      return (await (await caches.open(`tutto-${f}`)).keys()).length > 20;
    }, fassung).catch(() => false);
    if (da) return true;
    await s.waitForTimeout(100);
  }
  check(`${fassung} läuft nicht vollständig an`, false, await vorraete(s).catch(() => '?'));
  return false;
}

/** Öffnet die App neu und schreibt mit, welche Fassungen zu sehen waren, bis die erwartete da ist. */
async function oeffne(h, bis) {
  const seite = await h.ctx.newPage();
  const fehler = [];
  seite.on('pageerror', (e) => fehler.push(e.message));
  await seite.addInitScript(() => {
    // Jede Startseite, die wirklich fertig gezeichnet hat (die Fassung schreibt erst der Code hinein).
    const uhr = setInterval(() => {
      const f = document.getElementById('fassung');
      if (!f || !f.textContent) return;
      const gesehen = JSON.parse(window.sessionStorage.getItem('probe') || '[]');
      const knopf = !!document.querySelector('[id^="tutorial-knopf"]');
      const eintrag = `${f.textContent.replace(/Fassung |\./g, '')}${knopf ? '' : ' ohne Knopf'}`;
      if (gesehen.at(-1) !== eintrag) window.sessionStorage.setItem('probe', JSON.stringify([...gesehen, eintrag]));
    }, 10);
    window.addEventListener('pagehide', () => clearInterval(uhr));
  });
  await seite.goto(URL_APP);
  await seite.waitForFunction((f) => document.getElementById('fassung')?.textContent === `Fassung ${f}.`, bis, { timeout: 20000 }).catch(() => {});
  await seite.waitForTimeout(400);
  return { seite, fehler, gesehen: await seite.evaluate(() => JSON.parse(window.sessionStorage.getItem('probe') || '[]')) };
}

// ---------- A: von einer Fassung bis t5 (Seite vom Netz, Code aus dem Vorrat) auf die heutige ----------
{
  liefere('t3', { wieBisT5: true });
  const h = await handy(browser, { test: TEST });
  await h.seite.goto(URL_APP);
  await laeuftVollstaendig(h.seite, 't3');
  await h.seite.fill('#name', 'Kim');
  gleich('A: Ausgangslage – t3 mit eigenem Vorrat', [await fassungHier(h.seite), await vorraete(h.seite)], ['Fassung t3.', 'tutto-t3']);
  await h.seite.close();
  liefere(jetzt);
  const a = await oeffne(h, jetzt);
  gleich('A: beim ersten Öffnen nach dem Update kein einziger Fehler', a.fehler, []);
  check('A: zu sehen ist erst die alte Fassung aus einem Guss (oder gleich die neue), am Ende von selbst die neue', a.gesehen.at(-1) === jetzt && a.gesehen.every((x) => x === 't3' || x === jetzt), a.gesehen);
  await laeuftVollstaendig(a.seite, jetzt);
  gleich('A: der alte Vorrat ist weg, der Name noch da', [await vorraete(a.seite), await a.seite.locator('#name-anzeige').innerText()], [`tutto-${jetzt}`, 'Kim']);
  await a.seite.click('#tutorial-knopf');
  check('A: die neue Seite tut, was sie soll', await a.seite.locator('#tutor').isVisible());
  await a.seite.close();
  const nochmal = await oeffne(h, jetzt);
  gleich('A: das nächste Öffnen zeigt gleich die neue Fassung', [nochmal.gesehen, nochmal.fehler], [[jetzt], []]);
  await h.ctx.close();
}

// ---------- B: von der heutigen Fassung auf die nächste ----------
{
  liefere(jetzt);
  const h = await handy(browser, { test: TEST });
  await h.seite.goto(URL_APP);
  await laeuftVollstaendig(h.seite, jetzt);
  await h.seite.fill('#name', 'Jo');
  await h.seite.close();
  liefere(spaeter);
  const b = await oeffne(h, spaeter);
  gleich('B: kein Fehler', b.fehler, []);
  check('B: erst die Fassung aus dem Vorrat, dann von selbst die neue – nie eine Mischung', b.gesehen.at(-1) === spaeter && b.gesehen.every((x) => x === jetzt || x === spaeter), b.gesehen);
  await laeuftVollstaendig(b.seite, spaeter);
  gleich('B: Vorrat und Name', [await vorraete(b.seite), await b.seite.locator('#name-anzeige').innerText()], [`tutto-${spaeter}`, 'Jo']);

  // Eine halbe Auslieferung: Worker und Seite sind schon neu, der Code noch nicht. Das Gerät bleibt bei dem, was es hat.
  liefere(nochSpaeter, { nur: ['sw.js', 'index.html'] });
  await b.seite.close();
  const c = await oeffne(h, spaeter);
  await c.seite.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r.update()).catch(() => {}));
  await c.seite.waitForTimeout(1200);
  gleich('B: halb ausgeliefert – es bleibt bei der alten Fassung, ohne Fehler', [await fassungHier(c.seite), await vorraete(c.seite), c.fehler], [`Fassung ${spaeter}.`, `tutto-${spaeter}`, []]);
  await c.seite.close();
  // Der Rest kommt nach: Beim nächsten Öffnen ist die neue Fassung da.
  liefere(nochSpaeter);
  const d = await oeffne(h, nochSpaeter);
  check('B: vollständig ausgeliefert – beim nächsten Öffnen ist sie da', d.gesehen.at(-1) === nochSpaeter && d.fehler.length === 0, [d.gesehen, d.fehler]);
  await laeuftVollstaendig(d.seite, nochSpaeter);

  // Etwas anderes im Ordner der App (ein Bild) bekommt man auch mit Worker, nicht die App.
  const bild = await h.ctx.newPage();
  const antwort = await bild.goto(`${URL_APP}bilder/start.png`);
  gleich('B: eine andere Adresse im Ordner liefert, was dort liegt', antwort.headers()['content-type'], 'image/png');
  await bild.close();

  // Räumt eine andere App im selben Ursprung den Vorrat weg, füllt ihn der nächste Aufruf wieder – auch wenn ihn eine
  // Anfrage, die gerade unterwegs war, leer wieder angelegt hat.
  for (const leer of [false, true]) {
    await d.seite.evaluate(async (wieder) => {
      const namen = await caches.keys();
      for (const k of namen) await caches.delete(k);
      if (wieder) await caches.open(namen.find((k) => k.startsWith('tutto-')));
    }, leer);
    await d.seite.reload();
    check(leer ? 'B: … auch einer, der leer wieder da ist' : 'B: weggeräumter Vorrat füllt sich von selbst wieder', await laeuftVollstaendig(d.seite, nochSpaeter));
  }

  // Und ohne Netz geht die neue Fassung auf.
  await new Promise((r) => { server.closeAllConnections(); server.close(r); });
  server = null;
  const e = await oeffne(h, nochSpaeter);
  gleich('B: ohne Netz geht die neue Fassung auf', [e.gesehen, e.fehler], [[nochSpaeter], []]);
  await h.ctx.close();
}

// ---------- C: eine Fassung, die nicht anläuft, und mehrere Fassungen an einem Tag ----------
{
  // Ohne Haltbarkeit: Dann nimmt der Zwischenspeicher des Browsers nichts ab. Ein Worker, der viele Antworten holt,
  // ohne sie gleich zu lesen, blockiert hier seine sechs Verbindungen und richtet sich nie ein (bis t6).
  server = await starte(PORT, 0, ort);
  liefere(jetzt);
  const h = await handy(browser, { test: TEST });
  await h.seite.goto(URL_APP);
  check('C: der Worker richtet sich auch ein, wenn der Browser nichts zwischenspeichern darf', await laeuftVollstaendig(h.seite, jetzt));
  await h.seite.close();
  liefere(spaeter);
  aendere('js/app.js', (s) => `throw new Error('probe: läuft nicht an');\n${s}`);
  const k = await h.ctx.newPage();
  await k.goto(URL_APP);
  await laeuftVollstaendig(k, spaeter);
  await k.reload();
  await k.waitForTimeout(600);
  gleich(`C: Ausgangslage – ${spaeter} läuft nicht an`, await k.evaluate(() => [window.TUTTO.fassung, window.TUTTO.laeuft]), [spaeter, false]);
  await k.close();
  liefere(nochSpaeter);
  const d = await oeffne(h, nochSpaeter);
  gleich('C: die nächste kommt trotzdem beim ersten Öffnen', [d.gesehen, d.fehler.filter((x) => !/läuft nicht an/.test(x))], [[nochSpaeter], []]);
  // Die App bleibt offen, und es kommen noch zwei Fassungen – beide von selbst.
  await laeuftVollstaendig(d.seite, nochSpaeter);
  for (const n of [3, 4]) {
    const f = `t${Number(jetzt.slice(1)) + n}`;
    liefere(f);
    await d.seite.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r.update())).catch(() => {});
    const da = await d.seite.waitForFunction((x) => document.getElementById('fassung')?.textContent === `Fassung ${x}.` && window.TUTTO.laeuft, f, { timeout: 20000 }).then(() => true, () => false);
    check(`C: ${f} kommt in der offenen App von selbst`, da && await laeuftVollstaendig(d.seite, f), await fassungHier(d.seite).catch(() => '?'));
  }
  await h.ctx.close();
}

// ---------- D: Die neue Fassung kommt, während jemand zu einer Einladung seinen Namen tippt ----------
{
  const D = await neueDatenbank(), CODE = 'abcd-efgh-jkmn';
  await D.ruf('tutto_neu', { p_code: CODE, p_wer: 'ptobi000000000001', p_stand: neuerTisch({ id: 'ptobi000000000001', name: 'Tobi' }) });
  liefere(jetzt);
  const h = await handy(browser, { test: TEST, datenbank: D });
  await h.seite.goto(URL_APP);
  await laeuftVollstaendig(h.seite, jetzt);
  await h.seite.close();
  liefere(spaeter);
  const s = await h.ctx.newPage(), fehler = [];
  s.on('pageerror', (e) => fehler.push(e.message));
  await s.goto(`${URL_APP}#tisch=${CODE}`);
  await s.waitForSelector('#start-zurueck:not([hidden])');
  await s.focus('#name');
  await s.keyboard.type('Ki');
  await laeuftVollstaendig(s, spaeter);                   // der neue Worker ist da und hat übernommen
  await s.waitForTimeout(400);
  gleich('D: Mitten im Tippen lädt sich die App nicht neu, der halbe Name bleibt stehen', [await fassungHier(s), await s.inputValue('#name')], [`Fassung ${jetzt}.`, 'Ki']);
  await s.keyboard.type('m');
  await s.click('#start-zurueck-knopf');
  await s.waitForFunction((f) => window.TUTTO.fassung === f && window.TUTTO.laeuft && !document.getElementById('s-lobby').hidden && document.querySelectorAll('#lobby-plaetze li .wer b').length === 2, spaeter, { timeout: 20000 }).catch(() => {});
  gleich('D: danach lädt sie sich neu, und Name und Einladung sind nicht verloren: Kim sitzt am Tisch', [await s.evaluate(() => window.TUTTO.fassung), await s.evaluate(() => [...document.querySelectorAll('#lobby-plaetze li .wer b')].map((b) => b.textContent)), fehler], [spaeter, ['Tobi', 'Kim'], []]);
  await h.ctx.close();
  await D.zu();
}

await browser.close();
if (server) server.close();
rmSync(ort, { recursive: true, force: true });
fertig('Update auf eine neue Fassung');
