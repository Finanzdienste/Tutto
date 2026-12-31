/*
 * Allein gegen Bots (im Code „Training“) im Browser, am Handy (360 × 740): Karten und Würfe sind vorgegeben,
 * damit jede Szene genau das zeigt, was sie zeigen soll. Was der Coach sagen muss, rechnet der Test mit dem
 * Solver selbst aus. Dazu das Blatt „Gegen Bots“: drei Stufen, ein bis drei Bots, weiterspielen oder neu.
 */
import { check, gleich, fertig } from './pruefen.mjs';
import { starteBrowser, starteServer, handy, APP_URL, text, gegenBots, hatFeuerwerk } from './browser.mjs';
import { STAPEL, spielRechnung, pruefeAuswahl } from '../js/logik.js';
import { bewerte } from '../js/coach.js';
import { trainingsTisch } from '../js/tisch.js';

const server = await starteServer();
const browser = await starteBrowser();

/** Zufallswerte, die genau diese Karte bzw. diese Augen ergeben. */
const K = (id) => { if (!STAPEL.some((k) => k.id === id)) throw new Error(id); return id; };      // js/spiel.js nimmt sie beim Namen
const W = (...augen) => augen.map((a) => (a - 0.5) / 6);
const gibVor = (seite, werte) => seite.evaluate((w) => { const q = w.slice(); window.__TUTTO_TEST.zufall(() => (q.length ? q.shift() : Math.random())); }, werte);
/** Was der Coach zu dieser Entscheidung sagen muss. */
function urteil({ karte, punkte = 0, wurf, pos, aktion, a = 0, b = 0, posRunde = 0, schluss = false }) {
  const dp = spielRechnung(a / 50, b / 50, posRunde, schluss);
  return bewerte({ karte, punkte, wurf, liegt: [], klee: 0 }, dp, { a, b, pos: posRunde, schluss }, pruefeAuswahl(wurf, pos), aktion).text.titel;
}
const breite = (seite) => seite.evaluate(() => document.documentElement.scrollWidth);
const dranBin = (seite) => seite.waitForFunction(() => !document.getElementById('alle-knopf').hidden, null, { timeout: 15000 });
const bis = async (f, ms = 15000) => { const t0 = Date.now(); while (!(await f())) { if (Date.now() - t0 > ms) throw new Error('dauert zu lange'); await new Promise((r) => setTimeout(r, 20)); } };
const wuerfel = (seite, pos) => seite.locator(`#wurf [data-pos="${pos}"]`);
const gedrueckt = (seite) => seite.evaluate(() => [...document.querySelectorAll('#wurf .w')].map((w) => (w.getAttribute('aria-pressed') === 'true' ? 1 : 0)).join(''));

// ---------- Startseite ----------
// Den Coach gibt es nur auf Tobis Geräten (unten: ein anderes Handy trainiert ohne ihn).
const h = await handy(browser, { tobi: true });
const s = h.seite;
await s.goto(APP_URL);
check('Startseite: Titel, Tisch aufmachen, gegen Bots, Tutorial, Freunde einladen', (await text(s, '.marke h1')) === 'Tutto' && await s.locator('#tisch-neu').isVisible() && (await text(s, '#bots-knopf')) === 'Gegen Bots Allein, auch ohne Internet'
  && /So geht’s/.test(await text(s, '#tutorial-knopf')) && (await text(s, '#einladen-knopf')) === 'Freunde einladen');
check('Startseite: nichts ragt über den Rand', (await breite(s)) <= 360, await breite(s));
check('Startseite: kein alter Tisch, keine Fehlermeldung', !(await s.locator('#start-zurueck').isVisible()) && !(await s.locator('#start-meldung').isVisible()));
await s.click('[data-blatt="blatt-regeln"]');
check('Regeln gehen auf', await s.locator('#blatt-regeln').isVisible() && /Plus\/Minus/.test(await text(s, '#blatt-regeln')) && /inoffizielle/.test(await text(s, '#blatt-regeln')));
await s.click('#blatt-regeln [data-zu]');
check('… und wieder zu', !(await s.locator('#schleier').isVisible()));

// Das Blatt „Gegen Bots“. Bei Tobi steht es von sich aus auf Schwer – dagegen rechnet der Coach.
const gewaehlt = (seite) => seite.evaluate(() => [document.querySelector('#bots-stufen [aria-checked="true"]')?.dataset.stufe, document.querySelector('[data-bots][aria-pressed="true"]')?.dataset.bots].join());
await s.click('#bots-knopf');
check('Gegen Bots: drei Stufen mit einem Satz dazu, ein bis drei Bots, nichts zum Weiterspielen', (await s.locator('#bots-stufen [role="radio"]').count()) === 3 && (await s.locator('#bots-stufen small').allInnerTexts()).every((t) => t.length > 20)
  && (await s.locator('[data-bots]').count()) === 3 && !(await s.locator('#bots-weiter').isVisible()) && !(await s.locator('#bots-frage').isVisible()) && (await text(s, '#bots-start')) === 'Spiel starten');
gleich('Tobis Gerät: vorausgewählt ist ein Bot auf Schwer', await gewaehlt(s), 'schwer,1');
check('Tobis Gerät: Das Blatt sagt, dass der Coach dabei ist', /Coach/.test(await text(s, '#bots-coach')));
await s.click('[data-bots="2"]');
check('… aber nur gegen einen einzelnen Bot', !(await s.locator('#bots-coach').isVisible()));
await s.click('[data-bots="1"]');
check('das Blatt ragt nicht über den Rand', (await breite(s)) <= 360, await breite(s));
await s.click('#blatt-bots [data-zu]');

// ---------- Szene 1: Bonus 600, Wurf 1 5 2 2 3 4 – zu früh aufgehört ----------
// Gegen Bots zieht die Karte von selbst – deshalb stehen alle Karten und Würfe der vier Szenen vorab fest
// (dazwischen zieht der Bot jedes Mal eine Stop-Karte).
await gibVor(s, [
  K('600'), ...W(1, 5, 2, 2, 3, 4), K('stop'),
  K('x2'), ...W(1, 1, 1, 5, 5, 5), K('stop'),
  K('strasse'), ...W(1, 2, 3, 3, 3, 3), ...W(4, 5, 6), K('stop'),
  K('300'), ...W(2, 2, 2, 2, 5, 6),
]);
await gegenBots(s);
await dranBin(s);
check('Spieltisch: Karte 600, sechs Würfel, du bist dran', (await s.locator('#karte').getAttribute('data-art')) === 'bonus' && /600/.test(await text(s, '#karte')) && (await s.locator('#wurf .w').count()) === 6 && /Du bist dran/.test(await text(s, '#ansage')));
check('gegen „Schwer“ steht die Gewinnchance in der Kopfzeile', /Chance \d+\s?%/.test(await text(s, '#ansage-runde')), await text(s, '#ansage-runde'));
// Der Stapel (Tobi, 31.12.2026: „es soll in jedem Modus ein Stapel leer gespielt werden“): Der Coach zählt mit, und was er weiß, steht da.
gleich('unter den Knöpfen steht, was noch im Stapel liegt', await text(s, '#stapelzeile'), 'Noch 55 Karten im Stapel, 10 Stop (18 %, sonst 18 %), 24 Bonus, 5 ×2, 5 Feuerwerk, 5 Plus/Minus, 5 Straße, 1 Kleeblatt.');
check('… und in der Fußzeile, dass der Coach mitzählt', /^Der Coach zählt die Karten mit und rechnet mit einem Solver für zwei Spieler\. /.test(await text(s, '#spiel-fuss')));
check('Coach wartet auf die erste Entscheidung', await s.locator('#coach').isVisible() && /erste Entscheidung/.test(await text(s, '#urteil-grund')));
check('Knöpfe sind zu, solange nichts gewählt ist', await s.locator('#k-links').isDisabled() && await s.locator('#k-rechts').isDisabled());
await wuerfel(s, 2).click();
gleich('eine einzelne 2 lässt sich nicht wählen', await gedrueckt(s), '000000');
await wuerfel(s, 0).click();
check('die 1 gewählt: 100 Punkte, weiter mit 5', (await gedrueckt(s)) === '100000' && /100 Punkte/.test(await text(s, '#wurf-hinweis')) && /5 Würfel/.test(await text(s, '#k-rechts')) && /100 aufschreiben/.test(await text(s, '#k-links')));
await s.click('#alle-knopf');
check('Alles Gültige: die 1 und die 5', (await gedrueckt(s)) === '110000' && /150 aufschreiben/.test(await text(s, '#k-links')));
await s.click('#k-links');
await s.waitForFunction(() => document.getElementById('urteil-titel').textContent !== 'Coach');
const soll1 = urteil({ karte: '600', wurf: [1, 5, 2, 2, 3, 4], pos: [0, 1], aktion: 'stopp' });
check(`Coach: „${soll1}“ für Aufhören mit 150`, soll1 === 'Nicht optimal' && (await text(s, '#urteil-titel')) === soll1, await text(s, '#urteil-titel'));
check('Coach zeigt, was besser war, mit Begründung und Zahlen', (await s.locator('#vergleich .wer').count()) === 2 && /Besser/.test(await text(s, '#vergleich')) && (await text(s, '#urteil-grund')).length > 40 && /Gewinnchance/.test(await text(s, '#urteil-zahlen')) && /Prozentpunkte/.test(await text(s, '#urteil-marke')));
await s.waitForFunction(() => document.querySelector('#tafel .spieler .punkte').textContent === '150');
check('150 Punkte aufgeschrieben', true);

// ---------- Szene 2: ×2 mit Tutto ----------
await dranBin(s);            // der Bot hatte eine Stop-Karte
check('der Bot hatte Stop: wieder du, Runde 2', /Runde 2/.test(await text(s, '#ansage')));
gleich('zwei Karten weiter: ein Stop und ein ×2 weniger im Stapel', await text(s, '#stapelzeile'), 'Noch 53 Karten im Stapel, 9 Stop (17 %, sonst 18 %), 24 Bonus, 4 ×2, 5 Feuerwerk, 5 Plus/Minus, 5 Straße, 1 Kleeblatt.');
await s.click('#alle-knopf');
check('Tutto erkannt: verdoppeln, aufhören oder neue Karte', /verdoppelt/.test(await text(s, '#wurf-hinweis')) && /3\.000 aufschreiben/.test(await text(s, '#k-links')) && /Neue Karte/.test(await text(s, '#k-rechts')));
const soll2 = urteil({ karte: 'x2', wurf: [1, 1, 1, 5, 5, 5], pos: [0, 1, 2, 3, 4, 5], aktion: 'stopp', a: 150, b: 0 });
await s.click('#k-links');
await s.waitForFunction(() => document.querySelectorAll('#tafel .spieler .punkte')[0].textContent === '3.150');
check(`Coach: „${soll2}“ für Aufhören nach dem Tutto`, (await text(s, '#urteil-titel')) === soll2, await text(s, '#urteil-titel'));
check('Verlauf zählt zwei Entscheidungen', /Verlauf \(2\)/.test(await text(s, '#verlauf-knopf')));

// ---------- Szene 3: Straße ----------
await dranBin(s);
await wuerfel(s, 2).click(); await wuerfel(s, 3).click();
gleich('Straße: von gleichen Zahlen nur eine', await gedrueckt(s), '000100');
await s.click('#alle-knopf');
check('Straße: alle neuen Zahlen, nur Weiterwürfeln', (await gedrueckt(s)) === '111000' && /3 neue Zahlen/.test(await text(s, '#wurf-hinweis')) && !(await s.locator('#k-links').isVisible()) && /3 Würfel/.test(await text(s, '#k-rechts')));
await s.click('#k-rechts');
await dranBin(s);
check('Straße: die Karte zeigt, was schon liegt; drei von sechs Plätzen zur Seite sind voll', (await s.locator('#karte .k-reihe i.da').count()) === 3 && (await s.locator('#seite svg').count()) === 3 && (await s.locator('#seite .platz').count()) === 3);
await s.click('#alle-knopf');
check('Straße fertig: 2.000', /Straße ist fertig/.test(await text(s, '#wurf-hinweis')) && /2\.000 aufschreiben/.test(await text(s, '#k-links')));
await s.click('#k-links');
await s.waitForFunction(() => document.querySelectorAll('#tafel .spieler .punkte')[0].textContent === '5.150');

// ---------- Szene 4: Drillinge gehen zu dritt ----------
await dranBin(s);
gleich('was nicht zählt, liegt blasser da: nur die 6', await s.evaluate(() => [...document.querySelectorAll('#wurf .w')].map((w) => (w.classList.contains('tot') ? 1 : 0)).join('')), '000001');
await wuerfel(s, 0).click();
gleich('Drilling: ein Tipp wählt drei', await gedrueckt(s), '111000');
await wuerfel(s, 3).click();
gleich('die vierte 2 allein geht nicht', await gedrueckt(s), '111000');
await wuerfel(s, 1).click();
gleich('ein Tipp wählt alle drei wieder ab', await gedrueckt(s), '000000');
await wuerfel(s, 4).click();
check('eine 5: 50 Punkte', /50 Punkte/.test(await text(s, '#wurf-hinweis')));
check('nichts ragt über den Rand', (await breite(s)) <= 360, await breite(s));

// ---------- Neu laden: Spiel und Verlauf sind noch da ----------
await s.reload();
await dranBin(s);
check('nach dem Neuladen liegt noch dasselbe im Stapel', /^Noch 49 Karten im Stapel, 7 Stop \(14 %, sonst 18 %\), 23 Bonus, 4 ×2, 5 Feuerwerk, 5 Plus\/Minus, 4 Straße, 1 Kleeblatt\.$/.test(await text(s, '#stapelzeile')), await text(s, '#stapelzeile'));
check('nach dem Neuladen: derselbe Stand, derselbe Wurf, der Verlauf', (await text(s, '#tafel .spieler:first-child .punkte')) === '5.150' && (await s.locator('#wurf .w').count()) === 6 && /Verlauf \(4\)/.test(await text(s, '#verlauf-knopf')) && (await text(s, '#urteil-titel')) !== 'Coach');
await s.click('#verlauf-knopf');
check('Verlauf: vier Einträge mit Urteil', (await s.locator('#verlauf-liste li').count()) === 4 && (await text(s, '#ver-anzahl')) === '4');
await s.locator('#verlauf-liste button').last().click();
check('Verlauf: ein Tipp zeigt die Entscheidung wieder', (await text(s, '#urteil-titel')) === soll1 && /Entscheidung 1 von 4/.test(await text(s, '#urteil-ort')));

// ---------- Menü ----------
await s.click('#menue-knopf');
check('Menü: gegen wen man spielt, Bilanz und Tempo, nichts vom Online-Tisch', (await text(s, '#menue-gegner')) === 'Du spielst gegen einen Bot auf Schwer.' && await s.locator('#menue-bots').isVisible() && await s.locator('#menue-bilanz').isVisible() && await s.locator('#tempo-sofort').isVisible() && !(await s.locator('#menue-spieler').isVisible()) && !(await s.locator('#menue-verlassen').isVisible()) && (await text(s, '#bil-quote')).length > 0);
await s.click('#neu-knopf');
check('Neues Spiel fragt nach, wenn eins läuft', await s.locator('#neu-frage').isVisible());
await s.click('#blatt-menue [data-zu]');
await s.click('#menue-knopf');
await s.click('#menue-start');
check('zur Startseite: Das Spiel lässt sich fortsetzen', await s.locator('#s-start').isVisible() && /Weiterspielen, Runde \d/.test(await text(s, '#bots-knopf-klein')));
await s.click('#bots-knopf');
check('Gegen Bots, angefangen: Weiterspielen ist der große Knopf, „Neues Spiel“ sagt, was verloren geht', /^Weiterspielen Runde \d+ gegen einen Bot auf Schwer$/.test(await text(s, '#bots-weiter')) && (await text(s, '#bots-start')) === 'Neues Spiel' && await s.locator('#bots-frage').isVisible()
  && await s.evaluate(() => document.getElementById('bots-weiter').classList.contains('haupt') && !document.getElementById('bots-start').classList.contains('haupt')), await text(s, '#bots-weiter'));
await s.click('#blatt-bots [data-zu]');

// ---------- Letzter Zug und Ende ----------
const { stand } = trainingsTisch({ id: 'pxxxxxxxxxxxxxxx', name: 'Du' }, 1);
Object.assign(stand.spiel, { stand: [5900, 2000], dran: 0, runde: 7, zugNr: 14 });
// Ein Handy, das zuletzt eine Fassung vor t10 hatte: Die Bilanz steht noch beim Coach, eine Statistik gibt es nicht.
await s.evaluate((d) => { localStorage.removeItem('tutto.statistik'); localStorage.setItem('tutto.training', JSON.stringify(d)); localStorage.setItem('tutto.coach', JSON.stringify({ verlauf: [], zeige: -1, bilanz: { spiele: 4, siege: 1, entscheidungen: 10, optimal: 8 }, gezaehlt: false })); }, { stand, naechsterStarter: 0 });
await s.reload();
await gibVor(s, [K('200'), ...W(1, 2, 2, 3, 3, 4)]);
await gegenBots(s, { weiter: true });
await dranBin(s);
check('5.900 zu 2.000: du bist als Zweiter der Runde dran', (await text(s, '#tafel .spieler:first-child .punkte')) === '5.900' && /Runde 7/.test(await text(s, '#ansage')));
await wuerfel(s, 0).click();
await s.click('#k-links');
await s.waitForSelector('#blatt-ende:not([hidden])');
check('Ende: Du gewinnst mit 6.000', (await text(s, '#ende-h')) === 'Du gewinnst' && /6\.000/.test(await text(s, '#ende-rang li:first-child')) && (await text(s, '#ende-rang li:first-child .wer')) === 'Du');
check('Ende: Coach-Zahlen, „Neues Spiel“, keine Lobby', await s.locator('#ende-zahlen').isVisible() && (await text(s, '#ende-neu')) === 'Neues Spiel' && !(await s.locator('#ende-lobby').isVisible()) && (await text(s, '#ende-anzahl')) === '1');
await s.click('#blatt-ende [data-zu]');
check('nach dem Schließen: Ergebnis steht da und lässt sich wieder öffnen', /Du gewinnst/.test(await text(s, '#warte')) && await s.locator('#warte-knopf').isVisible());
await s.click('#menue-knopf');
check('Bilanz: die von vor t10 ist da, und ein Spiel und ein Sieg mehr', (await text(s, '#bil-spiele')) === '5' && (await text(s, '#bil-siege')) === '2');
// Karte und Wurf des neuen Spiels stehen fest – sonst könnte ein Feuerwerk von selbst Punkte bringen, bevor
// der Test hinsieht. Diesmal fängst du an (der Bot hatte das vorige Spiel begonnen).
await gibVor(s, [K('200'), ...W(1, 2, 2, 3, 3, 4)]);
await s.click('#neu-knopf');
await dranBin(s);
check('Neues Spiel: 0 zu 0 in Runde 1, du fängst an, Verlauf leer', (await text(s, '#verlauf-knopf')) === 'Verlauf' && /Runde 1/.test(await text(s, '#ansage')) && !(await s.locator('#schleier').isVisible())
  && (await text(s, '#tafel .spieler:first-child .punkte')) === '0' && (await text(s, '#tafel .spieler:last-child .punkte')) === '0' && /200/.test(await text(s, '#karte')));

// ---------- Zwei ganze Partien über die Knöpfe ----------
await gibVor(s, []);
let partien = 0;
for (let i = 0; i < 4000 && partien < 2; i++) {
  if (await s.locator('#blatt-ende').isVisible()) { partien++; if (partien < 2) await s.click('#ende-neu'); else break; continue; }
  if (await s.locator('#alle-knopf').isVisible()) {
    await s.click('#alle-knopf');
    const l = s.locator('#k-links');
    if (await l.isVisible() && await l.isEnabled() && Math.random() < 0.45) await l.click(); else await s.click('#k-rechts');
  } else if (await hatFeuerwerk(s)) await s.click('#k-rechts');
  else await s.waitForTimeout(5);
}
check('zwei ganze Partien über die Knöpfe gespielt', partien === 2, partien);
check('dabei kein Fehler in der Seite', h.fehler.length === 0, h.fehler.slice(0, 3));
check('nichts ragt über den Rand (Ergebnis offen)', (await breite(s)) <= 360);

// ---------- Stufen und mehrere Bots ----------
// Tobi, 30.12.2026: „Und man soll natürlich auch gegen bots auf verschiedener schwierigkeitsstufe usw spielen können.“
await s.click('#blatt-ende [data-zu]');
await s.click('#menue-knopf');
await s.click('#menue-bots');
check('aus dem Menü: Stufe und Zahl der Bots ändern, ohne „Weiterspielen“', await s.locator('#blatt-bots').isVisible() && !(await s.locator('#blatt-menue').isVisible()) && !(await s.locator('#bots-weiter').isVisible()));
await gibVor(s, [K('200'), ...W(1, 2, 2, 3, 3, 4), K('stop'), K('stop'), K('stop'), K('300'), ...W(5, 2, 2, 3, 3, 4)]);
await s.click('#bots-stufen [data-stufe="leicht"]');
await s.click('[data-bots="3"]');
gleich('gewählt und gemerkt: drei Bots auf Leicht', [await gewaehlt(s), await s.evaluate(() => { const e = JSON.parse(localStorage.getItem('tutto.einst')); return [e.stufe, e.bots].join(); })], ['leicht,3', 'leicht,3']);
await s.click('#bots-start');
await s.waitForFunction(() => document.querySelectorAll('#tafel .spieler').length === 4);
gleich('vier am Tisch: du und drei Bots mit Namen', await s.locator('#tafel .spieler .n').allInnerTexts(), ['Du', 'Blechi', 'Schraube', 'Funke']);
await dranBin(s);
check('mehrere Bots: kein Coach und keine Gewinnchance, auch bei Tobi nicht', !(await s.locator('#coach').isVisible()) && !/Chance/.test(await text(s, '#ansage')) && (await text(s, '#spiel-fuss')) === '');
check('vier am Tisch: nichts ragt über den Rand', (await breite(s)) <= 360, await breite(s));
await wuerfel(s, 0).click();
await s.click('#k-links');
await s.waitForFunction(() => document.querySelector('#tafel .spieler .punkte').textContent === '100');
await dranBin(s);
check('drei Bots haben gewürfelt (dreimal Stop), dann bist du wieder dran', /Runde 2/.test(await text(s, '#ansage')) && (await text(s, '#tafel .spieler:last-child .punkte')) === '0');
// Mit echten Pausen: Ein Tipp auf „Überspringen“ überspringt alle drei Bots, nicht nur den nächsten.
await gibVor(s, [K('200'), ...W(1, 2, 2, 3, 3, 4), ...W(2, 3, 4, 6, 6), K('200'), ...W(1, 2, 2, 3, 3, 4), ...W(2, 3, 4, 6, 6), K('200'), ...W(1, 2, 2, 3, 3, 4), ...W(2, 3, 4, 6, 6), K('300'), ...W(5, 2, 2, 3, 3, 4)]);
await s.evaluate(() => { window.__TUTTO_TEST.tempo = 1; });
await wuerfel(s, 0).click();
await s.click('#k-links');
await s.waitForFunction(() => /Blechi/.test(document.getElementById('ansage-text').textContent) && !document.getElementById('warte-knopf').hidden && document.getElementById('warte-knopf').textContent === 'Überspringen', null, { timeout: 15000 });
const vorher = Date.now();
await s.click('#warte-knopf');
await s.waitForFunction(() => /Du bist dran/.test(document.getElementById('ansage-text').textContent), null, { timeout: 15000 });
check('„Überspringen“ springt über alle Bots bis zum eigenen Zug', Date.now() - vorher < 2500, Date.now() - vorher);
await s.evaluate(() => { window.__TUTTO_TEST.tempo = 0; });
await dranBin(s);
await s.reload();
await dranBin(s);
gleich('neu geladen: derselbe Tisch mit drei Bots', [(await s.locator('#tafel .spieler').count()), await text(s, '#tafel .spieler:first-child .punkte')], [4, '150']);
await s.click('#menue-knopf');
check('Menü: drei Bots auf Leicht', (await text(s, '#menue-gegner')) === 'Du spielst gegen 3 Bots auf Leicht.' && /Tempo der Bots/.test(await text(s, '#tempo-lab')));
await s.click('#menue-start');
// Eine andere Einstellung gilt erst fürs nächste neue Spiel: Weiterspielen heißt, gegen dieselben Bots.
await s.click('#bots-knopf');
await s.click('#bots-stufen [data-stufe="mittel"]');
await s.click('[data-bots="1"]');
check('angefangen gegen drei auf Leicht – auch wenn inzwischen etwas anderes gewählt ist', /gegen 3 Bots auf Leicht/.test(await text(s, '#bots-weiter')));
await s.click('#bots-weiter');
await s.waitForSelector('#s-spiel:not([hidden])');
gleich('weitergespielt wird gegen dieselben drei', await s.locator('#tafel .spieler').count(), 4);
await s.click('#menue-knopf');
await s.click('#menue-start');
await gibVor(s, [K('200'), ...W(1, 2, 2, 3, 3, 4), K('200'), ...W(1, 2, 2, 3, 3, 4)]);
await gegenBots(s);
await s.waitForFunction(() => document.querySelectorAll('#tafel .spieler').length === 2);
await bis(async () => await s.locator('#alle-knopf').isVisible());
check('neues Spiel: ein Bot auf Mittel – mit Coach, aber ohne Gewinnchance (die stimmt nur gegen einen perfekten Bot)', await s.locator('#coach').isVisible() && !/Chance/.test(await text(s, '#ansage')) && /als spielte der Bot perfekt/.test(await text(s, '#spiel-fuss')));
await s.click('#menue-knopf');
await s.click('#menue-start');

// Ein Spiel, das noch mit der vorigen Fassung angefangen wurde: ohne Stufe am Bot. Es geht weiter, auf Schwer.
await s.evaluate(({ d }) => { for (const p of d.plaetze) delete p.stufe; localStorage.setItem('tutto.training', JSON.stringify({ stand: d, naechsterStarter: 0 })); }, { d: (() => { const { stand: alt } = trainingsTisch({ id: 'pxxxxxxxxxxxxxxx', name: 'Du' }, 0); Object.assign(alt.spiel, { stand: [1200, 900], dran: 0, runde: 4, zugNr: 7 }); return alt; })() });
await s.reload();
await s.click('#bots-knopf');
gleich('ein Spiel aus der vorigen Fassung geht weiter, auf Schwer wie bisher', await text(s, '#bots-weiter'), 'Weiterspielen Runde 4 gegen einen Bot auf Schwer');
// Karte und Wurf stehen fest – sonst käme bei Stop, Feuerwerk oder einer Niete erst der Bot dran.
await gibVor(s, [K('200'), ...W(1, 2, 2, 3, 3, 4)]);
await s.click('#bots-weiter');
await dranBin(s);
gleich('… mit seinem Stand', await s.locator('#tafel .spieler .punkte').allInnerTexts(), ['1.200', '900']);
await s.click('#menue-knopf');
await s.click('#menue-start');
// Unsinn im Speicher (kaputt, zu viele Plätze): Es beginnt einfach ein neues Spiel.
await s.evaluate(() => localStorage.setItem('tutto.training', JSON.stringify({ stand: { f: 1, phase: 'spiel', plaetze: [1, 2, 3, 4, 5, 6, 7], spiel: { stand: [], n: 7 } } })));
await s.reload();
gleich('kaputter Speicher: nichts zum Weiterspielen', await text(s, '#bots-knopf-klein'), 'Allein, auch ohne Internet');
await gegenBots(s, { stufe: 'schwer', bots: 1 });
check('… und ein neues Spiel geht', (await s.locator('#tafel .spieler').count()) === 2);
await s.click('#menue-knopf');
await s.click('#menue-start');
check('auch dabei kein Fehler in der Seite', h.fehler.length === 0, h.fehler.slice(0, 3));

// ---------- Alle anderen: gegen Bots ohne Coach ----------
// Tobi, 30.12.2026: „Lass den Coach nur bei mir einbauen, nicht bei den anderen.“ Auf einem Gerät, auf dem
// „Meine Apps“ nicht angemeldet ist, steht vom Coach nichts da – nicht auf der Startseite, nicht in den Regeln,
// nicht am Tisch und nicht am Ende. Gegen Bots spielen kann man trotzdem.
const g = await handy(browser);
const a = g.seite;
const sichtbarerText = (seite) => seite.evaluate(() => document.body.innerText);
await a.goto(APP_URL);
check('anderes Gerät: Die Startseite sagt nichts vom Coach', !/Coach/i.test(await sichtbarerText(a)) && await a.locator('#bots-knopf').isVisible());
await a.click('#bots-knopf');
check('… das Blatt „Gegen Bots“ auch nicht; vorausgewählt ist ein Bot auf Mittel', !/Coach/i.test(await sichtbarerText(a)) && (await gewaehlt(a)) === 'mittel,1');
await a.click('#blatt-bots [data-zu]');
await a.click('[data-blatt="blatt-regeln"]');
check('… die Regeln auch nicht', !/Coach/i.test(await sichtbarerText(a)) && /Er wird leer gespielt, am Tisch und gegen Bots, und erst dann neu gemischt\./.test(await text(a, '#blatt-regeln')));
await a.click('#blatt-regeln [data-zu]');
await gibVor(a, [K('600'), ...W(1, 5, 2, 2, 3, 4), K('stop'), K('300'), ...W(1, 1, 5, 3, 4, 6)]);
await gegenBots(a, { stufe: 'schwer' });
await dranBin(a);
check('gegen „Schwer“ ohne Coach: kein Coach-Kasten, keine Gewinnchance, kein Hinweis unter dem Tisch', !(await a.locator('#coach').isVisible()) && !(await a.locator('#stapelzeile').isVisible()) && !/Chance/.test(await text(a, '#ansage')) && (await text(a, '#spiel-fuss')) === '' && !/Coach/i.test(await sichtbarerText(a)));
await a.click('#alle-knopf');
await a.click('#k-links');
await dranBin(a);
check('nach einer Entscheidung: weiter kein Urteil, der Zug zählt (150 Punkte)', !(await a.locator('#coach').isVisible()) && (await text(a, '#tafel .spieler:first-child .punkte')) === '150' && !/optimal/i.test(await sichtbarerText(a)));
check('ohne Coach wird nichts bewertet und nichts gemerkt', await a.evaluate(() => { const c = JSON.parse(localStorage.getItem('tutto.coach') || 'null'); return !c || (c.verlauf.length === 0 && c.bilanz.entscheidungen === 0); }));
await a.click('#menue-knopf');
check('Menü ohne Coach: Spiele und Siege, keine Quote', await a.locator('#menue-bilanz').isVisible() && await a.locator('#bil-spiele').isVisible() && !(await a.locator('#bil-quote').isVisible()) && !/optimal/i.test(await text(a, '#blatt-menue')));
// Bis zum Ende: ein Stand kurz vor Schluss, ein Wurf, aufhören. Erst zur Startseite – sonst zöge das Spiel nach
// dem Neuladen von selbst die Karte, bevor der Test sie vorgegeben hat.
await a.click('#menue-start');
await a.waitForSelector('#s-start:not([hidden])');
await a.evaluate((d) => { localStorage.setItem('tutto.training', JSON.stringify(d)); }, { stand, wids: [] });
await a.reload();
await gibVor(a, [K('200'), ...W(1, 2, 2, 3, 3, 4)]);
await gegenBots(a, { weiter: true });
await dranBin(a);
await wuerfel(a, 0).click();
await a.click('#k-links');
await a.waitForSelector('#blatt-ende:not([hidden])');
check('Ende ohne Coach: Ergebnis und „Neues Spiel“, keine Coach-Zahlen, kein Verlauf', (await text(a, '#ende-h')) === 'Du gewinnst' && (await text(a, '#ende-neu')) === 'Neues Spiel'
  && !(await a.locator('#ende-zahlen').isVisible()) && !(await a.locator('#ende-verlauf').isVisible()) && !/Entscheidung|optimal|Coach/i.test(await text(a, '#blatt-ende')));
await a.click('#blatt-ende [data-zu]');
await a.click('#menue-knopf');
check('die Bilanz zählt auch ohne Coach: ein Spiel, ein Sieg', (await text(a, '#bil-spiele')) === '1' && (await text(a, '#bil-siege')) === '1');
await a.click('#menue-start');
await a.waitForSelector('#s-start:not([hidden])');
// Meldet sich Tobi auf diesem Gerät in „Meine Apps“ an, ist der Coach beim nächsten Start da – und nach „Abmelden“ wieder weg.
await a.evaluate(() => localStorage.setItem('apps.pass.v1', JSON.stringify('nur-im-test')));
await a.reload();
await a.click('#bots-knopf');
check('in „Meine Apps“ angemeldet: Das Blatt „Gegen Bots“ kündigt den Coach an', /Coach/.test(await text(a, '#blatt-bots')));
await a.click('#blatt-bots [data-zu]');
// #training (der Kurzbefehl) zeigt das Spiel, das gerade gemerkt ist – hier das beendete.
await a.evaluate(() => { location.hash = '#training'; });
await a.waitForSelector('#s-spiel:not([hidden])');
check('… und am Tisch ist er da (die beendete Partie zeigt jetzt auch ihre Coach-Zahlen)', await a.evaluate(() => !document.getElementById('coach').hidden && !document.getElementById('ende-zahlen').hidden));
await a.evaluate(() => localStorage.removeItem('apps.pass.v1'));
await a.reload();
await a.waitForSelector('#s-spiel:not([hidden])');
check('abgemeldet: Der Coach ist wieder weg', await a.evaluate(() => document.getElementById('coach').hidden && document.getElementById('ende-zahlen').hidden));
check('auch dabei kein Fehler in der Seite', g.fehler.length === 0, g.fehler.slice(0, 3));

await browser.close();
server.close();
fertig('Gegen Bots im Browser');
