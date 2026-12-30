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

/**
 * Ein Handy. datenbank: Dahin gehen die Aufrufe an den Server (ohne: kein Netz zum Server).
 * test: landet als window.__TUTTO_TEST in der Seite – {tempo: 0} ohne Pausen, {takt: 0.05} schnelleres Nachsehen,
 * {ohneWorker: true} ohne Service Worker.
 */
export async function handy(browser, { datenbank = null, test = { tempo: 0, takt: 0.05, ohneWorker: true }, dunkel = false, netz = { an: true } } = {}) {
  const ctx = await browser.newContext({
    viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'de-DE',
    colorScheme: dunkel ? 'dark' : 'light', serviceWorkers: test.ohneWorker ? 'block' : 'allow',
  });
  await ctx.addInitScript((t) => { window.__TUTTO_TEST = t; }, test);
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, OPTIONS' };
  await ctx.route(SUPABASE, async (route) => {
    const req = route.request();
    if (!datenbank || !netz.an) { await route.abort('internetdisconnected'); return; }
    if (req.method() === 'OPTIONS') { await route.fulfill({ status: 204, headers: cors }); return; }
    const name = new URL(req.url()).pathname.split('/').pop();
    const r = await datenbank.ruf(name, req.postDataJSON());
    await route.fulfill({ status: r.status, contentType: 'application/json', headers: cors, body: JSON.stringify(r.body) });
  });
  const seite = await ctx.newPage();
  const fehler = [];
  seite.on('pageerror', (e) => fehler.push(`Fehler: ${e.message}`));
  seite.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_INTERNET_DISCONNECTED/.test(m.text())) fehler.push(`Konsole: ${m.text()}`); });
  return { ctx, seite, fehler, netz };
}

export const sichtbar = (seite, sel) => seite.locator(sel).isVisible();
export const text = async (seite, sel) => (await seite.locator(sel).innerText()).replace(/\s+/g, ' ').trim();
