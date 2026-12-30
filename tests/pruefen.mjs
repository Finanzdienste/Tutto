/*
 * Gemeinsames für alle Tests: check() zählt, fertig() gibt die Zeile aus, die tests/lauf.mjs liest,
 * und setzt den Rückgabewert. Heißt nicht test-…, damit lauf.mjs die Datei nicht selbst startet.
 */
import { isDeepStrictEqual } from 'node:util';

let gut = 0;
const rot = [];

export function check(name, ok, info) {
  if (ok) { gut++; return true; }
  rot.push(name);
  const text = info === undefined ? '' : (typeof info === 'string' ? info : JSON.stringify(info));
  console.log(`  ROT  ${name}${text ? ` – ${text.length > 400 ? `${text.slice(0, 400)} …` : text}` : ''}`);
  return false;
}

/** Gleicher Inhalt – die Reihenfolge der Schlüssel zählt nicht (Postgres sortiert sie in jsonb um). */
export const gleich = (name, ist, soll) => check(name, isDeepStrictEqual(ist, soll), { ist, soll });
export const nahe = (name, ist, soll, toleranz) => check(name, Math.abs(ist - soll) <= toleranz, { ist, soll, toleranz });

export function fertig(titel) {
  console.log(`${rot.length ? 'ROT ' : 'grün'}  ${titel}: ${gut} geprüft${rot.length ? `, ${rot.length} rot` : ''}`);
  process.exitCode = rot.length ? 1 : 0;
}

/** Zufall mit festem Startwert (mulberry32) – damit ein roter Test beim nächsten Lauf wieder rot ist. */
export function fester(startwert) {
  let a = startwert >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
