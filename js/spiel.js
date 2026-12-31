/*
 * Das Spiel: Zustand und Regeln für zwei bis sechs Plätze.
 *
 * Der Zustand ist reines JSON (er wandert in den Speicher des Handys und beim Online-Tisch zum Server).
 * Punkte stehen hier in echten Punkten. Wer an welchem Platz sitzt, weiß das Spiel nicht – das steht im
 * Tisch (js/tisch.js).
 *
 * Jede Aktion hängt „Bilder“ an eine Liste: kleine Momentaufnahmen dessen, was auf dem Tisch zu sehen ist
 * (Karte aufgedeckt, Wurf, zur Seite gelegt, Tutto, Zug vorbei …). Alle Handys am Tisch spielen dieselben
 * Bilder nacheinander ab, deshalb sehen alle denselben Ablauf – auch wer nur zuschaut.
 *
 * Regeln, wo die gedruckte Spielregel Spielraum lässt (README „Regeln“):
 *  - Plus/Minus zieht allen Führenden außer dem Würfelnden sofort beim Tutto 1.000 Punkte ab. Die bleiben
 *    weg, auch wenn der Zug danach scheitert. Niemand fällt unter 0.
 *  - Schreibt jemand 6.000 oder mehr auf, wird die Runde zu Ende gespielt. Dann gewinnt der höchste Stand,
 *    bei Gleichstand gewinnen mehrere.
 *  - Ein Stapel mit 56 Karten wird leer gespielt und erst dann neu gemischt, in jedem Modus (Tobi, 31.12.2026: „es soll in
 *    jedem Modus ein Stapel leer gespielt werden“). Im Zustand steht nur, wie viele Karten jeder Art noch drin sind –
 *    nicht ihre Reihenfolge, die soll niemand nachlesen können.
 *    stapel = null: Die Karte kommt jedes Mal aus allen 56. So rechnet die Tabelle des Solvers, und nur um sie
 *    nachzuprüfen, gibt es das noch (werkzeug/partien.mjs). Bis t10 lief so auch das Spiel gegen Bots.
 */
import { STAPEL, KARTEN_NR, auswahlen, neueZahlen, pruefeAuswahl, positionenFuer, vollerStapel, kartenZahl, ohneKarte } from './logik.js';

export const ZIEL_PUNKTE = 6000;
export const MIN_PLAETZE = 2;
export const MAX_PLAETZE = 6;

// ---------- Zufall ----------

const vorrat = new Uint32Array(64);
let frei = 0;
/** Gleichverteilt in [0, 1) aus dem Zufall des Geräts (crypto), nicht aus Math.random. */
function geraeteZufall() {
  if (frei === 0) { globalThis.crypto.getRandomValues(vorrat); frei = vorrat.length; }
  return vorrat[--frei] / 4294967296;
}
let zufall = geraeteZufall;
/** Tests spielen feste Folgen: setzeZufall(f). f darf für eine Karte auch ihren Namen liefern. Ohne Argument gilt wieder der Zufall des Geräts. */
export function setzeZufall(f) { zufall = f || geraeteZufall; }

/** Eine ganze Zahl von 0 bis n - 1, jede gleich wahrscheinlich. */
export const zufallsZahl = (n) => Math.floor(zufall() * n);

export function wuerfle(n) {
  const w = [];
  for (let i = 0; i < n; i++) w.push(1 + Math.floor(zufall() * 6));
  return w;
}

/** Nimmt die nächste Karte vom Stapel. Ist er leer, kommen vorher alle 56 zurück. karte (nur Tests und Tutorial): genau diese. */
function zieheVomStapel(s, karte) {
  let nr = STAPEL.findIndex((k) => k.id === karte);
  if (nr < 0) {
    const mengen = s.stapel && kartenZahl(s.stapel) ? s.stapel : vollerStapel(), z = zufall();
    if (typeof z === 'string') return zieheVomStapel(s, z);
    let x = Math.floor(z * kartenZahl(mengen));
    for (nr = 0; x >= mengen[nr]; nr++) x -= mengen[nr];
  }
  if (s.stapel) s.stapel = ohneKarte(s.stapel, nr);
  return STAPEL[nr].id;
}

// ---------- Fragen an den Zustand ----------

export const istBonus = (karte) => karte in KARTEN_NR && karte !== 'x2';
export const istPunkteKarte = (karte) => karte in KARTEN_NR;
/** Der Platz, der in jeder Runde als Letzter würfelt. */
export const letzterPlatz = (s) => (s.starter + s.n - 1) % s.n;
/**
 * Der wievielte jeder am Ende ist: Wer gewonnen hat, ist Erster – mit dem Kleeblatt auch mit weniger Punkten –, bei
 * den anderen zählen die Punkte. Gleich viele teilen sich einen Rang.
 */
export const raenge = (punkte, sieger) => punkte.map((x, i) => (sieger.includes(i) ? 1 : 1 + punkte.filter((y, j) => j !== i && (sieger.includes(j) || y > x)).length));
/** Jemand hat in dieser Runde schon 6.000 aufgeschrieben: Wer jetzt dran ist, hat seinen letzten Zug. */
export const istLetzterZug = (s) => s.ziel >= 0;
/** Die Plätze, die in dieser Runde nach dem Würfelnden noch drankommen, in ihrer Reihenfolge. */
export function folgende(s) {
  const liste = [];
  for (let p = s.dran; p !== letzterPlatz(s);) { p = (p + 1) % s.n; liste.push(p); }
  return liste;
}
/** Wie viele Karten noch im Stapel liegen (null = es wird jedes Mal neu gemischt). */
export const kartenImStapel = (s) => (s.stapel ? kartenZahl(s.stapel) : null);

/** So sieht der Solver für zwei die Lage dessen, der dran ist (Stände in 50er-Schritten). */
export function rechenLage(s) {
  const ich = s.dran, er = 1 - ich;
  return { a: s.stand[ich] / 50, b: s.stand[er] / 50, pos: ich === s.starter ? 0 : 1, schluss: istLetzterZug(s) };
}

/** Welche Aktionen nach einer Auswahl erlaubt sind. rest = Würfel, die danach noch im Becher wären. */
export function erlaubteAktionen(karte, rest, klee) {
  if (karte === 'feuerwerk') return ['weiter'];
  if (karte === 'kleeblatt') return rest > 0 || klee === 0 ? ['weiter'] : ['sieg'];
  if (karte === 'plusminus' || karte === 'strasse') return rest > 0 ? ['weiter'] : ['stopp', 'karte'];
  return rest > 0 ? ['stopp', 'weiter'] : ['stopp', 'karte'];
}

/** Prüft eine Auswahl (Positionen im Wurf) für die aktuelle Karte. Ergebnis: {k, pts, …} oder null. */
export function pruefeWahl(s, positionen) {
  const z = s.zug;
  if (!z || !z.wurf || !Array.isArray(positionen) || positionen.length === 0) return null;
  const gesehen = new Set();
  for (const p of positionen) {
    if (!Number.isInteger(p) || p < 0 || p >= z.wurf.length || gesehen.has(p)) return null;
    gesehen.add(p);
  }
  if (z.karte === 'strasse') {
    const zahlen = [];
    for (const p of positionen) {
      const a = z.wurf[p];
      if (z.liegt.includes(a) || zahlen.includes(a)) return null;
      zahlen.push(a);
    }
    return { k: zahlen.length, pts: 0, zahlen };
  }
  // Beim Feuerwerk muss alles Gültige zur Seite – weniger geht nicht.
  if (z.karte === 'feuerwerk' && positionen.length !== allesGueltige(s).length) return null;
  return pruefeAuswahl(z.wurf, positionen);
}

/** Alles, was im Wurf zählt (Feuerwerk legt genau das zur Seite; „Alles Gültige“ wählt es aus). */
export function allesGueltige(s) {
  const z = s.zug;
  if (z.karte === 'strasse') return neueZahlen(z.liegt, z.wurf).map((a) => z.wurf.indexOf(a));
  const o = auswahlen(z.wurf);
  return o.length ? positionenFuer(z.wurf, o[o.length - 1]) : [];
}

function istNiete(karte, liegt, wurf) {
  if (karte === 'strasse') return neueZahlen(liegt, wurf).length === 0;
  return auswahlen(wurf).length === 0;
}

// ---------- Bilder ----------

/** Momentaufnahme des Tischs. art sagt, was gerade passiert ist; mehr trägt das Besondere dieses Bildes. */
export function bildVon(s, art, mehr) {
  const z = s.zug;
  const b = { art, platz: s.dran, runde: s.runde, stand: s.stand.slice(), ziel: s.ziel, starter: s.starter };
  if (z) {
    b.karte = z.karte; b.punkte = z.punkte; b.wuerfel = z.wuerfel;
    b.wurf = z.wurf ? z.wurf.slice() : null; b.seite = z.seite.slice(); b.liegt = z.liegt.slice();
    b.klee = z.klee; b.phase = z.phase; b.abzug = z.abzug;
  }
  if (s.ende) b.ende = { sieger: s.ende.sieger.slice(), art: s.ende.art };
  return Object.assign(b, mehr);
}

// ---------- Ablauf ----------

function neuerZug(s) {
  s.zugNr++;
  s.zug = { punkte: 0, karte: null, karten: 0, wuerfel: 6, wurf: null, seite: [], liegt: [], klee: 0, abzug: 0, phase: 'karte', ergebnis: null };
}

/** n Plätze, starter beginnt jede Runde. mitStapel false: jede Karte aus allen 56 (nur zum Nachprüfen der Tabelle). */
export function neuesSpiel(n, starter, mitStapel = true) {
  if (!Number.isInteger(n) || n < MIN_PLAETZE || n > MAX_PLAETZE) throw new Error('Tutto geht mit zwei bis sechs Plätzen.');
  const s = {
    n, stand: new Array(n).fill(0), starter, dran: starter, runde: 1, ziel: -1, ende: null, zug: null, zugNr: 0,
    stapel: mitStapel ? vollerStapel() : null,
  };
  neuerZug(s);
  return s;
}

function deckeAuf(s, karte) {
  const z = s.zug;
  z.karte = zieheVomStapel(s, karte);
  z.karten++;
  z.wuerfel = 6; z.wurf = null; z.seite = []; z.liegt = []; z.klee = 0;
  if (z.karte === 'stop') {
    z.ergebnis = { art: 'stop', verloren: z.punkte, gebucht: 0 };
    z.punkte = 0;
    z.phase = 'ende';
  } else z.phase = 'rollen';
}

function wirf(s, wurf) {
  const z = s.zug;
  z.wurf = wurf || wuerfle(z.wuerfel);
  if (istNiete(z.karte, z.liegt, z.wurf)) {
    if (z.karte === 'feuerwerk') z.ergebnis = { art: 'feuerwerk', gebucht: z.punkte, verloren: 0 };
    else { z.ergebnis = { art: 'niete', verloren: z.punkte, gebucht: 0 }; z.punkte = 0; }
    z.phase = 'ende';
    return true;
  }
  z.phase = z.karte === 'feuerwerk' ? 'pflicht' : 'wahl';
  return false;
}

/** Feuerwerk: Alles Gültige kommt zur Seite, danach wird weitergewürfelt. */
function feuerwerkSchritt(s, bilder) {
  const z = s.zug;
  const alle = auswahlen(z.wurf);
  const o = alle[alle.length - 1];
  const pos = positionenFuer(z.wurf, o);
  bilder.push(bildVon(s, 'wahl', { pos, aktion: 'pflicht' }));
  for (const p of pos) z.seite.push(z.wurf[p]);
  z.punkte += o.pts;
  z.wuerfel -= o.k;
  z.wurf = [];
  if (z.wuerfel === 0) {
    bilder.push(bildVon(s, 'tutto', { abzuege: [] }));
    z.wuerfel = 6; z.seite = [];
  }
  z.wurf = null;
  z.phase = 'rollen';
}

/** Punkte aufschreiben, Spielende prüfen, den Nächsten dranlassen. */
function schliesseZug(s) {
  const z = s.zug, ich = s.dran;
  if (z.ergebnis.art === 'kleeblatt') {
    s.ende = { sieger: [ich], art: 'kleeblatt' };
    s.zug = null;
    return;
  }
  s.stand[ich] += z.ergebnis.gebucht;
  if (s.stand[ich] >= ZIEL_PUNKTE && s.ziel < 0) s.ziel = ich;
  if (ich === letzterPlatz(s)) {
    if (s.ziel >= 0) {
      const max = Math.max(...s.stand);
      s.ende = { sieger: s.stand.map((p, i) => (p === max ? i : -1)).filter((i) => i >= 0), art: 'punkte' };
      s.zug = null;
      return;
    }
    s.runde++;
  }
  s.dran = (ich + 1) % s.n;
  neuerZug(s);
}

/**
 * Alles, was ohne Entscheidung weitergeht: neue Karte nach einem Tutto, würfeln, Feuerwerk, Zugende.
 * Hält an, sobald jemand entscheiden muss (phase „wahl“), ein neuer Zug beginnt oder das Spiel vorbei ist.
 * vorgabe (nur Tests): {karten: […], wuerfe: […]} werden der Reihe nach statt des Zufalls genommen.
 * selbst: Es würfelt ein Mensch. Dann hält auch das Feuerwerk nach jedem Wurf an (phase „wahl“, erlaubt ist nur
 * alles Gültige und „weiter“) – zu entscheiden gibt es nichts, aber würfeln will man selbst. Bei einem Bot läuft es durch.
 */
function laufe(s, bilder, vorgabe, selbst) {
  const v = vorgabe || {};
  for (let schritte = 0; schritte < 2000; schritte++) {
    const z = s.zug;
    if (!z || s.ende) return;
    if (z.phase === 'karte') {
      if (z.karten === 0) return;                       // Zugbeginn: Das tippt der Spieler selbst an.
      deckeAuf(s, v.karten && v.karten.shift());
      bilder.push(bildVon(s, 'karte'));
    } else if (z.phase === 'rollen') {
      const niete = wirf(s, v.wuerfe && v.wuerfe.shift());
      bilder.push(bildVon(s, 'wurf', niete ? { niete: true } : undefined));
    } else if (z.phase === 'pflicht') {
      if (selbst) { z.phase = 'wahl'; return; }
      feuerwerkSchritt(s, bilder);
    } else if (z.phase === 'ende') {
      const r = z.ergebnis;
      bilder.push(bildVon(s, 'aus', { grund: r.art, gebucht: r.gebucht, verloren: r.verloren }));
      schliesseZug(s);
      bilder.push(bildVon(s, s.ende ? 'ende' : 'zug'));
      return;
    } else return;                                      // „wahl“: Jetzt wird entschieden.
  }
  throw new Error('Der Ablauf hört nicht auf.');
}

/** Das erste Bild eines Spiels: Der Starter ist dran, noch liegt keine Karte. */
export const startBild = (s) => bildVon(s, 'zug');

/** Zugbeginn: Karte aufdecken und würfeln. selbst: ein Mensch (siehe laufe). Ergebnis {ok} oder {ok: false, grund}. */
export function zieheKarte(s, bilder, vorgabe, selbst = false) {
  const z = s.zug;
  if (s.ende || !z || z.phase !== 'karte' || z.karten !== 0) return { ok: false, grund: 'Gerade ist keine Karte zu ziehen.' };
  const v = vorgabe || {};
  deckeAuf(s, v.karten && v.karten.shift());
  bilder.push(bildVon(s, 'karte'));
  laufe(s, bilder, v, selbst);
  return { ok: true };
}

/**
 * Würfel zur Seite legen und sagen, wie es weitergeht.
 * aktion: „weiter“ (würfeln), „stopp“ (aufschreiben), „karte“ (nach einem Tutto eine neue Karte),
 * „sieg“ (Kleeblatt geschafft). selbst: ein Mensch (siehe laufe).
 * Ergebnis {ok, tutto, abzuege} oder {ok: false, grund}.
 */
export function entscheide(s, positionen, aktion, bilder, vorgabe, selbst = false) {
  const z = s.zug, ich = s.dran;
  if (s.ende || !z || z.phase !== 'wahl') return { ok: false, grund: 'Gerade ist nichts zu entscheiden.' };
  const wahl = pruefeWahl(s, positionen);
  if (!wahl) return { ok: false, grund: 'Diese Würfel darfst du so nicht zur Seite legen.' };
  const rest = z.wuerfel - wahl.k;
  if (!erlaubteAktionen(z.karte, rest, z.klee).includes(aktion)) return { ok: false, grund: 'Das geht bei dieser Karte jetzt nicht.' };
  if (z.karte === 'feuerwerk') {
    feuerwerkSchritt(s, bilder);
    laufe(s, bilder, vorgabe, selbst);
    return { ok: true, tutto: rest === 0, abzuege: [] };
  }

  bilder.push(bildVon(s, 'wahl', { pos: positionen.slice(), aktion }));
  for (const p of positionen) z.seite.push(z.wurf[p]);
  z.wurf = z.wurf.filter((a, i) => !positionen.includes(i));
  z.wuerfel = rest;
  if (istPunkteKarte(z.karte)) z.punkte += wahl.pts;
  if (z.karte === 'strasse') z.liegt = z.liegt.concat(wahl.zahlen);

  const abzuege = [];
  if (rest === 0) {
    if (istBonus(z.karte)) z.punkte += Number(z.karte);
    else if (z.karte === 'x2') z.punkte *= 2;
    else if (z.karte === 'strasse') z.punkte += 2000;
    else if (z.karte === 'plusminus') {
      z.punkte += 1000;
      // Wer vorn liegt, verliert sofort 1.000 Punkte – alle Führenden, nur nicht, wer gerade würfelt.
      const max = Math.max(...s.stand);
      if (max > 0) {
        s.stand.forEach((p, j) => {
          if (j === ich || p !== max) return;
          const weg = Math.min(1000, p);
          s.stand[j] -= weg;
          z.abzug += weg;
          abzuege.push({ platz: j, punkte: weg });
        });
      }
    } else if (z.karte === 'kleeblatt') z.klee++;
    bilder.push(bildVon(s, 'tutto', { abzuege }));
  }

  if (aktion === 'weiter') {
    if (rest === 0) { z.wuerfel = 6; z.seite = []; }   // Kleeblatt nach dem ersten Tutto: wieder alle sechs
    z.wurf = null;
    z.phase = 'rollen';
  } else if (aktion === 'karte') {
    z.wurf = null;
    z.phase = 'karte';
  } else if (aktion === 'stopp') {
    z.ergebnis = { art: 'gebucht', gebucht: z.punkte, verloren: 0 };
    z.phase = 'ende';
  } else {
    z.ergebnis = { art: 'kleeblatt', gebucht: 0, verloren: 0 };
    z.phase = 'ende';
  }
  laufe(s, bilder, vorgabe, selbst);
  return { ok: true, tutto: rest === 0, abzuege };
}
