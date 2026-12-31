/*
 * Die Sitzung: ein Handy an einem Tisch. Drei Arten mit derselben Bedienung für die Oberfläche:
 *
 *   TrainingSitzung  du gegen ein bis drei Bots, alles auf dem Handy, geht ohne Netz.
 *   TutorialSitzung  dasselbe mit festen Karten und Würfen – die geführte erste Runde (js/tutorial.js).
 *   OnlineSitzung    ein Tisch auf dem Server, an dem mehrere Handys sitzen.
 *
 * Beide halten den Stand des Tischs (js/tisch.js), nehmen Aktionen an (tu) und melden, was sich getan hat:
 *   'stand'    der Tisch hat sich geändert (Plätze, Phase)
 *   'bilder'   neue Bilder zum Abspielen: (bilder, {eigen}) – eigen: aus einer eigenen Aktion
 *   'sprung'   nichts abspielen, einfach den Stand zeigen (frisch geöffnet oder zu viel verpasst)
 *   'status'   die Verbindung: 'ok', 'offline', 'weg' (Tisch gibt es nicht mehr), 'veraltet', 'einrichtung'
 *   'anwesend' wer zuletzt wann da war
 *
 * Die Oberfläche sagt mit frei(true), dass sie alles Gezeigte abgespielt hat. Erst dann lässt die Sitzung
 * den nächsten Bot würfeln – sonst liefen die Bots allen davon.
 *
 * Online gilt (README „Online-Tisch“):
 *  - Es läuft immer genau ein Aufruf: schreiben, wenn etwas ansteht, sonst nachsehen.
 *  - Jede Änderung baut auf der Version auf, die das Handy kennt. War ein anderer schneller, kommt dessen
 *    Stand zurück, und die Aktion wird darauf neu gerechnet (oder passt nicht mehr und entfällt).
 *  - Geht eine Antwort verloren, wird genau dasselbe noch einmal geschickt. Kam es beim ersten Mal doch an,
 *    erkennt das Handy sein Zeichen (wids) im Stand wieder und würfelt nicht neu.
 *  - Für Bots würfelt das Handy des Gastgebers. Ist er nicht da, übernimmt nach ein paar Sekunden der
 *    Nächste am Tisch; schreiben zwei gleichzeitig, gewinnt einer, der andere bekommt dessen Zug.
 */
import { tu, lage, trainingsTisch, neuerTisch, platzVon, chefPlatz, Regelfehler, FORMAT, BOT_STUFEN, stufeVon } from './tisch.js';
import { neuerBot } from './bot.js';
import { STAPEL, vollerStapel, ohneKarte } from './logik.js';
import { Netzfehler, Serverfehler, zufallsText } from './netz.js';

/** Ab so vielen Sekunden ohne Lebenszeichen gilt jemand als nicht da. */
export const WEG_NACH = 20;

class Basis {
  constructor() {
    this.hoerer = {};
    this.bot = neuerBot();
    this.istFrei = true;
    this.stand = null;
    this.status = 'ok';
    this.anwesend = {};
  }

  an(name, fn) { (this.hoerer[name] ||= []).push(fn); return this; }

  melde(name, ...args) { for (const fn of this.hoerer[name] || []) fn(...args); }

  /** Was gerade zu tun ist und von wem (js/tisch.js lage). */
  get lage() { return lage(this.stand, this.ich.id); }
}

// ---------- Training ----------

const istStapel = (x) => Array.isArray(x) && x.length === STAPEL.length && x.every((n, i) => Number.isInteger(n) && n >= 0 && n <= STAPEL[i].anzahl);

/** Ein gemerktes Spiel allein, das sich weiterspielen lässt: du auf Platz 0, dahinter ein bis drei Bots. */
export function istTrainingsStand(st) {
  if (!st || st.f !== FORMAT || !Array.isArray(st.plaetze) || !st.spiel || !Array.isArray(st.spiel.stand)) return false;
  const n = st.plaetze.length;
  return n >= 2 && n <= 4 && st.spiel.n === n && st.spiel.stand.length === n
    && st.plaetze[0].art === 'mensch' && st.plaetze.slice(1).every((p) => p && p.art === 'bot');
}

/**
 * Schreibt zu jedem Bild, was in dem Moment noch im Stapel lag – der Coach zeigt es an und rechnet damit. stapel: der
 * Stapel vor dem ersten Bild. Am Online-Tisch wandern die Bilder über den Server, dort steht es nicht dabei.
 */
function stapelDazu(bilder, stapel) {
  let rest = stapel;
  for (const b of bilder) {
    if (b.art === 'karte' && rest) rest = ohneKarte(rest, STAPEL.findIndex((k) => k.id === b.karte));
    b.stapel = rest;
  }
  return bilder;
}

export class TrainingSitzung extends Basis {
  /**
   * speicher: {lies(), schreib(daten)} – der Speicher des Handys, oder nichts (Tests).
   * stufe, bots: wie stark und wie viele Bots das nächste neue Spiel hat (ein gemerktes behält seine).
   */
  constructor({ ich, speicher, stufe, bots }) {
    super();
    this.art = 'training';
    this.ich = ich;
    this.speicher = speicher || null;
    this.naechsterStarter = 0;
    this.vorgabe = null;
    this.stelleEin({ stufe, bots });
  }

  /** Stufe und Zahl der Bots fürs nächste neue Spiel. */
  stelleEin({ stufe, bots }) {
    if (BOT_STUFEN.includes(stufe)) this.stufe = stufe; else if (!this.stufe) this.stufe = 'schwer';
    if (Number.isInteger(bots) && bots >= 1 && bots <= 3) this.bots = bots; else if (!this.bots) this.bots = 1;
  }

  /** Mit welcher Stufe und wie vielen Bots das Spiel auf dem Tisch läuft. */
  get gegner() {
    const bots = this.stand ? this.stand.plaetze.filter((p) => p.art === 'bot') : [];
    return { stufe: bots.length ? stufeVon(bots[0]) : this.stufe, bots: bots.length || this.bots };
  }

  /** Lädt das angefangene Spiel oder beginnt ein neues. */
  start() {
    const d = this.speicher && this.speicher.lies();
    if (d && istTrainingsStand(d.stand)) {
      this.stand = d.stand;
      this.stand.plaetze[0].id = this.ich.id;
      // Ein Spiel von vor t10 hat noch keine Nummer. Ist es schon vorbei, steckt es in der alten Bilanz: nicht noch einmal zählen.
      if (!this.stand.nr) this.stand.nr = this.stand.phase === 'ende' ? 'alt' : zufallsText(8);
      // Bis t10 kam gegen Bots jede Karte aus allen 56. Ein angefangenes Spiel bekommt einen frisch gemischten Stapel.
      if (!istStapel(this.stand.spiel.stapel)) this.stand.spiel.stapel = vollerStapel();
      this.naechsterStarter = Number.isInteger(d.naechsterStarter) && d.naechsterStarter >= 0 ? d.naechsterStarter : 0;
      this.melde('stand');
      this.melde('sprung');
    } else this.neuesSpiel();
  }

  merke() { if (this.speicher) this.speicher.schreib({ stand: this.stand, naechsterStarter: this.naechsterStarter }); }

  /** Neues Spiel. Wer anfängt, wechselt von Spiel zu Spiel reihum. */
  neuesSpiel() {
    const n = this.bots + 1;
    const { stand, bilder } = trainingsTisch(this.ich, this.naechsterStarter % n, this.stufe, this.bots);
    stand.nr = zufallsText(8);                       // daran zählt die Statistik jedes Spiel genau einmal (js/statistik.js)
    this.naechsterStarter = (this.naechsterStarter % n + 1) % n;
    this.stand = stand;
    this.bot = neuerBot();
    this.merke();
    this.melde('stand');
    this.melde('sprung');
    this.melde('bilder', stapelDazu(bilder, stand.spiel.stapel), { eigen: false });
  }

  async tu(a) {
    const stapel = this.stand.spiel.stapel;
    const erg = tu(this.stand, a, { ich: this.ich.id, bot: this.bot, vorgabe: this.vorgabe });
    this.stand = erg.stand;
    this.merke();
    this.melde('stand');
    if (erg.bilder.length) this.melde('bilder', stapelDazu(erg.bilder, stapel), { eigen: a.art !== 'botzug' });
    return { bilder: erg.bilder };
  }

  frei(ist) {
    this.istFrei = ist;
    if (!ist) return;
    // Nicht mitten im Aufruf der Oberfläche würfeln: erst wenn sie fertig gezeichnet hat.
    Promise.resolve().then(() => {
      if (this.istFrei && this.stand && this.lage.automatisch) return this.tu({ art: 'botzug' });
      return null;
    }).catch((e) => console.error(e));
  }

  schlafen() { /* ohne Netz gibt es nichts anzuhalten */ }

  ende() { this.hoerer = {}; }
}

// ---------- Tutorial ----------

/**
 * Die geführte erste Runde: du und ein Bot, Karten und Würfe stehen fest (ablauf: {karten: […], wuerfe: […]}
 * aus js/tutorial.js). Nichts wird gemerkt, und der Bot würfelt nicht von selbst los – erst wenn das
 * Tutorial weiter() sagt, damit vorher der Text dazu gelesen ist.
 */
export class TutorialSitzung extends TrainingSitzung {
  constructor({ ich, ablauf }) {
    super({ ich, speicher: null, stufe: 'schwer', bots: 1 });
    this.art = 'tutorial';
    this.ablauf = ablauf;
  }

  start() { this.neuesSpiel(); }

  neuesSpiel() {
    this.vorgabe = { karten: this.ablauf.karten.slice(), wuerfe: this.ablauf.wuerfe.map((w) => w.slice()) };
    const { stand, bilder } = trainingsTisch(this.ich, 0, 'schwer', 1);     // du fängst an
    stand.plaetze[1].name = this.ablauf.bot || 'Bot';
    this.stand = stand;
    this.bot = neuerBot();
    this.melde('stand');
    this.melde('sprung');
    this.melde('bilder', bilder, { eigen: false });
  }

  frei(ist) { this.istFrei = ist; }

  /** Der Bot ist dran und darf jetzt würfeln. */
  weiter() {
    if (this.stand && this.lage.automatisch) return this.tu({ art: 'botzug' });
    return Promise.resolve(null);
  }
}

// ---------- Online ----------

const TAKT = { lobby: 1500, dran: 3000, spiel: 1000, ende: 2500, ruhe: 30000 };
/** Die Zeichen so vieler letzter Änderungen trägt der Stand mit (rechne). Bis t9 waren es acht; ein Feuerwerk von Hand hat mehr. */
const ZEICHEN = 20;

export class OnlineSitzung extends Basis {
  /**
   * server: {neu, lesen, schreiben} (js/netz.js). tempo: Faktor für alle Wartezeiten (Tests laufen schneller).
   * freund(): die eigene Kennung für die Freundesliste (js/freunde.js), sobald es sie gibt.
   */
  constructor({ code, ich, server, tempo = 1, freund = null }) {
    super();
    this.art = 'online';
    this.code = code;
    this.ich = ich;
    this.server = server;
    this.tempo = tempo;
    this.freund = freund || (() => '');
    this.version = 0;
    this.bildNr = 0;
    this.auftraege = [];
    this.zu = false;
    this.ruht = false;
    this.fehlversuche = 0;
    this.freiSeit = Date.now();
    this.neuUm = Date.now();          // wann sich am Tisch zuletzt etwas getan hat
    this.wecker = null;
    this.laeuft = false;
    this.status = 'verbinde';
  }

  // --- öffnen

  /** Macht einen neuen Tisch auf (das Handy ist Gastgeber) und setzt sich daran. */
  async oeffneNeu() {
    const stand = this.mitKennung(neuerTisch(this.ich));
    const r = await this.server.neu(this.code, this.ich.id, stand);
    this.stand = stand;
    this.version = r.version;
    this.bildNr = r.bild;
    this.setzeStatus('ok');
    this.melde('stand');
    this.melde('sprung');
    this.schleife();
  }

  /** Geht an einen bestehenden Tisch. false: Den Tisch gibt es nicht (mehr). */
  async oeffne() {
    const r = await this.server.lesen(this.code, this.ich.id, 0, 0);
    if (!r.gibt) return false;
    this.uebernimm(r, { erstes: true });
    if (this.status !== 'veraltet') this.setzeStatus('ok');
    this.schleife();
    return true;
  }

  // --- für die Oberfläche

  /** Eine Aktion am Tisch. Erfüllt sich, wenn der Server sie hat; scheitert mit einem Regelfehler. */
  tu(a) {
    return new Promise((ok, fehler) => {
      if (this.zu || this.status === 'weg' || this.status === 'veraltet') { fehler(new Regelfehler('Dieser Tisch ist nicht mehr erreichbar.')); return; }
      // Eine Karte und eine Auswahl gelten nur für den Zug, für den sie getippt wurden (schreibeAuftrag).
      this.auftraege.push({ a, ok, fehler, fertig: null, versuche: 0, zug: a.art === 'karte' || a.art === 'wahl' ? this.zugJetzt() : '' });
      this.wecke();
    });
  }

  /** Welcher Zug gerade läuft: Partie und Nummer. */
  zugJetzt() {
    const s = this.stand && this.stand.spiel;
    return s ? `${this.stand.partie}|${s.zugNr}` : '';
  }

  frei(ist) {
    if (ist && !this.istFrei) this.freiSeit = Date.now();
    this.istFrei = ist;
    if (ist) this.wecke();
  }

  /** App im Hintergrund: nicht mehr nachsehen (die anderen sehen einen dann als „nicht da“). */
  schlafen(ja) {
    this.ruht = ja;
    if (!ja) this.wecke();
  }

  ende() {
    this.zu = true;
    this.hoerer = {};
    for (const x of this.auftraege.splice(0)) x.fehler(new Regelfehler('Der Tisch wurde verlassen.'));
    this.wecke();
  }

  /** Ist dieser Mensch gerade da? Für einen selbst immer ja; ohne Auskunft des Servers auch. */
  istDa(id) {
    if (id === this.ich.id) return true;
    const s = this.anwesend[id];
    return s !== undefined && s + (Date.now() - this.anwesendUm) / 1000 <= WEG_NACH;
  }

  // --- intern

  setzeStatus(s) {
    if (s === this.status) return;
    this.status = s;
    this.melde('status', s);
  }

  wecke() {
    if (this.wecker) { const w = this.wecker; this.wecker = null; w(); }
  }

  warte(ms) {
    return new Promise((fertig) => {
      const uhr = setTimeout(() => { this.wecker = null; fertig(); }, Math.max(0, ms));
      this.wecker = () => { clearTimeout(uhr); fertig(); };
    });
  }

  /** Der wievielte in der Reihe ich bin, wenn ein Bot würfeln muss: Gastgeber zuerst, dann nach Sitzordnung. */
  rang() {
    const st = this.stand, chef = chefPlatz(st);
    const reihe = st.plaetze.map((p, i) => i).filter((i) => st.plaetze[i].art === 'mensch');
    reihe.sort((x, y) => (x === chef ? -1 : 0) - (y === chef ? -1 : 0) || x - y);
    let vor = 0;
    for (const i of reihe) {
      const p = st.plaetze[i];
      if (p.id === this.ich.id) return vor;
      if (this.istDa(p.id)) vor++;
    }
    return -1;                                    // Zuschauer würfeln nicht für Bots
  }

  /** In wie vielen Millisekunden ich für den Bot würfeln soll. null: gar nicht (jetzt). */
  botIn() {
    if (!this.stand || this.ruht || this.status === 'veraltet' || !this.lage.automatisch || !this.istFrei) return null;
    const rang = this.rang();
    if (rang < 0) return null;
    return Math.max(0, this.freiSeit + rang * 5000 * this.tempo - Date.now());
  }

  takt() {
    if (this.ruht) return TAKT.ruhe;
    const l = this.stand ? this.lage : { phase: 'lobby' };
    let t = l.phase === 'spiel' ? (l.amZug ? TAKT.dran : TAKT.spiel) : (TAKT[l.phase] || TAKT.spiel);
    // Tut sich lange nichts (jemand überlegt, der Tisch steht über Nacht offen), seltener nachsehen.
    const still = (Date.now() - this.neuUm) / this.tempo;
    if (still > 600000) t = Math.max(t, 10000); else if (still > 120000) t = Math.max(t, 3000);
    t *= this.tempo;
    const b = this.botIn();
    return b === null ? t : Math.min(t, b);
  }

  async schleife() {
    if (this.laeuft) return;
    this.laeuft = true;
    while (!this.zu) {
      let pause;
      try {
        if (this.auftraege.length) await this.schreibeAuftrag(this.auftraege[0]);
        else if (this.botIn() === 0) await this.schreibeBot();
        else if (!this.ruht) await this.lies();
        this.fehlversuche = 0;
        if (this.status === 'offline' || this.status === 'verbinde' || this.status === 'einrichtung') this.setzeStatus('ok');
        pause = this.auftraege.length ? 0 : this.takt();
      } catch (e) {
        if (this.zu) break;
        if (e instanceof Netzfehler) this.setzeStatus('offline');
        else if (e instanceof Serverfehler && e.einrichtung) this.setzeStatus('einrichtung');
        else if (!(e instanceof Serverfehler)) console.error(e);
        // Erst schnell, dann langsamer noch einmal: 1, 2, 4, 8 Sekunden.
        pause = Math.min(8000, 1000 * 2 ** Math.min(this.fehlversuche++, 3)) * this.tempo;
      }
      if (this.zu) break;
      await this.warte(pause);
    }
    this.laeuft = false;
  }

  async lies() {
    const r = await this.server.lesen(this.code, this.ich.id, this.version, this.bildNr);
    if (this.zu) return;
    this.uebernimm(r, {});
  }

  /** Nimmt, was der Server zeigt. opt.erstes: gerade geöffnet; opt.eigen: Die Bilder stammen von mir. */
  uebernimm(r, opt) {
    if (!r.gibt) {
      this.setzeStatus('weg');
      for (const x of this.auftraege.splice(0)) x.fehler(new Regelfehler('Diesen Tisch gibt es nicht mehr.'));
      return;
    }
    this.anwesend = r.anwesend || {};
    this.anwesendUm = Date.now();
    let neuerStand = false;
    if (r.stand && (r.version !== this.version || !this.stand)) {
      if (!(r.stand.f <= FORMAT)) { this.setzeStatus('veraltet'); return; }
      this.stand = r.stand;
      this.version = r.version;
      this.freiSeit = this.neuUm = Date.now();
      neuerStand = true;
    }
    const neu = (r.bilder || []).filter((b) => b.nr > this.bildNr);
    let sprung = !!opt.erstes;
    if (r.bild > this.bildNr) {
      // Lücke: Dazwischen fehlt etwas (lange weg gewesen). Dann nichts abspielen, nur den Stand zeigen.
      if (!neu.length || neu[0].nr !== this.bildNr + 1) sprung = true;
      this.bildNr = r.bild;
    }
    if (neuerStand || sprung) this.melde('stand');
    if (sprung) this.melde('sprung');
    else if (neu.length) this.melde('bilder', neu, { eigen: !!opt.eigen });
    this.melde('anwesend');
  }

  /** Schickt einen fertig gerechneten Stand. Ergebnis: 'ok', 'meins' (kam schon an), 'anders', 'weg'. */
  async sende(f) {
    const r = await this.server.schreiben(this.code, this.ich.id, f.version, f.stand, f.bilder, this.bildNr);
    if (this.zu) return 'weg';
    if (r.ok) {
      this.stand = f.stand;
      this.version = r.version;
      this.freiSeit = this.neuUm = Date.now();
      f.bilder.forEach((b, i) => { b.nr = r.bild - f.bilder.length + i + 1; });
      this.bildNr = r.bild;
      this.melde('stand');
      if (f.bilder.length) this.melde('bilder', f.bilder, { eigen: f.eigen });
      return 'ok';
    }
    if (!r.gibt) { this.uebernimm(r, {}); return 'weg'; }
    const meins = !!r.stand && Array.isArray(r.stand.wids) && r.stand.wids.includes(f.wid);
    this.uebernimm(r, { eigen: meins && f.eigen });
    return meins ? 'meins' : 'anders';
  }

  /** An den eigenen Platz gehört die Kennung für die Freundesliste: Nur so kann einen jemand am Tisch fragen. */
  mitKennung(stand) {
    const p = stand.plaetze[platzVon(stand, this.ich.id)], k = this.freund();
    if (p && k) p.freund = k;
    return stand;
  }

  rechne(a, eigen) {
    const erg = tu(this.stand, a, { ich: this.ich.id, bot: this.bot });
    this.mitKennung(erg.stand);
    // Das Zeichen dieser Änderung. Der Stand trägt die letzten zwanzig mit, damit ein Handy seine Änderung auch
    // dann wiedererkennt, wenn inzwischen schon andere geschrieben haben.
    const wid = zufallsText(10);
    erg.stand.wids = (Array.isArray(this.stand.wids) ? this.stand.wids.slice(1 - ZEICHEN) : []).concat([wid]);
    // Mehr als 80 Bilder nimmt der Server nicht (ein Feuerwerk mit einem Dutzend Tuttos): die letzten behalten.
    return { stand: erg.stand, bilder: erg.bilder.slice(-80), version: this.version, eigen, wid };
  }

  async schreibeAuftrag(x) {
    if (!x.fertig) {
      try { x.fertig = this.rechne(x.a, true); } catch (e) {
        this.auftraege.shift();
        x.fehler(e);
        return;
      }
    }
    let wie;
    try { wie = await this.sende(x.fertig); } catch (e) {
      // Netzfehler: Der Auftrag bleibt, wie er ist, und geht gleich noch einmal hinaus.
      if (!(e instanceof Serverfehler) || e.einrichtung) throw e;
      this.auftraege.shift();
      x.fehler(new Regelfehler(`Der Server hat das nicht angenommen (${e.message}).`));
      return;
    }
    if (wie === 'ok' || wie === 'meins') {
      this.auftraege.shift();
      x.ok({ bilder: wie === 'ok' ? x.fertig.bilder : [] });
    } else if (wie === 'anders') {
      if (x.zug && x.zug !== this.zugJetzt()) {
        // Der Zug ist längst vorbei: Die Änderung war angekommen, nur die Antwort nicht, und danach ist so viel passiert,
        // dass ihr Zeichen aus dem Stand gefallen ist – oder ein Bot ist eingesprungen. Für den nächsten Zug gilt sie nicht.
        this.auftraege.shift();
        x.ok({ bilder: [] });
        return;
      }
      x.fertig = null;                               // auf dem neuen Stand noch einmal rechnen
      if (++x.versuche > 5) {
        this.auftraege.shift();
        x.fehler(new Regelfehler('Das hat sich mit jemand anderem überschnitten. Versuch es noch einmal.'));
      }
    }
  }

  async schreibeBot() {
    let f;
    try { f = this.rechne({ art: 'botzug' }, false); } catch (e) {
      if (!(e instanceof Regelfehler)) throw e;
      return;
    }
    await this.sende(f);
  }
}

/** Sitzt jemand mit dieser Kennung am Tisch? */
export const sitztAmTisch = (stand, id) => !!stand && platzVon(stand, id) >= 0;
