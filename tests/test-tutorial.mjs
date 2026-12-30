/*
 * Das Tutorial (Tobi, 30.12.2026: „Und es soll natürlich ein tutorial geben“).
 *
 * Erst ohne Browser: Karten, Würfe und Texte passen zusammen – jede Zahl, die ein Schritt nennt, kommt aus den
 * Regeln (js/spiel.js), und am Ende ist nichts übrig. Dann im Browser, am Handy: alle Schritte durch, und in
 * jedem geht nur das, was der Text sagt. Dazu Abbrechen, die Zurück-Taste, Neuladen, wenig Höhe – und dass das
 * Tutorial kein Spiel ist: nichts in der Bilanz, das angefangene Spiel bleibt liegen, kein Coach.
 */
import { check, gleich, fertig } from './pruefen.mjs';
import { starteBrowser, starteServer, handy, APP_URL, text, gegenBots } from './browser.mjs';
import { ABLAUF, SCHRITTE, SCHRITTE_ZAHL } from '../js/tutorial.js';
import { TutorialSitzung } from '../js/sitzung.js';
import { pruefeWahl } from '../js/spiel.js';
import { trainingsTisch } from '../js/tisch.js';

// ---------- Ohne Browser: Ablauf, Regeln und Texte ----------
{
  const s = new TutorialSitzung({ ich: { id: 'pich000000000000', name: 'Du' }, ablauf: ABLAUF });
  s.start();
  const zahlen = (satz) => [...satz.matchAll(/\d+(?:\.\d{3})*/g)].map((m) => Number(m[0].replace('.', '')));
  const gesehen = [];
  s.an('bilder', (b) => gesehen.push(...b));
  let ok = true, grund = '';
  const muss = (was, wahr) => { if (!wahr && ok) { ok = false; grund = was; } };
  let nr = 0;
  for (const st of SCHRITTE) {
    nr++;
    const l = s.lage, sp = s.stand.spiel, z = sp.zug;
    const wo = `Schritt ${nr} „${st.titel}“`;
    if (st.art === 'ziehen') {
      muss(`${wo}: Du ziehst eine Karte`, l.amZug && z.phase === 'karte');
      if (/Stop-Karte/.test(st.titel)) muss(`${wo}: der Bot hatte Stop`, gesehen.some((b) => b.karte === 'stop' && b.platz === 1));
      if (/Niete/.test(st.text)) muss(`${wo}: der Bot hatte eine Niete`, gesehen.filter((b) => b.art === 'wurf' && b.platz === 1).at(-1)?.niete === true);
      await s.tu({ art: 'karte' });
    } else if (st.art === 'wahl') {
      const wahl = l.amZug && z.phase === 'wahl' ? pruefeWahl(sp, st.tippe) : null;
      muss(`${wo}: Die genannten Würfel dürfen zur Seite`, !!wahl);
      if (!wahl) break;
      const rest = z.wuerfel - wahl.k;
      // Was der Text an Punkten nennt, bringt diese Auswahl wirklich – die Karte nur bei einem Tutto. Einzeln
      // dürfen die 1 und die 5 vorkommen, wo erklärt wird, was sie zählen.
      const genannt = zahlen(st.text).filter((x) => x >= 50);
      const stimmt = new Set([wahl.pts, ...(/Einzeln/.test(st.text) ? [100, 50] : []), ...(rest === 0 ? [Number(z.karte)] : [])]);
      muss(`${wo}: Die Punkte im Text (${genannt.join(', ')}) stimmen`, genannt.length > 0 && genannt.every((x) => stimmt.has(x)));
      const wort = { 0: 'alle sechs', 3: 'drei', 4: 'vier' }[rest];
      if (st.aktion === 'weiter') muss(`${wo}: „mit ${wort} weiter“`, new RegExp(wort).test(st.text));
      if (/Tutto/.test(st.titel) && st.aktion === 'stopp') muss(`${wo}: Es ist ein Tutto`, rest === 0 && /alle sechs/.test(st.text));
      await s.tu({ art: 'wahl', positionen: st.tippe, aktion: st.aktion });
    } else if (st.art === 'info') {
      muss(`${wo}: Der Bot ist dran und wartet`, l.automatisch);
      muss(`${wo}: Dein Stand (${sp.stand[0]}) steht im Text`, zahlen(st.text).includes(sp.stand[0]));
      if (st.titel === 'Niete') muss(`${wo}: Die verlorenen Punkte stehen im Text`, zahlen(st.text).includes(gesehen.filter((b) => b.art === 'aus').at(-1).verloren));
      await s.weiter();
    } else muss(`${wo}: kommt zuletzt`, st === SCHRITTE.at(-1));
  }
  check('jeder Schritt passt zu Karten, Würfen und Regeln, und die Zahlen in den Texten stimmen', ok, grund);
  gleich('am Ende steht es 1.500 zu 0', s.stand.spiel.stand, [1500, 0]);
  check('keine vorgegebene Karte und kein Wurf bleibt übrig', s.vorgabe.karten.length === 0 && s.vorgabe.wuerfe.length === 0, s.vorgabe);
  check('gezeigt werden: aufschreiben, Niete, Stop und Tutto', ['gebucht', 'niete', 'stop'].every((g) => gesehen.some((b) => b.art === 'aus' && b.grund === g)) && gesehen.some((b) => b.art === 'tutto'));
  gleich('die Zählung in der Kopfzeile: alle Schritte ohne das Ende', SCHRITTE_ZAHL, SCHRITTE.filter((x) => x.art !== 'ende').length);
  s.ende();
}

// ---------- Im Browser ----------
const server = await starteServer();
const browser = await starteBrowser();
const lies = (seite, key) => seite.evaluate((k) => { const t = localStorage.getItem(k); return t ? JSON.parse(t) : null; }, key);
const bereit = (seite, titel) => seite.waitForFunction((t) => document.getElementById('tutor-titel').textContent === t && !document.getElementById('tutor').classList.contains('wartet'), titel, { timeout: 15000 });
const marken = (seite) => seite.evaluate(() => [...document.querySelectorAll('#s-spiel .zeig')].map((e) => e.id || `w${e.dataset.pos}`).join());
const gewaehlt = (seite) => seite.evaluate(() => [...document.querySelectorAll('#wurf .w[aria-pressed="true"]')].map((w) => Number(w.dataset.pos)));
const breite = (seite) => seite.evaluate(() => document.documentElement.scrollWidth);

/** Tut, was der Schritt verlangt. */
async function macheSchritt(seite, st) {
  await bereit(seite, st.titel);
  if (st.art === 'wahl') {
    for (let i = 0; i < 6; i++) {
      const fehlt = seite.locator('#wurf .w.zeig');
      if (!(await fehlt.count())) break;
      await fehlt.first().click();
    }
    await seite.click(st.aktion === 'stopp' ? '#k-links' : '#k-rechts');
  } else if (st.art !== 'ende') await seite.click('#k-rechts');
}

const h = await handy(browser);
const s = h.seite;
await s.goto(APP_URL);
check('neu hier: Die Startseite bietet das Tutorial groß an', await s.locator('#start-neu').isVisible() && await s.locator('#tutorial-knopf').isVisible());
await s.click('#start-neu-knopf');
await s.waitForSelector('#tutor:not([hidden])');
check('das Tutorial steht statt der Kopfzeile am echten Spieltisch', await s.locator('#s-spiel').isVisible() && !(await s.locator('#spielkopf').isVisible()) && (await s.locator('#tafel .spieler').count()) === 2);

let nr = 0, zuBreit = 0, zuLang = [], falscheTipps = 0, falscheKnoepfe = 0, alles = 0;
for (const st of SCHRITTE) {
  nr++;
  await bereit(s, st.titel);
  zuBreit = Math.max(zuBreit, await breite(s));
  if (await s.evaluate(() => { const p = document.getElementById('tutor-text'); return p.offsetHeight > parseFloat(window.getComputedStyle(p).lineHeight) * 3 + 1; })) zuLang.push(st.titel);
  if (await s.locator('#alle-knopf').isVisible()) alles++;
  if (st.art === 'ende') break;
  gleich(`Schritt ${nr}: Nummer, Text und was pulsiert`, [await text(s, '#tutor-nr'), await text(s, '#tutor-text'), await marken(s)],
    [`Schritt ${nr} von ${SCHRITTE_ZAHL}`, st.text, st.art === 'wahl' ? st.tippe.map((p) => `w${p}`).join() : 'k-rechts']);
  if (st.art === 'wahl') {
    // Alles andere als das Verlangte tut nichts: weder ein anderer Würfel noch ein Knopf.
    for (const w of await s.locator('#wurf [data-pos]').all()) {
      const pos = Number(await w.getAttribute('data-pos'));
      if (!st.tippe.includes(pos)) { await w.click(); if ((await gewaehlt(s)).length) falscheTipps++; }
    }
    if (await s.locator('#k-links').isEnabled() || await s.locator('#k-rechts').isEnabled()) falscheKnoepfe++;
    await s.locator(`#wurf [data-pos="${st.tippe[0]}"]`).click();
    const drilling = (await gewaehlt(s)).length === st.tippe.length;
    if (!drilling) {
      if (await s.locator('#k-links').isEnabled() || await s.locator('#k-rechts').isEnabled()) falscheKnoepfe++;
      for (const p of st.tippe.slice(1)) if (!(await gewaehlt(s)).includes(p)) await s.locator(`#wurf [data-pos="${p}"]`).click();
    }
    const [richtig, falsch] = st.aktion === 'stopp' ? ['#k-links', '#k-rechts'] : ['#k-rechts', '#k-links'];
    if (!(await s.locator(richtig).isEnabled()) || await s.locator(falsch).isEnabled() || `#${await marken(s)}` !== richtig) falscheKnoepfe++;
    await s.click(richtig);
  } else await s.click('#k-rechts');
}
check('andere Würfel als die genannten lassen sich nicht wählen', falscheTipps === 0, falscheTipps);
check('offen und markiert ist immer nur der richtige Knopf, und erst, wenn die Würfel stimmen', falscheKnoepfe === 0, falscheKnoepfe);
check('„Alles Gültige“ gibt es im Tutorial nicht – man soll es selbst antippen', alles === 0);
gleich('kein Text länger als drei Zeilen', zuLang, []);
check('nichts ragt über den Rand', zuBreit <= 360, zuBreit);
check('am Ende: 1.500 zu 0, „Geschafft“, zwei Wege weiter', (await text(s, '#tutor-nr')) === 'Geschafft' && (await text(s, '#tafel .spieler:first-child .punkte')) === '1.500' && (await text(s, '#tafel .spieler:last-child .punkte')) === '0'
  && /^Startseite/.test(await text(s, '#k-links')) && /^Gegen Bots/.test(await text(s, '#k-rechts')) && !(await s.locator('#tutor-raus').isVisible()));
await s.click('#k-rechts');
await s.waitForSelector('#blatt-bots:not([hidden])');
check('„Gegen Bots“ führt gleich zur Auswahl der Bots', await s.locator('#s-start').isVisible() && await s.locator('#bots-stufen').isVisible());
await s.click('#blatt-bots [data-zu]');
check('durchgespielt: gemerkt, „Neu bei Tutto?“ ist weg, die Kachel „So geht’s“ bleibt', (await lies(s, 'tutto.tutorial')) === 'fertig' && !(await s.locator('#start-neu').isVisible()) && await s.locator('#tutorial-knopf').isVisible());
check('das Tutorial ist kein Spiel: nichts gemerkt, nichts in der Bilanz', (await lies(s, 'tutto.training')) === null && (await lies(s, 'tutto.coach')) === null);

// Noch einmal, und diesmal abbrechen: „fertig“ bleibt „fertig“.
await s.click('#tutorial-knopf');
await macheSchritt(s, SCHRITTE[0]);
await bereit(s, SCHRITTE[1].titel);
await s.click('#tutor-raus');
await s.waitForSelector('#s-start:not([hidden])');
check('abgebrochen beim zweiten Mal: Es bleibt bei „fertig“', (await lies(s, 'tutto.tutorial')) === 'fertig');
await s.click('#tutorial-knopf');
await bereit(s, SCHRITTE[0].titel);
check('neu gestartet beginnt es von vorn', (await text(s, '#tutor-nr')) === `Schritt 1 von ${SCHRITTE_ZAHL}` && (await text(s, '#zugpunkte')) === '0');
await macheSchritt(s, SCHRITTE[0]);
await macheSchritt(s, SCHRITTE[1]);
await s.goBack();
await s.waitForSelector('#s-start:not([hidden])');
check('die Zurück-Taste führt zur Startseite', !(await s.locator('#tutor').isVisible()));
await s.click('#tutorial-knopf');
await macheSchritt(s, SCHRITTE[0]);
await s.reload();
check('neu geladen: Startseite, kein halbes Tutorial', await s.locator('#s-start').isVisible() && !(await s.locator('#s-spiel').isVisible()));

// Ein Spiel gegen einen Bot danach hat wieder die normale Kopfzeile, und das Tutorial lässt es in Ruhe.
const { stand } = trainingsTisch({ id: 'pxxxxxxxxxxxxxxx', name: 'Du' }, 0, 'mittel');
Object.assign(stand.spiel, { stand: [1250, 800], dran: 0, runde: 5, zugNr: 9 });
await s.evaluate((d) => localStorage.setItem('tutto.training', JSON.stringify(d)), { stand, naechsterStarter: 1 });
await s.reload();
await s.click('#tutorial-knopf');
for (const st of SCHRITTE.slice(0, 4)) await macheSchritt(s, st);
await bereit(s, SCHRITTE[4].titel);
await s.click('#tutor-raus');
gleich('das angefangene Spiel liegt noch da', [(await lies(s, 'tutto.training')).stand.spiel.stand, await text(s, '#bots-knopf-klein')], [[1250, 800], 'Weiterspielen, Runde 5']);
await gegenBots(s, { weiter: true });
check('danach am Tisch: wieder die Kopfzeile mit Menü, kein Tutorial', await s.locator('#spielkopf').isVisible() && await s.locator('#menue-knopf').isVisible() && !(await s.locator('#tutor').isVisible()));
check('kein Fehler in der Seite', h.fehler.length === 0, h.fehler.slice(0, 3));

// „Kenn ich“ und Abbrechen beim ersten Mal: Die große Karte ist weg, der Weg zum Tutorial bleibt.
const g = await handy(browser, { dunkel: true });
await g.seite.goto(APP_URL);
await g.seite.click('#start-neu-weg');
check('„Kenn ich“: Die große Karte ist weg und kommt nicht wieder', !(await g.seite.locator('#start-neu').isVisible()) && (await lies(g.seite, 'tutto.tutorial')) === 'weg');
await g.seite.reload();
check('… auch nach dem Neuladen nicht; „So geht’s“ steht weiter da', !(await g.seite.locator('#start-neu').isVisible()) && await g.seite.locator('#tutorial-knopf').isVisible());
const g2 = await handy(browser);
await g2.seite.goto(APP_URL);
await g2.seite.click('#start-neu-knopf');
await macheSchritt(g2.seite, SCHRITTE[0]);
await g2.seite.click('#tutor-raus');
check('beim ersten Mal abgebrochen: gilt als abgewinkt', (await lies(g2.seite, 'tutto.tutorial')) === 'weg' && !(await g2.seite.locator('#start-neu').isVisible()));

// Wenig Höhe (Browser mit Adresszeile): Alles passt ohne Wischen. Auf Tobis Gerät: kein Coach im Tutorial.
const klein = await handy(browser, { tobi: true });
await klein.seite.setViewportSize({ width: 360, height: 640 });
await klein.seite.goto(APP_URL);
await klein.seite.click('#tutorial-knopf');
let zuHoch = 0, coach = 0;
for (const st of SCHRITTE) {
  await bereit(klein.seite, st.titel);
  zuHoch = Math.max(zuHoch, await klein.seite.evaluate(() => document.documentElement.scrollHeight - window.innerHeight));
  if (/Coach|Chance/.test(await klein.seite.evaluate(() => document.getElementById('s-spiel').innerText))) coach++;
  if (st.art !== 'ende') await macheSchritt(klein.seite, st);
}
check('360 × 640: Text, Tisch und Knöpfe passen in jedem Schritt auf den Bildschirm', zuHoch <= 0, zuHoch);
check('Tobis Gerät: im Tutorial kein Coach und keine Gewinnchance', coach === 0, coach);
await klein.seite.click('#k-links');
check('„Startseite“ am Ende', await klein.seite.locator('#s-start').isVisible() && !(await klein.seite.locator('#schleier').isVisible()) && (await lies(klein.seite, 'tutto.tutorial')) === 'fertig');
for (const [name, x] of [['dunkel', g], ['abgebrochen', g2], ['klein', klein]]) check(`kein Fehler in der Seite (${name})`, x.fehler.length === 0, x.fehler.slice(0, 3));

await browser.close();
server.close();
fertig('Tutorial');
