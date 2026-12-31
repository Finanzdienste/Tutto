/*
 * Gemeinsames für die Browsertests: ein Handy (360 × 740) in Chromium, die App vom Testserver, und statt
 * Supabase das echte SQL in PGlite (tests/datenbank.mjs). Echte Anfragen an Supabase gehen aus Tests nie hinaus.
 *
 * Mit TUTTO_CHROMIUM=<Pfad> ein vorhandenes Chromium statt Playwrights eigenem – etwa in einer Cloud-Sitzung,
 * deren vorinstallierter Browser nicht zur Version in package.json passt.
 */
import { chromium } from 'playwright';
import { starte } from './server.mjs';

export const PORT = Number(process.env.TUTTO_PORT || 8097);
export const APP_URL = `http://127.0.0.1:${PORT}/`;
const SUPABASE = 'https://vjyohppohmvhhxgwouti.supabase.co/**';

export const starteBrowser = () => chromium.launch(process.env.TUTTO_CHROMIUM ? { executablePath: process.env.TUTTO_CHROMIUM } : {});

/** Startet den Testserver, falls auf dem Port noch keiner läuft (tests/lauf.mjs startet ihn einmal für alle). */
export async function starteServer() {
  try { await fetch(APP_URL, { method: 'HEAD' }); return { close() {} }; } catch { return starte(PORT); }
}

export const UA = {
  android: 'Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1',
};

/**
 * Ein Handy. datenbank: Dahin gehen die Aufrufe an den Server (ohne: kein Netz zum Server).
 * test: landet als window.__TUTTO_TEST in der Seite – {tempo: 0} ohne Pausen, {takt: 0.05} schnelleres Nachsehen,
 * {ohneWorker: true} ohne Service Worker, {melden: true} meldet die Nutzung wie ein echtes Gerät (js/melden.js;
 * meldenWarten und meldenTakt in Millisekunden).
 * netz: {an: false} schneidet das Handy vom Server ab, {verlust: true} lässt nur die Antworten verloren gehen.
 * ua: als welcher Browser sich das Handy ausgibt (UA.android, UA.iphone; ohne: Chromium, wie es ist).
 * alsApp: Die Seite läuft wie die installierte App (display-mode: standalone) statt im Browser.
 * breite: Breite des Bildschirms in CSS-Pixeln.
 * tobi: Das ist Tobis Gerät – dort ist seine Übersicht „Meine Apps“ angemeldet (im gemeinsamen Speicher liegt
 * apps.pass.v1). Nur dort gibt es den Coach, und nur dort fragt die App nicht, ob Tobi die Nutzung sehen darf.
 */
export async function handy(browser, { datenbank = null, test = { tempo: 0, takt: 0.05, ohneWorker: true }, dunkel = false, netz = { an: true }, ua = '', alsApp = false, breite = 360, tobi = false } = {}) {
  const ctx = await browser.newContext({
    viewport: { width: breite, height: 740 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'de-DE',
    colorScheme: dunkel ? 'dark' : 'light', serviceWorkers: test.ohneWorker ? 'block' : 'allow', ...(ua ? { userAgent: ua } : {}),
  });
  await ctx.addInitScript((t) => { window.__TUTTO_TEST = t; }, test);
  if (tobi) await ctx.addInitScript(() => { try { if (!localStorage.getItem('apps.pass.v1')) localStorage.setItem('apps.pass.v1', JSON.stringify('nur-im-test')); } catch { /* ohne Speicher */ } });
  if (alsApp) {
    await ctx.addInitScript(() => {
      const echt = window.matchMedia.bind(window);
      window.matchMedia = (q) => (/display-mode:\s*standalone/.test(q) ? { matches: true, media: q, addEventListener() {}, removeEventListener() {} } : echt(q));
    });
  }
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, OPTIONS' };
  await ctx.route(SUPABASE, async (route) => {
    const req = route.request();
    if (!datenbank || !netz.an) { await route.abort('internetdisconnected'); return; }
    if (req.method() === 'OPTIONS') { await route.fulfill({ status: 204, headers: cors }); return; }
    const name = new URL(req.url()).pathname.split('/').pop();
    const r = await datenbank.ruf(name, req.postDataJSON());
    // netz.verlust: Der Server hat gearbeitet, aber die Antwort kommt nicht an – das Gemeinste, was ein Netz tun kann.
    if (netz.verlust) { await route.abort('connectionreset'); return; }
    await route.fulfill({ status: r.status, contentType: 'application/json', headers: cors, body: JSON.stringify(r.body) });
  });
  const seite = await ctx.newPage();
  const fehler = [];
  seite.on('pageerror', (e) => fehler.push(`Fehler: ${e.message}`));
  seite.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_INTERNET_DISCONNECTED/.test(m.text())) fehler.push(`Konsole: ${m.text()}`); });
  return { ctx, seite, fehler, netz };
}

export const sichtbar = (seite, sel) => seite.locator(sel).isVisible();
/** Läuft gerade ein Spiel gegen einen einzelnen Bot? Am Tisch sitzen dann genau „Du“ und „Bot“. */
export const imTraining = (seite) => seite.evaluate(() => !document.getElementById('s-spiel').hidden
  && [...document.querySelectorAll('#tafel .spieler .n')].map((n) => n.textContent).join('|') === 'Du|Bot');
export const text = async (seite, sel) => (await seite.locator(sel).innerText()).replace(/\s+/g, ' ').trim();

/**
 * Von der Startseite aus gegen Bots spielen, so wie man es antippt: Blatt auf, Stufe und Zahl der Bots wählen
 * (ohne Angabe bleibt, was gemerkt ist), los. weiter: das angefangene Spiel weiterspielen.
 */
export async function gegenBots(seite, { stufe = '', bots = 0, weiter = false } = {}) {
  await seite.click('#bots-knopf');
  await seite.waitForSelector('#blatt-bots:not([hidden])');
  if (stufe) await seite.click(`#bots-stufen [data-stufe="${stufe}"]`);
  if (bots) await seite.click(`[data-bots="${bots}"]`);
  await seite.click(weiter ? '#bots-weiter' : '#bots-start');
  await seite.waitForSelector('#s-spiel:not([hidden])');
}

/** Hat dieses Handy gerade ein Feuerwerk? Dann ist alles Gültige schon ausgewählt, und es geht nur Weiterwürfeln. */
export const hatFeuerwerk = (seite) => seite.evaluate(() => { const k = document.getElementById('k-rechts'); return !k.hidden && !k.disabled && k.dataset.aktion === 'weiter' && document.getElementById('alle-knopf').hidden; });

/** Der Link aus dem Blatt „Freunde einladen“ (knopf: womit es aufgeht); danach ist das Blatt wieder zu. */
export async function einladungsLink(seite, knopf = '#lobby-einladen') {
  await seite.click(knopf);
  await seite.waitForSelector('#blatt-einladen:not([hidden])');
  const link = (await seite.locator('#einladen-link').innerText()).trim();
  await seite.click('#blatt-einladen [data-zu]');
  return link;
}
