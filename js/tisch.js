/*
 * Der Tisch: wer an welchem Platz sitzt, in welcher Phase der Tisch ist, und jede Änderung daran.
 *
 * Der Stand ist reines JSON:
 *   { f, phase: 'lobby' | 'spiel' | 'ende', plaetze: [{id, name, art, chef?, auto?, weg?, siege?, stufe?, freund?}],
 *     spiel: Zustand aus js/spiel.js oder null, partie, fertig? }
 * Die Reihenfolge der Plätze ist die Sitzordnung; das Spiel kennt nur ihre Nummern.
 * fertig (seit t10): die Ergebnisse der letzten fünf Partien. Startet der Gastgeber gleich die nächste, zählt daran auch
 * das Handy noch richtig mit, das den Schluss verpasst hat (js/statistik.js).
 * freund (seit t10) steht an Menschen: die Kennung für die Freundesliste (js/freunde.js). Eingetragen von js/sitzung.js.
 * stufe steht nur an Bots: 'leicht' | 'mittel' | 'schwer' (seit t4). Fehlt sie – ein Tisch aus einer älteren
 * Fassung – oder würfelt ein Bot für einen Menschen, gilt 'schwer': So haben Bots bis t3 immer gespielt.
 * Ältere Fassungen tragen das Feld mit (tu kopiert den ganzen Stand), würfeln für einen Bot aber wie bisher.
 *
 * tu(stand, aktion, kontext) ist die einzige Stelle, an der sich ein Tisch ändert – beim Training auf dem
 * Handy, beim Online-Tisch auf dem Handy dessen, der gerade etwas tut (js/sitzung.js schickt das Ergebnis
 * zum Server). Sie ändert den übergebenen Stand nicht, sondern gibt {stand, bilder} zurück, oder sie wirft
 * einen Regelfehler mit einem Satz, den man dem Spieler zeigen kann.
 */
import { MAX_PLAETZE, MIN_PLAETZE, neuesSpiel, startBild, zieheKarte, entscheide, zufallsZahl } from './spiel.js';

export const FORMAT = 1;
export const NAME_MAX = 14;
/** Bots heißen so, dass sie niemand für ein Familienmitglied hält. */
export const BOT_NAMEN = ['Blechi', 'Schraube', 'Funke', 'Zahnrad', 'Robo'];
/** Wie gut ein Bot spielt (js/bot.js). Neue Bots kommen als „Mittel“ an den Tisch. */
export const BOT_STUFEN = ['leicht', 'mittel', 'schwer'];
export const STUFE_NEU = 'mittel';
export const STUFEN_NAME = { leicht: 'Leicht', mittel: 'Mittel', schwer: 'Schwer' };
/** Die Stufe, mit der für diesen Platz gewürfelt wird. */
export const stufeVon = (p) => (p && p.art === 'bot' && !p.auto && BOT_STUFEN.includes(p.stufe) ? p.stufe : 'schwer');

export class Regelfehler extends Error {}
const nein = (satz) => { throw new Regelfehler(satz); };

const kopie = (x) => JSON.parse(JSON.stringify(x));

/** Ein Name, wie er am Tisch steht: ohne Steuerzeichen, ohne doppelte Leerzeichen, höchstens NAME_MAX Zeichen. */
export function saubererName(name) {
  // eslint-disable-next-line no-control-regex
  return Array.from(String(name ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '').replace(/\s+/g, ' ').trim())
    .slice(0, NAME_MAX).join('').trim();
}

/** Der Name, falls er am Tisch schon vergeben ist, mit einer Nummer dahinter („Kim 2“). */
function freierName(stand, name, ausser) {
  const vergeben = (n) => stand.plaetze.some((p) => p.id !== ausser && p.name.toLowerCase() === n.toLowerCase());
  if (!vergeben(name)) return name;
  for (let i = 2; i < 10; i++) {
    const n = `${Array.from(name).slice(0, NAME_MAX - 2).join('')} ${i}`;
    if (!vergeben(n)) return n;
  }
  return name;
}

export const platzVon = (stand, id) => stand.plaetze.findIndex((p) => p.id === id);
export const chefPlatz = (stand) => stand.plaetze.findIndex((p) => p.chef);
/** Für diesen Platz würfelt ein Bot: Er ist einer, oder er vertritt gerade einen Menschen. */
export const istAutomatisch = (p) => p.art === 'bot' || !!p.auto;

/** Ein frischer Tisch in der Lobby. Wer ihn aufmacht, ist Gastgeber. */
export function neuerTisch(ich) {
  const name = saubererName(ich.name) || 'Gastgeber';
  return { f: FORMAT, phase: 'lobby', plaetze: [{ id: ich.id, name, art: 'mensch', chef: true }], spiel: null, partie: 0 };
}

/**
 * Der Tisch fürs Spiel allein: du und ein bis drei Bots der Stufe stufe. Die Karte wird jedes Mal aus allen
 * 56 gezogen (so rechnet der Solver, README „Der Solver“). Ein Bot allein heißt einfach „Bot“.
 */
export function trainingsTisch(ich, starter, stufe = 'schwer', bots = 1) {
  const n = Math.min(3, Math.max(1, Math.trunc(bots) || 1));
  const st = BOT_STUFEN.includes(stufe) ? stufe : 'schwer';
  const plaetze = [{ id: ich.id, name: 'Du', art: 'mensch', chef: true }];
  for (let i = 0; i < n; i++) plaetze.push({ id: `b${i + 1}`, name: n === 1 ? 'Bot' : BOT_NAMEN[i], art: 'bot', stufe: st });
  const stand = { f: FORMAT, phase: 'spiel', plaetze, spiel: neuesSpiel(n + 1, Math.min(starter, n), false), partie: 1 };
  return { stand, bilder: [startBild(stand.spiel)] };
}

/** Wer nachrückt, wenn der Gastgeber geht: der nächste Mensch, der noch am Tisch sitzt. */
function gibChefWeiter(stand) {
  if (stand.plaetze.some((p) => p.chef && p.art === 'mensch' && !p.weg)) return;
  stand.plaetze.forEach((p) => { delete p.chef; });
  const neu = stand.plaetze.find((p) => p.art === 'mensch' && !p.weg);
  if (neu) neu.chef = true;
}

function nachDemZug(stand) {
  if (stand.spiel.ende && stand.phase === 'spiel') {
    stand.phase = 'ende';
    for (const i of stand.spiel.ende.sieger) stand.plaetze[i].siege = (stand.plaetze[i].siege || 0) + 1;
  }
}

/** Bevor das Ergebnis vom Tisch kommt (nächste Partie, zurück in die Lobby): wer wie viele Punkte hatte und wer gewonnen hat. */
function merkeErgebnis(stand) {
  const s = stand.spiel;
  if (!s || !s.ende) return;
  stand.fertig = (Array.isArray(stand.fertig) ? stand.fertig.slice(-4) : []).concat([{
    nr: stand.partie, z: Math.floor(Date.now() / 1000), wer: stand.plaetze.map((p) => p.id), punkte: s.stand.slice(), sieger: s.ende.sieger.slice(),
  }]);
}

/**
 * Was gerade zu tun ist und von wem – für die Oberfläche und für den, der die Bots würfeln lässt.
 * { phase, platz (meiner, -1 = Zuschauer), chef, dran, amZug (ich muss etwas tun), automatisch (ein Bot ist dran) }
 */
export function lage(stand, ichId) {
  const platz = platzVon(stand, ichId);
  const l = { phase: stand.phase, platz, chef: platz >= 0 && !!stand.plaetze[platz].chef, dran: -1, amZug: false, automatisch: false };
  if (stand.phase === 'spiel' && stand.spiel && !stand.spiel.ende) {
    l.dran = stand.spiel.dran;
    const p = stand.plaetze[l.dran];
    l.automatisch = istAutomatisch(p);
    l.amZug = !l.automatisch && l.dran === platz;
  }
  return l;
}

/**
 * Eine Änderung am Tisch. kontext: {ich: Kennung dessen, der handelt, bot: neuerBot() für Bot-Züge,
 * vorgabe: feste Karten und Würfe (nur Tests)}.
 */
export function tu(alt, a, kontext) {
  const stand = kopie(alt);
  const bilder = [];
  const ich = kontext.ich;
  const platz = platzVon(stand, ich);
  const sitzt = platz >= 0;
  const bin = sitzt ? stand.plaetze[platz] : null;
  const s = stand.spiel;
  const laeuft = stand.phase === 'spiel' && s && !s.ende;

  switch (a.art) {
    case 'beitreten': {
      const name = saubererName(a.name) || nein('Bitte gib einen Namen ein.');
      if (sitzt) { if (stand.phase === 'lobby') bin.name = freierName(stand, name, ich); break; }
      if (stand.phase !== 'lobby') nein('Die Partie läuft schon. Du kannst zuschauen oder den Platz eines Bots übernehmen.');
      if (stand.plaetze.length >= MAX_PLAETZE) nein('Der Tisch ist voll.');
      stand.plaetze.push({ id: ich, name: freierName(stand, name, ich), art: 'mensch' });
      gibChefWeiter(stand);
      break;
    }
    case 'name': {
      if (!sitzt) nein('Du sitzt nicht an diesem Tisch.');
      const name = saubererName(a.name) || nein('Bitte gib einen Namen ein.');
      bin.name = freierName(stand, name, ich);
      break;
    }
    case 'bot': {
      if (!sitzt || !bin.chef) nein('Bots setzt der Gastgeber an den Tisch.');
      if (stand.phase !== 'lobby') nein('Das geht nur vor der Partie.');
      if (stand.plaetze.length >= MAX_PLAETZE) nein('Der Tisch ist voll.');
      const name = BOT_NAMEN.find((n) => !stand.plaetze.some((p) => p.name === n)) || 'Bot';
      let nr = 1;
      while (stand.plaetze.some((p) => p.id === `b${nr}`)) nr++;
      stand.plaetze.push({ id: `b${nr}`, name, art: 'bot', stufe: BOT_STUFEN.includes(a.stufe) ? a.stufe : STUFE_NEU });
      break;
    }
    case 'stufe': {
      if (!sitzt || !bin.chef) nein('Wie stark ein Bot spielt, stellt der Gastgeber ein.');
      if (stand.phase !== 'lobby') nein('Das geht nur vor der Partie.');
      const p = stand.plaetze[a.platz];
      if (!p || p.art !== 'bot') nein('An diesem Platz sitzt kein Bot.');
      if (!BOT_STUFEN.includes(a.stufe)) nein('Diese Stufe gibt es nicht.');
      p.stufe = a.stufe;
      break;
    }
    case 'entfernen': {
      if (!sitzt || !bin.chef) nein('Das kann nur der Gastgeber.');
      if (stand.phase !== 'lobby') nein('Das geht nur vor der Partie.');
      if (!Number.isInteger(a.platz) || !stand.plaetze[a.platz] || a.platz === platz) nein('Diesen Platz gibt es nicht.');
      stand.plaetze.splice(a.platz, 1);
      break;
    }
    case 'verlassen': {
      if (!sitzt) break;
      if (stand.phase === 'lobby') stand.plaetze.splice(platz, 1);
      else { bin.auto = true; bin.weg = true; }
      gibChefWeiter(stand);
      break;
    }
    case 'start': {
      if (!sitzt || !bin.chef) nein('Die Partie startet der Gastgeber.');
      if (stand.phase !== 'lobby') nein('Die Partie läuft schon.');
      if (stand.plaetze.length < MIN_PLAETZE) nein('Zum Spielen braucht es mindestens zwei. Lade jemanden ein oder setz einen Bot dazu.');
      const starter = zufallsZahl(stand.plaetze.length);
      stand.spiel = neuesSpiel(stand.plaetze.length, starter, true);
      stand.phase = 'spiel';
      stand.partie = (stand.partie || 0) + 1;
      bilder.push(startBild(stand.spiel));
      break;
    }
    case 'nochmal': {
      if (stand.phase !== 'ende') nein('Die Partie läuft noch.');
      if (!sitzt || !bin.chef) nein('Die nächste Partie startet der Gastgeber.');
      merkeErgebnis(stand);
      stand.spiel = neuesSpiel(stand.plaetze.length, (s.starter + 1) % stand.plaetze.length, true);
      stand.phase = 'spiel';
      stand.partie = (stand.partie || 0) + 1;
      bilder.push(startBild(stand.spiel));
      break;
    }
    case 'lobby': {
      if (!sitzt || !bin.chef) nein('Das kann nur der Gastgeber.');
      if (stand.phase === 'lobby') break;
      merkeErgebnis(stand);
      stand.plaetze = stand.plaetze.filter((p) => !p.weg);
      stand.plaetze.forEach((p) => { delete p.auto; });
      stand.spiel = null;
      stand.phase = 'lobby';
      break;
    }
    case 'karte': {
      if (!laeuft || s.dran !== platz || istAutomatisch(bin)) nein('Du bist gerade nicht dran.');
      const r = zieheKarte(s, bilder, kontext.vorgabe, true);
      if (!r.ok) nein(r.grund);
      nachDemZug(stand);
      break;
    }
    case 'wahl': {
      if (!laeuft || s.dran !== platz || istAutomatisch(bin)) nein('Du bist gerade nicht dran.');
      const r = entscheide(s, a.positionen, a.aktion, bilder, kontext.vorgabe, true);
      if (!r.ok) nein(r.grund);
      nachDemZug(stand);
      break;
    }
    case 'botzug': {
      if (!laeuft || !istAutomatisch(stand.plaetze[s.dran])) nein('Gerade ist kein Bot dran.');
      // Mitten im Zug übernommen (jemand ist weg): Der Bot spielt von dort weiter.
      const stufe = stufeVon(stand.plaetze[s.dran]);
      const r = s.zug.phase === 'karte' ? kontext.bot.zug(s, bilder, kontext.vorgabe, stufe) : spieleWeiter(s, bilder, kontext, stufe);
      if (!r.ok) nein(r.grund);
      nachDemZug(stand);
      break;
    }
    case 'vertreten': {
      if (!laeuft) nein('Gerade läuft keine Partie.');
      if (!sitzt) nein('Das können nur die, die mitspielen.');
      const p = stand.plaetze[a.platz];
      if (!p || p.art !== 'mensch') nein('Diesen Platz gibt es nicht.');
      p.auto = true;
      break;
    }
    case 'zurueck': {
      if (!sitzt) nein('Du sitzt nicht an diesem Tisch.');
      delete bin.auto; delete bin.weg;
      gibChefWeiter(stand);
      break;
    }
    case 'uebernehmen': {
      if (sitzt) nein('Du sitzt schon an diesem Tisch.');
      const p = stand.plaetze[a.platz];
      if (!p || p.art !== 'bot') nein('Diesen Platz kann man nicht übernehmen.');
      const name = saubererName(a.name) || nein('Bitte gib einen Namen ein.');
      p.id = ich; p.art = 'mensch'; p.name = freierName(stand, name, ich);
      delete p.stufe;
      gibChefWeiter(stand);
      break;
    }
    default: nein('Das kenne ich nicht.');
  }
  return { stand, bilder };
}

/** Ein Bot spielt einen angefangenen Zug zu Ende (der Mensch ist mitten im Zug verschwunden). */
function spieleWeiter(s, bilder, kontext, stufe) {
  const platz = s.dran, nr = s.zugNr;
  let r = { ok: true };
  while (r.ok && !s.ende && s.dran === platz && s.zugNr === nr && s.zug.phase === 'wahl') {
    const w = kontext.bot.wahl(s, stufe);
    r = entscheide(s, w.positionen, w.aktion, bilder, kontext.vorgabe);
  }
  return r;
}
