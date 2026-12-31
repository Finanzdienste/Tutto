/*
 * Mehrere Handys an einem Online-Tisch – ohne Browser: Jede Sitzung (js/sitzung.js) spricht mit dem echten SQL
 * in PGlite. Ein kleiner „Spieler“ je Handy tut, was die Oberfläche täte: Bilder abspielen, frei melden,
 * und wenn er dran ist, ziehen und entscheiden. Geprüft wird, dass alle dasselbe sehen, nichts doppelt und
 * nichts verloren geht – auch wenn Antworten verschwinden, der Gastgeber ausfällt oder jemand wegläuft.
 */
import { isDeepStrictEqual } from 'node:util';
import { check, gleich, fertig, fester } from './pruefen.mjs';
import { neueDatenbank, direktServer } from './datenbank.mjs';
import { OnlineSitzung, TrainingSitzung, TutorialSitzung, istTrainingsStand } from '../js/sitzung.js';
import { Netzfehler, Serverfehler, neuerCode, codeAus, einladung } from '../js/netz.js';
import { Regelfehler, saubererName } from '../js/tisch.js';
import { neuerBot } from '../js/bot.js';
import { setzeZufall } from '../js/spiel.js';
import { STAPEL, vollerStapel, kartenZahl } from '../js/logik.js';
import { ABLAUF } from '../js/tutorial.js';

const D = await neueDatenbank();
const schlaf = (ms) => new Promise((r) => setTimeout(r, ms));
const z = fester(42);
setzeZufall(fester(43));

/** Ein Handy am Tisch. stoer steuert sein Netz. spielt: tut es etwas, wenn es dran ist? */
function handy(name, code, opt = {}) {               // opt.freund: die Kennung für die Freundesliste, wie js/freunde.js sie liefert
  const stoer = { aus: false, verlust: opt.verlust || 0, zufall: z, verzug: () => Math.floor(z() * 4) };
  const ich = { id: `p${name.toLowerCase().padEnd(15, '0')}`, name };
  const s = new OnlineSitzung({ code, ich, server: direktServer(D, Netzfehler, Serverfehler, stoer), tempo: 0.01, freund: opt.freund });
  const h = { name, s, stoer, ich, gesehen: [], spruenge: 0, spielt: opt.spielt !== false, fehler: [], taten: 0, hirn: neuerBot(), beschaeftigt: false };
  s.an('sprung', () => { h.spruenge++; });
  s.an('bilder', (bilder) => {
    h.gesehen.push(...bilder);
    s.frei(false);
    setTimeout(() => s.frei(true), 1 + Math.floor(z() * 3));   // „abspielen“
  });
  h.uhr = setInterval(async () => {
    if (!h.spielt || h.beschaeftigt || !s.stand || !s.istFrei || s.auftraege.length) return;
    const l = s.lage;
    if (!l.amZug) return;
    h.beschaeftigt = true;
    try {
      const sp = s.stand.spiel;
      if (sp.zug.phase === 'karte') await s.tu({ art: 'karte' });
      else { const w = h.hirn.wahl(sp); await s.tu({ art: 'wahl', positionen: w.positionen, aktion: w.aktion }); }
      h.taten++;
    } catch (e) { h.fehler.push(e.message); }
    h.beschaeftigt = false;
  }, 2);
  h.aus = () => { clearInterval(h.uhr); s.ende(); };
  return h;
}
async function bis(bedingung, ms = 60000, was = '') {
  const t0 = Date.now();
  while (!bedingung()) {
    if (Date.now() - t0 > ms) throw new Error(`dauert zu lange: ${was}`);
    await schlaf(5);
  }
}
const nummernOk = (h) => h.gesehen.every((b, i) => i === 0 || b.nr === h.gesehen[i - 1].nr + 1);

// ---------- Codes und Namen ----------
{
  const c = neuerCode();
  check('neuer Code hat die Form abcd-efgh-jkmn', /^[a-z2-9]{4}-[a-z2-9]{4}-[a-z2-9]{4}$/.test(c) && !/[lo01i]/.test(c), c);
  gleich('Code aus der Einladung', codeAus(einladung(c, 'https://finanzdienste.github.io/Tutto/?x=1#alt')), c);
  gleich('Einladung', einladung('abcd-efgh-jkmn', 'https://finanzdienste.github.io/Tutto/'), 'https://finanzdienste.github.io/Tutto/#tisch=abcd-efgh-jkmn');
  gleich('Code ohne Striche und groß', codeAus(' ABCDEFGHJKMN '), 'abcd-efgh-jkmn');
  gleich('kein Code', [codeAus('hallo'), codeAus(''), codeAus('abcd-efgh')], ['', '', '']);
  gleich('Namen werden geputzt', [saubererName('  Kim \n  die   Große und noch mehr '), saubererName('\u202eOma'), saubererName('')], ['Kim die Große', 'Oma', '']);
}

// ---------- A: drei Menschen und zwei Bots spielen eine ganze Partie ----------
{
  const code = neuerCode();
  const tobi = handy('Tobi', code), kim = handy('Kim', code), jo = handy('Jo', code);
  await tobi.s.oeffneNeu();
  check('A: Kim und Jo finden den Tisch', (await kim.s.oeffne()) && (await jo.s.oeffne()));
  await Promise.all([kim.s.tu({ art: 'beitreten', name: 'Kim' }), jo.s.tu({ art: 'beitreten', name: 'Kim' })]);   // gleichzeitig, gleicher Name
  await tobi.s.tu({ art: 'bot' });
  await tobi.s.tu({ art: 'bot' });
  await bis(() => [tobi, kim, jo].every((h) => h.s.stand.plaetze.length === 5), 5000, 'A Lobby');
  gleich('A: Sitzordnung bei allen gleich', kim.s.stand.plaetze, tobi.s.stand.plaetze);
  const namen = tobi.s.stand.plaetze.map((p) => p.name);
  check('A: doppelter Name bekommt eine Nummer', namen.includes('Kim') && namen.includes('Kim 2') && namen.includes('Blechi') && namen.includes('Schraube'), namen);
  let nein = '';
  await kim.s.tu({ art: 'start' }).catch((e) => { nein = e instanceof Regelfehler ? e.message : 'falsche Fehlerart'; });
  check('A: nur der Gastgeber startet', /Gastgeber/.test(nein), nein);
  await tobi.s.tu({ art: 'start' });
  await bis(() => [tobi, kim, jo].every((h) => h.s.stand.phase === 'ende'), 120000, 'A Partie');
  await schlaf(60);
  const ende = tobi.s.stand.spiel.ende;
  check('A: die Partie ist zu Ende', !!ende && ende.sieger.length >= 1);
  gleich('A: alle haben denselben Stand', [kim.s.stand, jo.s.stand], [tobi.s.stand, tobi.s.stand]);
  check('A: jeder hat alle Bilder der Reihe nach gesehen', [tobi, kim, jo].every((h) => nummernOk(h) && h.gesehen[0].nr === 1), [tobi, kim, jo].map((h) => h.gesehen.length));
  check('A: alle haben dieselben Bilder gesehen', isDeepStrictEqual(kim.gesehen, tobi.gesehen) && isDeepStrictEqual(jo.gesehen, tobi.gesehen), [tobi, kim, jo].map((h) => h.gesehen.length));
  check('A: letztes Bild ist das Ende, mit dem Endstand', tobi.gesehen.at(-1).art === 'ende' && isDeepStrictEqual(tobi.gesehen.at(-1).stand, tobi.s.stand.spiel.stand));
  check('A: niemand hatte einen Fehler', [tobi, kim, jo].every((h) => h.fehler.length === 0), [tobi, kim, jo].map((h) => h.fehler));
  check('A: die Menschen haben selbst gespielt', tobi.taten > 3 && kim.taten > 3 && jo.taten > 3);
  const zuege = tobi.gesehen.filter((b) => b.art === 'zug');
  check('A: Reihum, jeder Zug beginnt mit genau einer Karte', zuege.every((b, i) => i === 0 || b.platz === (zuege[i - 1].platz + 1) % 5)
    && tobi.gesehen.every((b, i) => b.art !== 'zug' || !tobi.gesehen[i + 1] || tobi.gesehen[i + 1].art === 'karte'));
  check('A: Siege gezählt', tobi.s.stand.plaetze.filter((p) => p.siege === 1).length === ende.sieger.length);
  const zeile = (await D.sql('select version, bild from tutto_tisch order by geaendert desc limit 1')).rows[0];
  check('A: Server und Handys sind auf derselben Version', zeile.version === tobi.s.version && zeile.version === kim.s.version && zeile.bild === tobi.gesehen.at(-1).nr);

  // Nochmal: Der nächste Platz fängt an, die Punkte stehen wieder auf 0.
  const starter = tobi.s.stand.spiel.starter;
  await tobi.s.tu({ art: 'nochmal' });
  await bis(() => kim.s.stand.phase === 'spiel' && kim.s.stand.partie === 2, 5000, 'A nochmal');
  check('A: nochmal – der Nächste fängt an', kim.s.stand.spiel.starter === (starter + 1) % 5 && kim.s.stand.spiel.stand.every((p) => p === 0));
  // Ein Vierter kommt mitten in der Partie: Er sieht den Stand, spielt nichts nach, und kann einen Bot ablösen.
  const lea = handy('Lea', code);
  await lea.s.oeffne();
  check('A: wer später kommt, springt auf den Stand', lea.spruenge === 1 && lea.gesehen.length === 0 && lea.s.stand.phase === 'spiel' && lea.s.lage.platz === -1);
  nein = '';
  await lea.s.tu({ art: 'beitreten', name: 'Lea' }).catch((e) => { nein = e.message; });
  check('A: beitreten geht in der laufenden Partie nicht', /läuft schon/.test(nein), nein);
  const botPlatz = lea.s.stand.plaetze.findIndex((p) => p.art === 'bot');
  await lea.s.tu({ art: 'uebernehmen', platz: botPlatz, name: 'Lea' });
  await bis(() => tobi.s.stand.plaetze[botPlatz].id === lea.ich.id, 5000, 'A übernehmen');
  check('A: Lea sitzt auf dem Platz des Bots', tobi.s.stand.plaetze[botPlatz].name === 'Lea' && tobi.s.stand.plaetze[botPlatz].art === 'mensch');
  await bis(() => lea.taten > 0, 60000, 'A Lea spielt');
  check('A: … und spielt mit', lea.fehler.length === 0);
  // Zurück in die Lobby
  await tobi.s.tu({ art: 'lobby' });
  await bis(() => lea.s.stand.phase === 'lobby', 5000, 'A Lobby');
  check('A: zurück in der Lobby', lea.s.stand.spiel === null && lea.s.stand.plaetze.length === 5);
  for (const h of [tobi, kim, jo, lea]) h.aus();
}

// ---------- B: schlechtes Netz – Antworten gehen verloren, nachdem der Server schon gearbeitet hat ----------
{
  const code = neuerCode();
  const tobi = handy('Tobi', code, { verlust: 0.2 }), kim = handy('Kim', code, { verlust: 0.2 });
  let schonDa = false;                                   // der Tisch ist auf, nur die Antwort kam nicht an
  for (let i = 0; i < 30; i++) { try { if (schonDa) await tobi.s.oeffne(); else await tobi.s.oeffneNeu(); break; } catch (e) { if (/Code vergeben/.test(e.message)) schonDa = true; else if (!(e instanceof Netzfehler)) throw e; } }
  for (let i = 0; i < 20; i++) { try { await kim.s.oeffne(); break; } catch (e) { if (!(e instanceof Netzfehler)) throw e; } }
  await kim.s.tu({ art: 'beitreten', name: 'Kim' });
  await tobi.s.tu({ art: 'bot' });
  await bis(() => tobi.s.stand.plaetze.length === 3, 10000, 'B Lobby');
  await tobi.s.tu({ art: 'start' });
  await bis(() => tobi.s.stand.phase === 'ende' && kim.s.stand.phase === 'ende', 180000, 'B Partie');
  await schlaf(200);
  gleich('B: beide haben denselben Stand', kim.s.stand, tobi.s.stand);
  check('B: beide haben alle Bilder der Reihe nach gesehen', nummernOk(tobi) && nummernOk(kim) && tobi.spruenge + kim.spruenge <= 2, [tobi.spruenge, kim.spruenge]);
  check('B: dieselben Bilder', isDeepStrictEqual(kim.gesehen, tobi.gesehen), [tobi.gesehen.length, kim.gesehen.length]);
  check('B: kein Regelfehler trotz verlorener Antworten', tobi.fehler.length === 0 && kim.fehler.length === 0, [tobi.fehler, kim.fehler]);
  // Nichts doppelt: Jeder Zug hat genau eine Karte zu Beginn, und zwischen zwei Entscheidungen liegt genau ein Wurf.
  const b = tobi.gesehen;
  let doppelt = false;
  for (let i = 1; i < b.length; i++) {
    if (b[i].art === 'karte' && !['zug', 'tutto'].includes(b[i - 1].art)) doppelt = true;
    if (b[i].art === 'wurf' && !['karte', 'wahl', 'tutto'].includes(b[i - 1].art)) doppelt = true;
  }
  check('B: nichts wurde doppelt gewürfelt oder gezogen', !doppelt);
  const zeile = (await D.sql('select version from tutto_tisch order by geaendert desc limit 1')).rows[0];
  check('B: Version des Servers ist die der Handys', zeile.version === tobi.s.version && zeile.version === kim.s.version, [zeile.version, tobi.s.version, kim.s.version]);
  tobi.aus(); kim.aus();
}

// ---------- B2: Die Antwort geht verloren, und bis das Handy wieder Netz hat, ist am Tisch viel passiert ----------
{
  const code = neuerCode();
  const tobi = handy('Tobi', code, { spielt: false }), kim = handy('Kim', code, { spielt: false });
  await tobi.s.oeffneNeu();
  await kim.s.oeffne();
  await kim.s.tu({ art: 'beitreten', name: 'Kim' });
  await bis(() => tobi.s.stand.plaetze.length === 2, 5000, 'B2 Lobby');
  await tobi.s.tu({ art: 'start' });
  const viel = async (n) => { for (let i = 0; i < n; i++) await tobi.s.tu({ art: 'name', name: 'Tobi' }); };
  /** Lässt Tobi spielen, bis Kim eine Karte ziehen kann. */
  const kimDran = async () => { tobi.spielt = true; await bis(() => kim.s.lage.amZug && kim.s.istFrei && kim.s.stand.spiel.zug.phase === 'karte', 20000, 'B2 Kim dran'); tobi.spielt = false; };
  /** Kim zieht, der Server hat es, die Antwort kommt nicht an – und dann ist das Netz weg. */
  const ziehtOhneAntwort = async () => {
    const v = kim.s.version;
    kim.stoer.verlust = 1;
    const auftrag = kim.s.tu({ art: 'karte' }).then(() => 'gut', (e) => e.message);
    await bis(() => tobi.s.version > v, 5000, 'B2 angekommen');
    kim.stoer.aus = true; kim.stoer.verlust = 0;
    return auftrag;
  };
  await kimDran();
  let eigen = 0;
  kim.s.an('bilder', (b, info) => { if (info.eigen) eigen += b.length; });
  let auftrag = ziehtOhneAntwort();
  await bis(() => kim.stoer.aus, 5000, 'B2 ohne Netz');
  await viel(15);
  kim.stoer.aus = false;
  check('B2: auch nach fünfzehn fremden Änderungen erkennt das Handy die eigene wieder', await auftrag === 'gut' && eigen > 0 && kim.s.auftraege.length === 0, [eigen]);
  // Ein Bot springt ein, spielt Kims Zug zu Ende, Kim ist (am zweiten Handy) wieder da und gleich noch einmal dran.
  const zuEnde = handy('Kim', code, { spielt: false });
  await zuEnde.s.oeffne();
  if (kim.s.lage.amZug) { await tobi.s.tu({ art: 'vertreten', platz: kim.s.lage.platz }); await bis(() => tobi.s.stand.spiel.dran !== kim.s.lage.platz || tobi.s.stand.phase !== 'spiel', 5000, 'B2 Bot'); await zuEnde.s.tu({ art: 'zurueck' }); }
  await bis(() => !kim.s.lage.automatisch && kim.s.version === tobi.s.version, 5000, 'B2 gleich');
  await kimDran();
  auftrag = ziehtOhneAntwort();
  await bis(() => kim.stoer.aus, 5000, 'B2 ohne Netz');
  if (tobi.s.stand.spiel.dran !== tobi.s.lage.platz) {
    await tobi.s.tu({ art: 'vertreten', platz: 1 });
    await bis(() => tobi.s.lage.amZug, 5000, 'B2 Bot fertig');
    await zuEnde.s.tu({ art: 'zurueck' });
  }
  await bis(() => tobi.s.lage.amZug && tobi.s.istFrei, 5000, 'B2 Tobi dran');
  tobi.spielt = true;
  await bis(() => zuEnde.s.lage.amZug && zuEnde.s.stand.spiel.zug.phase === 'karte', 20000, 'B2 Kim wieder dran');
  tobi.spielt = false;
  await viel(25);
  const nr = tobi.s.stand.spiel.zugNr;
  kim.stoer.aus = false;
  check('B2: eine Karte für einen Zug, der längst vorbei ist, zieht nicht im nächsten', await auftrag === 'gut' && (await kim.s.lies(), true) && kim.s.stand.spiel.zugNr === nr && kim.s.stand.spiel.zug.phase === 'karte' && kim.s.auftraege.length === 0, [kim.s.stand.spiel.zugNr, nr, kim.s.stand.spiel.zug && kim.s.stand.spiel.zug.phase]);
  gleich('B2: niemand bekam eine Fehlermeldung', [tobi.fehler, kim.fehler], [[], []]);
  for (const h of [tobi, kim, zuEnde]) h.aus();
}

// ---------- C: Der Gastgeber fällt aus – der Nächste würfelt für die Bots ----------
{
  const code = neuerCode();
  const tobi = handy('Tobi', code), kim = handy('Kim', code);
  await tobi.s.oeffneNeu();
  await kim.s.oeffne();
  await kim.s.tu({ art: 'beitreten', name: 'Kim' });
  await tobi.s.tu({ art: 'bot' });
  await tobi.s.tu({ art: 'start' });
  await bis(() => kim.s.stand.phase === 'spiel', 5000, 'C Start');
  await D.ohneKleeblatt();
  tobi.stoer.aus = true;                                 // Tobis Handy hat kein Netz mehr
  let offline = false;
  tobi.s.an('status', (st) => { if (st === 'offline') offline = true; });
  await D.sql("update tutto_da set zuletzt = now() - interval '60 seconds' where wer = $1", [tobi.ich.id]);
  // Kim spielt; ist Tobi dran, lässt Kim einen Bot für ihn würfeln – der Bot-Platz läuft über Kims Handy.
  const vertreter = setInterval(() => {
    const st = kim.s.stand;
    if (st.phase !== 'spiel' || st.spiel.ende) return;
    const p = st.plaetze[st.spiel.dran];
    if (p.id === tobi.ich.id && !p.auto && !kim.s.istDa(p.id) && !kim.s.auftraege.length) kim.s.tu({ art: 'vertreten', platz: st.spiel.dran }).catch(() => {});
  }, 5);
  await bis(() => kim.s.stand.phase === 'ende', 120000, 'C Partie');
  clearInterval(vertreter);
  check('C: die Partie läuft ohne den Gastgeber zu Ende', kim.s.stand.spiel.ende.sieger.length >= 1 && nummernOk(kim));
  check('C: Tobis Handy merkt, dass es offline ist', offline && tobi.s.status === 'offline');
  check('C: für Tobi hat ein Bot gewürfelt', kim.s.stand.plaetze.find((p) => p.id === tobi.ich.id).auto === true);
  tobi.stoer.aus = false;                                // Netz wieder da
  await bis(() => tobi.s.status === 'ok' && tobi.s.stand.phase === 'ende', 15000, 'C zurück');
  gleich('C: nach der Rückkehr derselbe Stand', tobi.s.stand, kim.s.stand);
  await tobi.s.tu({ art: 'zurueck' });
  await bis(() => !kim.s.stand.plaetze.find((p) => p.id === tobi.ich.id).auto, 5000, 'C wieder selbst');
  check('C: Tobi spielt wieder selbst', true);
  tobi.aus(); kim.aus();
}

// ---------- D: jemand verlässt die Partie – ein Bot spielt weiter, der Gastgeber wechselt ----------
{
  const code = neuerCode();
  const tobi = handy('Tobi', code), kim = handy('Kim', code), jo = handy('Jo', code);
  await tobi.s.oeffneNeu();
  await kim.s.oeffne(); await jo.s.oeffne();
  await kim.s.tu({ art: 'beitreten', name: 'Kim' });
  await jo.s.tu({ art: 'beitreten', name: 'Jo' });
  await jo.s.tu({ art: 'verlassen' });
  await bis(() => tobi.s.stand.plaetze.length === 2, 5000, 'D Lobby verlassen');
  check('D: wer in der Lobby geht, ist weg', !tobi.s.stand.plaetze.some((p) => p.name === 'Jo'));
  await jo.s.tu({ art: 'beitreten', name: 'Jo' });
  await tobi.s.tu({ art: 'start' });
  await bis(() => kim.s.stand.phase === 'spiel', 5000, 'D Start');
  await tobi.s.tu({ art: 'verlassen' });                 // der Gastgeber geht mitten in der Partie
  tobi.spielt = false;
  await bis(() => kim.s.stand.plaetze[0].weg === true, 5000, 'D Gastgeber weg');
  check('D: Kim ist jetzt Gastgeberin, für Tobi würfelt ein Bot', kim.s.stand.plaetze[1].chef === true && !kim.s.stand.plaetze[0].chef && kim.s.stand.plaetze[0].auto === true);
  await bis(() => kim.s.stand.phase === 'ende' && jo.s.stand.phase === 'ende', 120000, 'D Partie');
  check('D: die Partie läuft zu Ende', nummernOk(kim) && nummernOk(jo) && kim.fehler.length === 0 && jo.fehler.length === 0, [kim.fehler, jo.fehler]);
  await kim.s.tu({ art: 'lobby' });
  await bis(() => jo.s.stand.phase === 'lobby', 5000, 'D Lobby');
  check('D: in der Lobby ist Tobis Platz geräumt', jo.s.stand.plaetze.length === 2 && jo.s.stand.plaetze.every((p) => !p.auto));
  tobi.aus(); kim.aus(); jo.aus();
}

// ---------- E: Tisch weg, zu neue Fassung ----------
{
  const code = neuerCode();
  const tobi = handy('Tobi', code), kim = handy('Kim', code);
  check('E: einen Tisch, den es nicht gibt, findet man nicht', (await kim.s.oeffne()) === false);
  await tobi.s.oeffneNeu();
  await D.sql("update tutto_tisch set stand = jsonb_set(stand, '{f}', '99'), version = version + 1");
  const lea = handy('Lea', code);
  await lea.s.oeffne();
  check('E: Tisch aus einer neueren Fassung: nichts anfassen', lea.s.status === 'veraltet' && lea.s.stand === null);
  await bis(() => tobi.s.status === 'veraltet', 5000, 'E veraltet');
  let nein = '';
  await tobi.s.tu({ art: 'bot' }).catch((e) => { nein = e.message; });
  check('E: … und nichts mehr schreiben', /nicht mehr erreichbar/.test(nein));
  await D.sql('delete from tutto_tisch');
  const max = handy('Max', code);
  check('E: gelöschter Tisch', (await max.s.oeffne()) === false);
  for (const h of [tobi, kim, lea, max]) h.aus();
}

// ---------- F: gegen einen Bot – ganz ohne Server ----------
{
  let gespeichert = null;
  const speicher = { lies: () => gespeichert && JSON.parse(gespeichert), schreib: (d) => { gespeichert = JSON.stringify(d); } };
  const s = new TrainingSitzung({ ich: { id: 'pich000000000000', name: 'Tobi' }, speicher });
  const gesehen = [];
  s.an('bilder', (b) => { gesehen.push(...b); s.frei(false); setTimeout(() => s.frei(true), 1); });
  s.start();
  const hirn = neuerBot();
  const t0 = Date.now();
  while (s.stand.phase !== 'ende' && Date.now() - t0 < 60000) {
    if (s.istFrei && s.lage.amZug) {
      const sp = s.stand.spiel;
      if (sp.zug.phase === 'karte') await s.tu({ art: 'karte' });
      else { const w = hirn.wahl(sp); await s.tu({ art: 'wahl', positionen: w.positionen, aktion: w.aktion }); }
    }
    await schlaf(1);
  }
  check('F: die Partie gegen den Bot läuft zu Ende', s.stand.phase === 'ende' && gesehen.at(-1).art === 'ende');
  // Ein Stapel mit 56 Karten, leer gespielt und erst dann neu gemischt (Tobi, 31.12.2026: „es soll in jedem Modus ein
  // Stapel leer gespielt werden“). Zu jedem Bild steht dabei, was in dem Moment noch darin lag.
  const gezogen = gesehen.filter((b) => b.art === 'karte').map((b) => STAPEL.findIndex((k) => k.id === b.karte));
  let soll = vollerStapel(), passt = kartenZahl(gesehen[0].stapel) === 56;
  for (const b of gesehen) {
    if (b.art === 'karte') { if (kartenZahl(soll) === 0) soll = vollerStapel(); soll[STAPEL.findIndex((k) => k.id === b.karte)]--; }
    if (b.stapel.join() !== soll.join()) passt = false;
  }
  check('F: auch gegen Bots wird ein Stapel leer gespielt', passt && Math.min(...soll) >= 0 && s.stand.spiel.stapel.join() === soll.join() && kartenZahl(soll) === (560 - gezogen.length) % 56, { gezogen: gezogen.length, rest: soll });
  check('F: der Stand ist gespeichert', JSON.parse(gespeichert).stand.phase === 'ende');
  const s2 = new TrainingSitzung({ ich: { id: 'pich000000000000', name: 'Tobi' }, speicher });
  let sprung = 0;
  s2.an('sprung', () => { sprung++; });
  s2.start();
  gleich('F: nach dem Neuladen derselbe Stand', s2.stand, s.stand);
  s2.neuesSpiel();
  check('F: das neue Spiel hat einen vollen Stapel', s2.stand.spiel.stapel.join() === vollerStapel().join());
  // Ein Spiel, das mit t10 angefangen wurde, hat noch keinen Stapel: Es bekommt einen frischen und geht weiter.
  const alt = JSON.parse(gespeichert);
  for (const kaputt of [null, [5, 5], [5, 5, 5, 5, 5, 5, 11, 5, 5, 5, 1], [5, 5, 5, 5, 5, 5, -1, 5, 5, 5, 1], 'x']) {
    alt.stand.spiel.stapel = kaputt; alt.stand.spiel.stand = [300, 450]; gespeichert = JSON.stringify(alt);
    const s3 = new TrainingSitzung({ ich: { id: 'pich000000000000', name: 'Tobi' }, speicher });
    s3.start();
    check(`F: ein Spiel ohne richtigen Stapel (${JSON.stringify(kaputt)}) bekommt einen vollen`, s3.stand.spiel.stapel.join() === vollerStapel().join() && s3.stand.spiel.stand.join() === '300,450');
    s3.ende();
  }
  check('F: neues Spiel – der andere fängt an', s2.stand.spiel.starter === 1 - s.stand.spiel.starter && s2.stand.phase === 'spiel' && sprung === 2);
  s.ende(); s2.ende();
}

// ---------- G: gegen drei Bots auf Leicht, mitten im Spiel neu geladen, danach andere Einstellungen ----------
{
  let gespeichert = null;
  const speicher = { lies: () => gespeichert && JSON.parse(gespeichert), schreib: (d) => { gespeichert = JSON.stringify(d); } };
  const ich = { id: 'pich000000000000', name: 'Tobi' };
  const hirn = neuerBot();
  /** Spielt, bis fertig() gilt; die Oberfläche meldet nach jedem Schwung Bilder, dass sie nachgekommen ist. */
  const spiele = async (s, genug) => {
    const t0 = Date.now();
    while (!genug() && Date.now() - t0 < 60000) {
      if (s.istFrei && s.lage.amZug) {
        const sp = s.stand.spiel;
        if (sp.zug.phase === 'karte') await s.tu({ art: 'karte' });
        else { const w = hirn.wahl(sp); await s.tu({ art: 'wahl', positionen: w.positionen, aktion: w.aktion }); }
      }
      await schlaf(1);
    }
  };
  const anzeigen = (s) => s.an('bilder', () => { s.frei(false); setTimeout(() => s.frei(true), 1); });
  const s = new TrainingSitzung({ ich, speicher, stufe: 'leicht', bots: 3 });
  anzeigen(s);
  s.start();
  gleich('G: vier am Tisch, drei davon Bots auf Leicht', [s.stand.plaetze.length, s.gegner], [4, { stufe: 'leicht', bots: 3 }]);
  await spiele(s, () => s.stand.spiel.runde >= 3);
  s.ende();
  // Neu laden, inzwischen ist „Schwer, ein Bot“ eingestellt: Das angefangene Spiel behält seine Bots.
  const s2 = new TrainingSitzung({ ich, speicher, stufe: 'schwer', bots: 1 });
  anzeigen(s2);
  s2.start();
  gleich('G: neu geladen – dieselben drei Bots, derselbe Stand', [s2.gegner, s2.stand], [{ stufe: 'leicht', bots: 3 }, s.stand]);
  s2.frei(true);
  await spiele(s2, () => s2.stand.phase === 'ende');
  check('G: die Partie zu viert läuft zu Ende', s2.stand.phase === 'ende' && s2.stand.spiel.ende.sieger.length >= 1);
  s2.neuesSpiel();
  gleich('G: das nächste neue Spiel nimmt die neue Einstellung', [s2.gegner, s2.stand.plaetze.length], [{ stufe: 'schwer', bots: 1 }, 2]);
  const starter = [];
  s2.stelleEin({ stufe: 'mittel', bots: 2 });
  for (let i = 0; i < 6; i++) { s2.neuesSpiel(); starter.push(s2.stand.spiel.starter); }
  check('G: wer anfängt, wechselt reihum durch alle drei Plätze', starter.every((x, i) => i === 0 || x === (starter[i - 1] + 1) % 3), starter);
  s2.stelleEin({ stufe: 'unbesiegbar', bots: 17 });
  gleich('G: Unsinn ändert die Einstellung nicht', [s2.stufe, s2.bots], ['mittel', 2]);
  s2.ende();

  // Was sich weiterspielen lässt – und was nicht.
  const gut = JSON.parse(gespeichert).stand;
  const ohneStufe = JSON.parse(JSON.stringify(gut));
  for (const p of ohneStufe.plaetze) delete p.stufe;
  check('G: ein Spiel aus einer älteren Fassung (ohne Stufe) lässt sich weiterspielen', istTrainingsStand(gut) && istTrainingsStand(ohneStufe));
  const kaputt = [null, {}, { ...gut, f: 2 }, { ...gut, spiel: null }, { ...gut, plaetze: gut.plaetze.slice(0, 2) }, { ...gut, plaetze: [gut.plaetze[0], gut.plaetze[0], gut.plaetze[1]] }, { ...gut, plaetze: 'drei' }];
  gleich('G: Kaputtes nicht', kaputt.map((x) => istTrainingsStand(x)), kaputt.map(() => false));
  speicher.schreib({ stand: kaputt[4], naechsterStarter: 'abc' });
  const s3 = new TrainingSitzung({ ich, speicher, stufe: 'mittel', bots: 1 });
  s3.start();
  check('G: … dann beginnt einfach ein neues', s3.stand.plaetze.length === 2 && s3.stand.spiel.zugNr <= 1 && s3.stand.spiel.stand.every((p) => p === 0));
  s3.ende();
}

// ---------- I: Was die Freundesliste und die Statistik vom Tisch brauchen (t10) ----------
{
  const code = neuerCode(), F = 'f'.repeat(24), G = 'e'.repeat(24);
  let gerechnet = '';                                   // Tobis Kennung steht erst nach einem Moment fest
  const tobi = handy('Tobi', code, { spielt: false, freund: () => gerechnet }), kim = handy('Kim', code, { spielt: false, freund: () => G }), jo = handy('Jo', code, { spielt: false });
  await tobi.s.oeffneNeu(); await kim.s.oeffne(); await jo.s.oeffne();
  check('I: ohne Kennung steht am Platz keine', !('freund' in tobi.s.stand.plaetze[0]));
  await kim.s.tu({ art: 'beitreten', name: 'Kim' });
  await jo.s.tu({ art: 'beitreten', name: 'Jo' });
  await bis(() => tobi.s.stand.plaetze.length === 3, 5000, 'I Lobby');
  gleich('I: Kims Kennung sehen alle; Jo (eine ältere App) hat keine', tobi.s.stand.plaetze.map((p) => p.freund), [undefined, G, undefined]);
  gerechnet = F;
  await tobi.s.tu({ art: 'bot' });
  await bis(() => kim.s.stand.plaetze.length === 4, 5000, 'I Bot');
  gleich('I: Tobis kommt mit seiner nächsten Änderung dazu, an fremden Plätzen ändert er nichts', kim.s.stand.plaetze.map((p) => p.freund), [F, G, undefined, undefined]);
  for (const h of [tobi, kim, jo]) h.aus();

  // Allein: Jedes Spiel hat seine eigene Nummer, daran zählt die Statistik.
  const speicher = { d: null, lies() { return this.d; }, schreib(d) { this.d = JSON.parse(JSON.stringify(d)); } }, ich = { id: 'pich000000000000', name: 'Tobi' };
  const neu = () => { const s = new TrainingSitzung({ ich, speicher }); s.start(); const { nr, phase } = s.stand; return { nr, phase, s }; };
  let a = neu();
  const erste = a.nr;
  a.s.neuesSpiel();
  const zweite = a.s.stand.nr;
  check('I: gegen Bots hat jedes Spiel seine eigene Nummer', /^[a-z0-9]{8}$/.test(erste) && /^[a-z0-9]{8}$/.test(zweite) && erste !== zweite, [erste, zweite]);
  a.s.ende();
  a = neu();
  gleich('I: neu geladen ist es dasselbe Spiel', a.nr, zweite);
  a.s.ende();
  delete speicher.d.stand.nr;
  a = neu();
  check('I: ein angefangenes Spiel von vor t10 bekommt eine', /^[a-z0-9]{8}$/.test(a.nr));
  a.s.ende();
  delete speicher.d.stand.nr;
  Object.assign(speicher.d.stand, { phase: 'ende' }); Object.assign(speicher.d.stand.spiel, { ende: { sieger: [0], art: 'punkte' }, zug: null });
  a = neu();
  gleich('I: eins, das damals schon zu Ende war, steckt in der alten Bilanz und zählt nicht noch einmal', a.nr, 'alt');
  a.s.ende();
}

// ---------- H: Tutorial – der Bot wartet, gemerkt wird nichts ----------
{
  const s = new TutorialSitzung({ ich: { id: 'pich000000000000', name: 'Du' }, ablauf: ABLAUF });
  s.start();
  check('H: du fängst an, und der Bot heißt wie im Text', s.lage.amZug && s.stand.plaetze[1].name === ABLAUF.bot);
  await s.tu({ art: 'karte' });
  await s.tu({ art: 'wahl', positionen: [0, 2], aktion: 'stopp' });
  s.frei(true);
  await schlaf(30);
  check('H: der Bot würfelt nicht von selbst los', s.lage.automatisch && s.stand.spiel.dran === 1);
  await s.weiter();
  check('H: … sondern erst nach „Weiter“', s.lage.amZug);
  gleich('H: „Weiter“, wenn du dran bist, tut nichts', await s.weiter(), null);
  s.start();
  check('H: neu gestartet beginnt es mit denselben Karten von vorn', s.stand.spiel.stand.join() === '0,0' && s.vorgabe.karten.join() === ABLAUF.karten.join());
  s.ende();
}

setzeZufall();
await D.zu();
fertig('Sitzung');
