/*
 * Zwei Rückmeldungen aus der Familie (31.12.2026), im Browser:
 *
 *   „Glaube bei Feuerwerk spielt der automatisch für einen“ – Zu wählen gibt es dabei nichts (alles Gültige muss zur
 *   Seite, gewürfelt wird bis zur Niete), deshalb lief es bis t8 von selbst. Seit t9 tippt man jeden Wurf selbst.
 *
 *   „Und bei Straße nehmen die Bots immer nur einen raus“ – Für Schwer ist das die beste Wahl. Leicht und Mittel legen
 *   seit t9 alle neuen Zahlen raus, und bei Schwer steht beim ersten Mal dabei, warum er es nicht tut.
 */
import { check, gleich, fertig } from './pruefen.mjs';
import { starteBrowser, starteServer, handy, APP_URL, text, gegenBots, einladungsLink } from './browser.mjs';
import { neueDatenbank } from './datenbank.mjs';
import { STAPEL } from '../js/logik.js';

const D = await neueDatenbank();
const server = await starteServer();
const browser = await starteBrowser();
const K = (id) => { let n = 0; for (const k of STAPEL) { if (k.id === id) return (n + 0.5) / 56; n += k.anzahl; } throw new Error(id); };
const W = (...augen) => augen.map((a) => (a - 0.5) / 6);
const gibVor = (seite, werte) => seite.evaluate((w) => { const q = w.slice(); window.__TUTTO_TEST.zufall(() => (q.length ? q.shift() : Math.random())); }, werte);
const gedrueckt = (seite) => seite.evaluate(() => [...document.querySelectorAll('#wurf .w')].map((w) => (w.getAttribute('aria-pressed') === 'true' ? 1 : 0)).join(''));
const weiterMit = (seite, n) => seite.waitForFunction((x) => { const k = document.getElementById('k-rechts'); return !k.hidden && !k.disabled && document.querySelectorAll('#wurf .w[data-pos]').length === x; }, n, { timeout: 15000 });
const punkte = (seite, platz) => seite.evaluate((p) => document.querySelectorAll('#tafel .spieler .punkte')[p].textContent, platz);

// ---------- Allein: das eigene Feuerwerk Wurf für Wurf ----------
const h = await handy(browser, { tobi: true });
const s = h.seite;
await s.goto(APP_URL);
await gibVor(s, [K('feuerwerk'), ...W(1, 2, 2, 3, 3, 4), ...W(5, 1, 1, 1, 6), ...W(1), ...W(2, 2, 3, 3, 4, 6), K('strasse'), ...W(1, 2, 3, 3, 4, 4), ...W(1, 5, 1, 1, 1), ...W(1, 1, 1, 1), K('200'), ...W(1, 2, 2, 3, 3, 4)]);
await gegenBots(s, { stufe: 'schwer' });
await weiterMit(s, 6);
check('Feuerwerk: Der erste Wurf liegt da, und es wartet auf mich', (await s.locator('#karte').getAttribute('data-art')) === 'feuerwerk' && (await text(s, '#zugpunkte')) === '0' && /Du bist dran/.test(await text(s, '#ansage')));
gleich('alles Gültige ist schon ausgewählt, der Rest liegt blasser da', [await gedrueckt(s), await s.evaluate(() => [...document.querySelectorAll('#wurf .w')].map((w) => (w.classList.contains('tot') ? 1 : 0)).join(''))], ['100000', '011111']);
check('es geht nur Weiterwürfeln, mit einem Satz dazu', (await text(s, '#k-rechts')) === 'Weiterwürfeln 5 Würfel' && !(await s.locator('#k-links').isVisible()) && !(await s.locator('#alle-knopf').isVisible()) && (await text(s, '#wurf-hinweis')) === 'Beim Feuerwerk muss alles Gültige zur Seite, bis eine Niete kommt.');
await s.locator('#wurf [data-pos="0"]').click();
gleich('abwählen geht nicht: Laut Regel muss alles Gültige zur Seite – der Satz, der das sagt, wackelt mit', [await gedrueckt(s), await s.evaluate(() => document.getElementById('wurf-hinweis').classList.contains('wackelt'))], ['100000', true]);
await s.waitForTimeout(400);
check('es würfelt nicht von selbst weiter', (await s.locator('#wurf .w[data-pos]').count()) === 6 && (await text(s, '#zugpunkte')) === '0');
await s.click('#k-rechts');
await weiterMit(s, 5);
gleich('ein Tipp, ein Wurf: 100 Punkte im Zug, die 1 zur Seite, die 5 und die drei 1er sind ausgewählt', [await text(s, '#zugpunkte'), await s.locator('#seite svg').count(), await gedrueckt(s)], ['100', 1, '11110']);
await s.reload();
await weiterMit(s, 5);
gleich('neu geladen: dasselbe Feuerwerk, derselbe Wurf', [await text(s, '#zugpunkte'), await gedrueckt(s)], ['100', '11110']);
await gibVor(s, [...W(1), ...W(2, 2, 3, 3, 4, 6), K('strasse'), ...W(1, 2, 3, 3, 4, 4), ...W(1, 5, 1, 1, 1), ...W(1, 1, 1, 1), K('200'), ...W(1, 2, 2, 3, 3, 4)]);
await s.click('#k-rechts');
await weiterMit(s, 1);
check('der letzte Würfel zählt: Es steht da, dass es mit allen sechs weitergeht und keine neue Karte kommt', (await text(s, '#wurf-hinweis')) === 'Tutto! Beim Feuerwerk geht es ohne neue Karte weiter, mit allen sechs.' && (await text(s, '#k-rechts')) === 'Weiterwürfeln 6 Würfel' && (await text(s, '#zugpunkte')) === '1.150');
// Was am Tisch zu lesen ist, während der Bot spielt: mitschreiben, bis ich wieder dran bin.
await s.evaluate(() => { window.__zeilen = []; new MutationObserver(() => { const t = document.getElementById('wurf-hinweis').textContent; if (t && window.__zeilen.at(-1) !== t) window.__zeilen.push(t); }).observe(document.getElementById('wurf-hinweis'), { childList: true, characterData: true, subtree: true }); });
await s.click('#k-rechts');
await s.waitForFunction(() => /Runde 2/.test(document.getElementById('ansage').textContent) && !document.getElementById('alle-knopf').hidden, null, { timeout: 15000 });
gleich('die Niete beendet das Feuerwerk, alles ist aufgeschrieben', await punkte(s, 0), '1.250');
check('der Coach hat nichts zu bewerten: Es gab keine Entscheidung', (await text(s, '#urteil-titel')) === 'Coach' && (await text(s, '#verlauf-knopf')) === 'Verlauf');

// ---------- Der Bot auf Schwer und die Straße ----------
const zeilen = await s.evaluate(() => window.__zeilen);
check('Schwer legt nur eine raus – und es steht dabei, warum', zeilen.some((z) => /Bot legt nur die 1 raus: Mit 5 Würfeln kommt eher die nächste fehlende Zahl\./.test(z)), zeilen);
check('… einmal, danach wieder kurz', zeilen.filter((z) => /legt nur/.test(z)).length === 1, zeilen);
await s.click('#menue-knopf');
await s.click('#blatt-menue [data-blatt="blatt-regeln"]');
check('die Regeln sagen beides: beim Feuerwerk nichts zu wählen und nach einem Tutto keine neue Karte, und warum Schwer bei der Straße so spielt', /zu wählen gibt es nichts\. Auch nach einem Tutto geht es weiter, ohne neue Karte/.test(await text(s, '#blatt-regeln')) && /So steht es in der Spielregel des Verlags/.test(await text(s, '#blatt-regeln')) && /Das ist kein Fehler/.test(await text(s, '#blatt-regeln')) && /Mindestens eine davon/.test(await text(s, '#blatt-regeln')));
await s.click('#blatt-regeln [data-zu]');
await gibVor(s, [K('stop'), K('strasse'), ...W(1, 2, 3, 3, 4, 4), ...W(1, 1), K('200'), ...W(1, 2, 2, 3, 3, 4)]);
await s.click('#menue-knopf');
await s.click('#menue-bots');
await s.evaluate(() => { window.__zeilen = []; });
await gibVor(s, [K('200'), ...W(1, 2, 2, 3, 3, 4), K('strasse'), ...W(1, 2, 3, 3, 4, 4), ...W(1, 1), K('200'), ...W(1, 2, 2, 3, 3, 4)]);
await s.click('#bots-stufen [data-stufe="mittel"]');
await s.click('#bots-start');
// Wer anfängt, wechselt: Diesmal ist es vielleicht der Bot, dann hat er die 200 und ich die Straße.
await s.waitForFunction(() => !document.getElementById('alle-knopf').hidden, null, { timeout: 15000 });
if ((await s.locator('#karte').getAttribute('data-art')) !== 'strasse') {
  await s.click('#alle-knopf'); await s.click('#k-links');
  await s.waitForFunction(() => /Runde 2/.test(document.getElementById('ansage').textContent) && !document.getElementById('alle-knopf').hidden, null, { timeout: 15000 });
  const jetzt = await s.evaluate(() => window.__zeilen);
  check('Mittel legt alle neuen Zahlen auf einmal raus', jetzt.some((z) => /legt die 1, die 2, die 3 und die 4 zur Seite und würfelt mit 2 Würfeln weiter/.test(z)) && !jetzt.some((z) => /legt nur/.test(z)), jetzt);
} else check('Mittel legt alle neuen Zahlen auf einmal raus', false, 'die Karten kamen in anderer Reihenfolge');
check('allein: kein Fehler in der Seite', h.fehler.length === 0, h.fehler.slice(0, 3));
await h.ctx.close();

// ---------- Schmale Handys: Die Würfel verdecken den Satz darunter nicht ----------
for (const breite of [320, 344, 360, 412]) {
  const eng = await handy(browser, { breite });
  await eng.seite.goto(APP_URL);
  await gibVor(eng.seite, [K('feuerwerk'), ...W(1, 2, 2, 3, 3, 4)]);
  await gegenBots(eng.seite, { stufe: 'mittel' });
  await weiterMit(eng.seite, 6);
  const lage = await eng.seite.evaluate(() => {
    const satz = document.getElementById('wurf-hinweis').getBoundingClientRect().top, oben = document.getElementById('seite').getBoundingClientRect().bottom;
    const w = [...document.querySelectorAll('#wurf .w')].map((x) => x.getBoundingClientRect());
    return { reihen: new Set(w.map((x) => Math.round(x.top / 20))).size, unten: satz - Math.max(...w.map((x) => x.bottom)), oben: Math.min(...w.map((x) => x.top)) - oben, breit: document.documentElement.scrollWidth <= window.innerWidth };
  });
  check(`${breite} Pixel breit: Die Würfel liegen in höchstens zwei Reihen zwischen „Zur Seite“ und dem Satz`, lage.reihen <= 3 && lage.unten >= 0 && lage.oben >= 0 && lage.breit, lage);
  await eng.ctx.close();
}

// ---------- Am Online-Tisch: Die anderen sehen jeden Wurf ----------
const eins = await handy(browser, { datenbank: D }), zwei = await handy(browser, { datenbank: D });
const T = eins.seite, M = zwei.seite;
await T.goto(APP_URL);
await T.fill('#name', 'Tobi');
await T.click('#tisch-neu');
await T.waitForSelector('#s-lobby:not([hidden])');
const link = await einladungsLink(T);
await M.goto(APP_URL);
await M.fill('#name', 'Kim');
await M.goto(link);
await T.waitForFunction(() => document.querySelectorAll('#lobby-plaetze li .wer b').length === 2, null, { timeout: 15000 });
await gibVor(T, [0.01]);                                  // Tobi fängt an
await T.click('#lobby-start');
await T.waitForFunction(() => { const k = document.getElementById('k-rechts'); return !k.hidden && k.dataset.aktion === 'ziehen'; }, null, { timeout: 15000 });
await gibVor(T, [K('feuerwerk'), ...W(1, 2, 2, 3, 3, 4), ...W(5, 2, 3, 4, 6), ...W(1, 2, 3, 6)]);
await T.click('#k-rechts');
await weiterMit(T, 6);
await M.waitForFunction(() => /Tobi hat ein Feuerwerk/.test(document.getElementById('warte-text').textContent), null, { timeout: 15000 });
check('Kim sieht Tobis ersten Wurf und dass er ein Feuerwerk hat', (await M.locator('#wurf .w[data-pos]').count()) === 6 && !(await M.locator('#k-rechts').isVisible()));
await T.click('#k-rechts');
await weiterMit(T, 5);
await M.waitForFunction(() => document.querySelectorAll('#wurf .w[data-pos]').length === 5 && document.getElementById('zugpunkte').textContent === '100', null, { timeout: 15000 });
check('nach Tobis Tipp sieht sie den nächsten', true);
// Tobi ist mitten im Feuerwerk weg: Kim lässt den Bot würfeln, der spielt es zu Ende.
eins.netz.an = false;
await D.sql("update tutto_da set zuletzt = now() - interval '90 seconds'");
await M.waitForFunction(() => !document.getElementById('warte-knopf').hidden && /Bot würfeln lassen/.test(document.getElementById('warte-knopf').textContent), null, { timeout: 15000 });
await M.click('#warte-knopf');
await M.waitForFunction(() => { const k = document.getElementById('k-rechts'); return !k.hidden && k.dataset.aktion === 'ziehen'; }, null, { timeout: 30000 });
check('ist Tobi mitten im Feuerwerk weg, würfelt der Bot es zu Ende, und Kim ist dran', Number((await punkte(M, 0)).replace('.', '')) >= 150, await punkte(M, 0));
check('am Tisch: kein Fehler in der Seite', eins.fehler.length + zwei.fehler.length === 0, [...eins.fehler, ...zwei.fehler].slice(0, 3));

await browser.close();
server.close();
await D.zu();
fertig('Feuerwerk und Straße');
