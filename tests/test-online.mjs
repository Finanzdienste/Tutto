/*
 * Der Online-Tisch im Browser: vier Handys (360 × 740) an einem Tisch, dahinter das echte SQL in PGlite.
 * Vom Aufmachen über Einladung, Lobby, eine ganze Partie, jemand ist weg, jemand steigt ein, bis zum Ergebnis,
 * der nächsten Partie und dem Verlassen.
 */
import { check, gleich, fertig } from './pruefen.mjs';
import { starteBrowser, starteServer, handy, APP_URL, text, einladungsLink, hatFeuerwerk } from './browser.mjs';
import { neueDatenbank } from './datenbank.mjs';

const D = await neueDatenbank();
const server = await starteServer();
const browser = await starteBrowser();
const neu = () => handy(browser, { datenbank: D });
const tobi = await neu(), kim = await neu(), jo = await neu(), lea = await neu();
const T = tobi.seite, K = kim.seite, J = jo.seite, L = lea.seite;
const breite = (seite) => seite.evaluate(() => document.documentElement.scrollWidth);
const inLobby = (seite) => seite.waitForSelector('#s-lobby:not([hidden])', { timeout: 15000 });
const amTisch = (seite) => seite.waitForSelector('#s-spiel:not([hidden])', { timeout: 15000 });
const plaetze = (seite) => seite.evaluate(() => [...document.querySelectorAll('#lobby-plaetze li .wer b')].map((b) => b.textContent));
const tafel = (seite) => seite.evaluate(() => [...document.querySelectorAll('#tafel .spieler')].map((e) => `${e.querySelector('.n').textContent}:${e.querySelector('.punkte').textContent}`));
const dran = (seite) => seite.evaluate(() => { const e = document.querySelector('#tafel .spieler[data-dran="true"] .n'); return e ? e.textContent : ''; });
const bis = async (was, f, ms = 20000) => {
  const t0 = Date.now();
  for (;;) { if (await f()) return true; if (Date.now() - t0 > ms) { check(`dauert zu lange: ${was}`, false); return false; } await new Promise((r) => setTimeout(r, 30)); }
};
/** Tut auf diesem Handy, was gerade dran ist: Karte ziehen oder Würfel wählen und entscheiden. */
async function zug(seite) {
  try {
    const r = seite.locator('#k-rechts');
    if (await r.isVisible() && await r.isEnabled() && (await r.getAttribute('data-aktion')) === 'ziehen') { await r.click({ timeout: 800 }); return true; }
    if (await seite.locator('#alle-knopf').isVisible()) {
      await seite.click('#alle-knopf', { timeout: 800 });
      const l = seite.locator('#k-links');
      if (await l.isVisible() && await l.isEnabled() && Math.random() < 0.5) await l.click({ timeout: 800 }); else await r.click({ timeout: 800 });
      return true;
    }
    if (await hatFeuerwerk(seite)) { await r.click({ timeout: 800 }); return true; }
  } catch { /* inzwischen hat sich der Tisch geändert */ }
  return false;
}
/** Lässt die genannten Handys spielen, bis die Bedingung gilt. */
async function spieleBis(was, handys, f, ms = 60000) {
  const t0 = Date.now();
  for (;;) {
    if (await f()) return true;
    if (Date.now() - t0 > ms) { check(`dauert zu lange: ${was}`, false); return false; }
    let getan = false;
    for (const s of handys) getan = (await zug(s)) || getan;
    if (!getan) await new Promise((r) => setTimeout(r, 25));
  }
}

// ---------- Tisch aufmachen ----------
await T.goto(APP_URL);
await T.click('#tisch-neu');
check('ohne Namen geht kein Tisch auf', await T.locator('#start-meldung').isVisible() && /Namen/.test(await text(T, '#start-meldung')));
await T.fill('#name', '  Tobi  ');
await T.click('#tisch-neu');
await inLobby(T);
gleich('Lobby: Tobi sitzt allein am Tisch', await plaetze(T), ['Tobi']);
check('Lobby des Gastgebers: Titel, Start noch zu, Bot-Knopf da', (await text(T, '#lobby-titel')) === 'Dein Tisch' && await T.locator('#lobby-start').isDisabled() && await T.locator('#lobby-bot').isVisible() && /Zu zweit/.test(await text(T, '#lobby-hinweis')));
const link = await einladungsLink(T);
check('Einladung: Adresse der App mit dem Code hinter dem #', /^http:\/\/127\.0\.0\.1:\d+\/#tisch=[a-z2-9]{4}-[a-z2-9]{4}-[a-z2-9]{4}$/.test(link), link);

// ---------- Kim kommt über den Link und hat noch keinen Namen ----------
await K.goto(link);
await K.waitForSelector('#start-zurueck:not([hidden])');
check('eingeladen ohne Namen: Die App fragt danach', /eingeladen/.test(await text(K, '#start-zurueck-titel')) && (await text(K, '#start-zurueck-knopf')) === 'An den Tisch');
check('der Code steht nicht mehr in der Adresse', !(await K.evaluate(() => location.href)).includes('tisch='));
await K.fill('#name', 'Kim');
await K.click('#start-zurueck-knopf');
await inLobby(K);
await bis('Kim am Tisch', async () => (await plaetze(T)).length === 2);
gleich('Kim sitzt mit am Tisch', await plaetze(K), ['Tobi', 'Kim']);
check('Lobby des Gasts: kein Start, kein Bot-Knopf, wartet auf Tobi', (await text(K, '#lobby-titel')) === 'Tisch von Tobi' && !(await K.locator('#lobby-start').isVisible()) && !(await K.locator('#lobby-bot').isVisible()) && /Tobi startet/.test(await text(K, '#lobby-hinweis')) && (await K.locator('#lobby-plaetze [data-was="entfernen"], #lobby-plaetze [data-was="stufe"]').count()) === 0 && await K.locator('#lobby-einladen').isVisible());

// ---------- Jo tippt die Einladung ein und heißt erst einmal wie Kim ----------
await J.goto(APP_URL);
await J.fill('#name', 'Kim');
await J.click('#tisch-code-knopf');
await J.fill('#tisch-code', 'kein code');
await J.click('#tisch-code-form button');
check('Unsinn im Einladungsfeld: verständliche Meldung', /keine Einladung/.test(await text(J, '#start-meldung')));
await J.fill('#tisch-code', link);
await J.click('#tisch-code-form button');
await inLobby(J);
await bis('Jo am Tisch', async () => (await plaetze(T)).length === 3);
gleich('gleicher Name bekommt eine Nummer', await plaetze(T), ['Tobi', 'Kim', 'Kim 2']);
await J.click('#lobby-plaetze [data-was="umbenennen"]');
await J.fill('#lobby-name', 'Jo');
await J.click('#lobby-beitreten-form button');
check('umbenennen kommt bei allen an', await bis('Jo umbenannt', async () => (await plaetze(K))[2] === 'Jo' && (await plaetze(T))[2] === 'Jo'));

// ---------- Bots ----------
const sagtBot = async (seite) => (await seite.locator('#lobby-plaetze li small').allInnerTexts()).find((t) => /Bot/.test(t)) || '';
await T.click('#lobby-bot');
await bis('Bot da', async () => (await plaetze(K)).length === 4);
gleich('ein neuer Bot spielt mittel – das sehen alle', [await sagtBot(T), await sagtBot(K)], ['Bot, spielt mittel', 'Bot, spielt mittel']);
check('ändern kann das nur der Gastgeber', (await T.locator('#lobby-plaetze [data-was="stufe"]').count()) === 1 && (await K.locator('#lobby-plaetze [data-was="stufe"]').count()) === 0);
await T.click('#lobby-plaetze [data-was="stufe"]');
check('das Blatt des Bots: sein Name, drei Stufen, Mittel ist gewählt', (await text(T, '#stufe-h')) === 'Blechi' && (await T.locator('#stufe-stufen [role="radio"]').count()) === 3 && (await T.locator('#stufe-stufen [aria-checked="true"]').getAttribute('data-stufe')) === 'mittel');
await T.click('#stufe-stufen [data-stufe="leicht"]');
await bis('die neue Stufe kommt bei allen an', async () => (await Promise.all([T, K, J].map(sagtBot))).every((t) => t === 'Bot, spielt leicht'));
check('ein Tipp ändert die Stufe und schließt das Blatt', !(await T.locator('#schleier').isVisible()));
await T.click('#lobby-plaetze [data-was="stufe"]');
await T.click('#stufe-entfernen');
await bis('Bot weg', async () => (await plaetze(K)).length === 3);
await T.click('#lobby-bot');
await bis('Bot wieder da', async () => (await Promise.all([T, K, J].map(plaetze))).every((p) => p.length === 4));
gleich('vier am Tisch, bei allen gleich', [await plaetze(T), await plaetze(K)], [['Tobi', 'Kim', 'Jo', 'Blechi'], ['Tobi', 'Kim', 'Jo', 'Blechi']]);
check('Lobby: nichts ragt über den Rand', (await breite(T)) <= 360 && (await breite(K)) <= 360);

// ---------- Start ----------
await T.click('#lobby-start');
await Promise.all([amTisch(T), amTisch(K), amTisch(J)]);
await D.ohneKleeblatt();
const namen = async (seite) => (await tafel(seite)).map((x) => x.split(':')[0]);
gleich('am Tisch heißt man selbst „Du“', [await namen(T), await namen(K), await namen(J)], [['Du', 'Kim', 'Jo', 'Blechi'], ['Tobi', 'Du', 'Jo', 'Blechi'], ['Tobi', 'Kim', 'Du', 'Blechi']]);
check('kein Coach am Online-Tisch', !(await T.locator('#coach').isVisible()));
// Bis ein Mensch dran ist (fängt der Bot an, würfelt Tobis Handy für ihn).
await spieleBis('ein Mensch ist dran', [], async () => ['Du', 'Tobi', 'Kim', 'Jo'].includes(await dran(T)) && await T.evaluate(() => document.getElementById('k-rechts').dataset.aktion === 'ziehen' || /ist dran/.test(document.getElementById('warte-text').textContent)));
const werDran = await dran(T);
const amZug = { Du: T, Kim: K, Jo: J }[werDran];
// Tobis Handy weiß es schon; das Handy dessen, der dran ist, sieht vielleicht erst gleich nach.
await bis('der Knopf ist da', async () => await amZug.locator('#k-rechts').isVisible() && (await amZug.locator('#k-rechts').getAttribute('data-aktion')) === 'ziehen');
check('wer dran ist, hat den Knopf „Karte ziehen“, die anderen warten', (await text(amZug, '#k-rechts')).startsWith('Karte ziehen') && [T, K, J].filter((x) => x !== amZug).length === 2
  && (await Promise.all([T, K, J].filter((x) => x !== amZug).map((x) => x.locator('#k-rechts').isVisible()))).every((v) => !v));
await amZug.click('#k-rechts');
await bis('Karte liegt bei allen', async () => (await Promise.all([T, K, J].map((x) => x.locator('#karte').getAttribute('data-art')))).every((a) => a !== 'leer') || (await dran(T)) !== werDran);
check('alle sehen dieselbe Karte', await bis('dieselbe Karte', async () => new Set(await Promise.all([T, K, J].map((x) => x.locator('#karte').getAttribute('data-art')))).size === 1));

// ---------- Jo ist weg: Ein Bot würfelt für ihn ----------
jo.netz.an = false;
await bis('Jos Handy merkt es', async () => /Keine Verbindung/.test(await J.locator('#spiel-band').innerText().catch(() => '')));
check('ohne Netz: Jos Handy sagt es', true);
await D.sql("update tutto_da set zuletzt = now() - interval '90 seconds' where wer = (select p->>'id' from tutto_tisch, jsonb_array_elements(stand->'plaetze') p where p->>'name' = 'Jo')");
await spieleBis('Jo ist dran und nicht da', [T, K], async () => /Jo ist gerade nicht da/.test(await text(T, '#warte-text')), 90000);
check('die anderen sehen, dass Jo nicht da ist, und können einen Bot würfeln lassen', (await text(T, '#warte-knopf')) === 'Bot würfeln lassen' && (await T.locator('#tafel .spieler[data-weg="true"] .n').innerText()) === 'Jo');
await T.click('#warte-knopf');
await spieleBis('der Bot hat für Jo gewürfelt', [T, K], async () => (await dran(T)) !== 'Jo');
check('für Jo würfelt ein Bot (Zeichen am Platz)', await T.evaluate(() => !document.querySelectorAll('#tafel .spieler')[2].querySelector('.bot').hasAttribute('hidden')));
jo.netz.an = true;
await bis('Jo ist wieder verbunden', async () => /Für dich würfelt gerade ein Bot/.test(await J.locator('#spiel-band').innerText().catch(() => '')));
check('zurück am Netz: Jo sieht, dass ein Bot für ihn würfelt', (await text(J, '#spiel-band-knopf')) === 'Wieder selbst spielen');
await J.click('#spiel-band-knopf');
await bis('Jo spielt wieder selbst', async () => !(await J.locator('#spiel-band').isVisible()) && await T.evaluate(() => document.querySelectorAll('#tafel .spieler')[2].querySelector('.bot').hasAttribute('hidden')));
const punkte = async (seite) => (await tafel(seite)).map((x) => x.split(':')[1]).join();
check('danach derselbe Stand bei allen', await bis('derselbe Stand', async () => (await punkte(J)) === (await punkte(T)) && (await punkte(K)) === (await punkte(T))));

// ---------- Lea kommt mitten in der Partie und steigt für den Bot ein ----------
await L.goto(APP_URL);
await L.fill('#name', 'Lea');
await L.evaluate((l) => { location.href = l; }, link);
await amTisch(L);
check('wer später kommt, schaut zu', /Du schaust zu/.test(await text(L, '#spiel-band')) && (await text(L, '#spiel-band-knopf')) === 'Für Blechi einsteigen' && !(await L.locator('#k-rechts').isVisible()));
await L.click('#spiel-band-knopf');
await spieleBis('Lea sitzt', [T, K, J], async () => (await tafel(T))[3].startsWith('Lea:'));
check('Lea sitzt auf dem Platz des Bots und behält dessen Punkte', (await tafel(L))[3].startsWith('Du:') && !(await L.locator('#spiel-band').isVisible()));

// ---------- Neu laden mitten in der Partie ----------
await K.reload();
await amTisch(K);
await bis('Kim ist zurück', async () => (await tafel(K)).length === 4);
check('nach dem Neuladen sitzt Kim wieder am Tisch', (await tafel(K))[1].startsWith('Du:'));

// ---------- Das Ende: Alle stehen kurz vor 6.000 ----------
await spieleBis('Zugbeginn', [T, K, J, L], async () => (await D.sql("select stand->'spiel'->'zug'->>'phase' as p from tutto_tisch")).rows[0].p === 'karte');
await D.sql("update tutto_tisch set stand = jsonb_set(stand, '{spiel,stand}', '[5600, 5700, 5800, 5900]'), version = version + 1");
await bis('neuer Stand bei allen', async () => (await Promise.all([T, K, J, L].map(tafel))).every((t) => t[3].endsWith('5.900')));
await spieleBis('Ergebnis bei allen', [T, K, J, L], async () => (await Promise.all([T, K, J, L].map((x) => x.locator('#blatt-ende').isVisible()))).every(Boolean), 120000);
const rang = (seite) => seite.evaluate(() => [...document.querySelectorAll('#ende-rang li')].map((li) => `${li.querySelector('.rang').textContent}${li.querySelector('.pkt').textContent}`));
gleich('alle sehen dieselbe Rangliste', [await rang(K), await rang(J), await rang(L)], [await rang(T), await rang(T), await rang(T)]);
check('das Ergebnis nennt den Sieger, bei jedem aus seiner Sicht', /gewinn|Unentschieden/.test(await text(T, '#ende-h')) && (await text(T, '#ende-rang li:first-child .pkt')).replace('.', '') >= '6000');
check('Gastgeber: nochmal oder Lobby. Die anderen warten auf ihn', await T.locator('#ende-neu').isVisible() && await T.locator('#ende-lobby').isVisible() && !(await K.locator('#ende-neu').isVisible()) && /Tobi kann die nächste Partie starten/.test(await text(K, '#ende-warte')));
check('Ergebnis: nichts ragt über den Rand', (await breite(T)) <= 360);

// ---------- Nochmal, dann zurück in die Lobby ----------
await T.click('#ende-neu');
await bis('neue Partie bei allen', async () => (await Promise.all([T, K, J, L].map(tafel))).every((t) => t.every((x) => x.endsWith(':0'))) && !(await K.locator('#schleier').isVisible()));
check('nochmal: alle bei 0, das Ergebnis ist zu', /Runde 1/.test(await text(L, '#ansage')));
await T.click('#menue-knopf');
check('Menü am Tisch: Plätze, Freunde einladen, Verlassen – keine Bilanz, nichts von Bots allein', await T.locator('#menue-einladen').isVisible() && !(await T.locator('#menue-bots').isVisible()) && !(await T.locator('#menue-gegner').isVisible()) && await T.locator('#menue-spieler').isVisible() && (await T.locator('#menue-plaetze li').count()) === 4 && await T.locator('#menue-verlassen').isVisible() && !(await T.locator('#menue-bilanz').isVisible()) && !(await T.locator('#neu-knopf').isVisible()) && !(await T.locator('#tempo-sofort').isVisible()));
gleich('mitten in der Partie einladen: derselbe Link wie aus der Lobby', await einladungsLink(T, '#menue-einladen'), link);
await T.click('#menue-knopf');
await T.click('#menue-lobby');
check('Partie beenden fragt nach', await T.locator('#lobby-frage').isVisible());
await T.click('#lobby-ja');
await Promise.all([T, K, J, L].map(inLobby));
gleich('zurück in der Lobby: alle vier, mit ihren Siegen', await plaetze(K), ['Tobi', 'Kim', 'Jo', 'Lea']);
check('Siege stehen in der Lobby', /Sieg/.test(await text(T, '#lobby-plaetze')));

// ---------- Verlassen, Startseite, Tisch weg ----------
await K.click('#lobby-verlassen');
await K.waitForSelector('#s-start:not([hidden])');
check('verlassen: zurück auf der Startseite, der Tisch ist vergessen', !(await K.locator('#start-zurueck').isVisible()));
await bis('Kim ist vom Tisch', async () => (await plaetze(T)).length === 3);
await J.click('#lobby-zurueck');
check('nur zurück zur Startseite: Der Tisch bleibt gemerkt', await J.locator('#start-zurueck').isVisible() && (await text(J, '#start-zurueck-knopf')) === 'Zurück an den Tisch');
await J.click('#start-zurueck-knopf');
await inLobby(J);
check('… und Jo sitzt noch auf seinem Platz', (await plaetze(J)).includes('Jo') && /du/.test(await text(J, '#lobby-plaetze')));
await J.click('#lobby-zurueck');
await D.sql('delete from tutto_tisch');
await bis('Tisch weg', async () => /gibt es nicht mehr/.test(await T.locator('#lobby-band').innerText().catch(() => '')));
check('gelöschter Tisch: Die Lobby sagt es', true);
await J.click('#start-zurueck-knopf');
await J.waitForSelector('#start-meldung:not([hidden])');
check('zurück an einen gelöschten Tisch: Meldung statt leerem Tisch, und er ist vergessen', /gibt es nicht mehr/.test(await text(J, '#start-meldung')) && await J.locator('#s-start').isVisible() && !(await J.locator('#start-zurueck').isVisible()));

for (const [name, h] of [['Tobi', tobi], ['Kim', kim], ['Jo', jo], ['Lea', lea]]) check(`kein Fehler in der Seite bei ${name}`, h.fehler.length === 0, h.fehler.slice(0, 3));

await browser.close();
server.close();
await D.zu();
fertig('Online-Tisch im Browser');
