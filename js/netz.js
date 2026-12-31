/*
 * Der Weg zum Server: ein paar Funktionen (supabase/tutto.sql), aufgerufen mit einfachem fetch – ohne Bibliothek.
 * Hier stehen die drei des Online-Tischs, die der Freundesliste ruft js/freunde.js. Dazu alles rund um den Code
 * eines Tischs, den Freundeslink und die Kennung eines Handys.
 */
import { SERVER } from './config.js';

/** Kein Netz, Zeitüberschreitung, Server gerade nicht da: Das geht vorbei, also später noch einmal. */
export class Netzfehler extends Error {}
/** Der Server hat geantwortet und Nein gesagt. einrichtung: Er kennt die Funktionen (noch) nicht. */
export class Serverfehler extends Error {
  constructor(meldung, status = 0, einrichtung = false) {
    super(meldung);
    this.status = status;
    this.einrichtung = einrichtung;
  }
}

/** Ruft eine Funktion auf dem Server. Wirft Netzfehler (geht vorbei) oder Serverfehler (er hat Nein gesagt). */
export async function rpc(name, params) {
  const abbruch = new AbortController();
  const uhr = setTimeout(() => abbruch.abort(), 10000);
  let res, text;
  try {
    res = await fetch(`${SERVER.url}/rest/v1/rpc/${name}`, {
      method: 'POST',
      signal: abbruch.signal,
      headers: {
        'Content-Type': 'application/json',
        apikey: SERVER.key,
        // Alte anon-Schlüssel sind JWTs und gehören auch in Authorization; die neuen sb_publishable_… nicht.
        ...(/^sb_/.test(SERVER.key) ? {} : { Authorization: `Bearer ${SERVER.key}` }),
      },
      body: JSON.stringify(params),
    });
    text = await res.text();
  } catch (e) {
    throw new Netzfehler(e && e.name === 'AbortError' ? 'Der Server antwortet nicht.' : 'Keine Verbindung.');
  } finally {
    clearTimeout(uhr);
  }
  let j = null;
  try { j = JSON.parse(text); } catch { /* kein JSON */ }
  if (res.ok) return j;
  if (res.status >= 500 || res.status === 429) throw new Netzfehler(`Der Server ist gerade nicht erreichbar (${res.status}).`);
  if (res.status === 404 || /PGRST20[23]|schema cache/i.test(text)) {
    throw new Serverfehler('Der Server kennt diese Fassung der App noch nicht.', res.status, true);
  }
  throw new Serverfehler((j && (j.message || j.msg || j.error)) || `HTTP ${res.status}`, res.status);
}

/** Die drei Aufrufe, wie js/sitzung.js sie braucht. In Tests steht an dieser Stelle die Datenbank direkt. */
export const server = {
  neu: (code, wer, stand) => rpc('tutto_neu', { p_code: code, p_wer: wer, p_stand: stand }),
  lesen: (code, wer, version, bild) => rpc('tutto_lesen', { p_code: code, p_wer: wer, p_version: version, p_bild: bild }),
  schreiben: (code, wer, version, stand, bilder, bild) => rpc('tutto_schreiben', {
    p_code: code, p_wer: wer, p_version: version, p_stand: stand, p_bilder: bilder, p_bild: bild,
  }),
};

// Ohne l, o, i, 0 und 1: Die verwechselt man beim Abtippen.
const ZEICHEN = 'abcdefghjkmnpqrstuvwxyz23456789';
export function zufallsText(n) {
  const roh = new Uint32Array(n);
  globalThis.crypto.getRandomValues(roh);
  return Array.from(roh, (x) => ZEICHEN[x % ZEICHEN.length]).join('');
}

/** Ein neuer Code: abcd-efgh-jkmn. Zwölf Zeichen aus 31 – den errät niemand. */
export const neuerCode = () => `${zufallsText(4)}-${zufallsText(4)}-${zufallsText(4)}`;
/** Die Kennung, die sich ein Handy einmal selbst gibt. Kein Geheimnis: Sie steht am Platz. */
export const neueKennung = () => `p${zufallsText(15)}`;

/** Aus einem Code, einer Einladung oder dem Teil hinter # den Code – oder ''. Bindestriche dürfen fehlen. */
export function codeAus(text) {
  const t = String(text || '').trim().toLowerCase();
  const m = t.match(/(?:tisch=|^|[\s/#])([a-z0-9]{4})-?([a-z0-9]{4})-?([a-z0-9]{4})$/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : '';
}

/** Die Adresse, mit der man an den Tisch kommt. Der Code steht hinter dem #, er erreicht keinen Server. */
export const einladung = (code, basis) => `${String(basis).split('#')[0].split('?')[0]}#tisch=${code}`;

/** Der Link in die eigene Freundesliste, und umgekehrt sein Zeichen aus einem Link oder dem Teil hinter # – oder ''. */
export const freundesLink = (zeichen, basis) => `${String(basis).split('#')[0].split('?')[0]}#freund=${zeichen}`;
export const freundAus = (text) => (String(text || '').trim().match(/freund=([0-9a-f]{20})(?![0-9a-z])/i) || ['', ''])[1].toLowerCase();
