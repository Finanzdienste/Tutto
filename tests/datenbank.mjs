/*
 * Ein echtes Postgres für die Tests: PGlite (WebAssembly, im selben Prozess) mit dem SQL aus
 * supabase/tutto.sql – ohne Supabase und ohne Netz.
 *
 * Damit die Tests etwas beweisen, bekommt es vorher, was Supabase mitbringt: die Rollen anon, authenticated
 * und service_role und die Voreinstellung, dass jede neue Tabelle und Funktion im Schema public gleich alle
 * Rechte für sie hat. Die Datei läuft als Rolle „besitzer“ (ohne Superuser-Rechte, wie bei Supabase die
 * Rolle postgres). ruf() ruft eine Funktion als anon auf, mit Namen – so wie PostgREST mit dem öffentlichen
 * Schlüssel der App.
 *
 * PGlite hat genau eine Verbindung. Alle Aufrufe laufen deshalb streng nacheinander durch eine Kette.
 */
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const DATEI = new URL('../supabase/tutto.sql', import.meta.url);
const TYP = {
  p_code: 'text', p_wer: 'text', p_version: 'integer', p_bild: 'integer', p_stand: 'jsonb', p_bilder: 'jsonb',
  // Nutzung (tutto_melden, tutto_vergessen, tutto_zaehlen)
  p_geraet: 'text', p_fassung: 'text', p_als_app: 'boolean', p_zeiten: 'jsonb', p_tun: 'jsonb', p_zahlen: 'jsonb',
  // Freunde (tutto_freunde, tutto_freund_tun, tutto_freund_link, tutto_freunde_weg)
  p_schluessel: 'text', p_werte: 'jsonb', p_wo: 'text', p_was: 'text', p_an: 'text', p_link: 'text', p_ja: 'boolean',
};
const FUNKTIONEN = ['tutto_neu', 'tutto_lesen', 'tutto_schreiben', 'tutto_melden', 'tutto_vergessen', 'tutto_zaehlen',
  'tutto_freunde', 'tutto_freund_tun', 'tutto_freund_link', 'tutto_freunde_weg'];

export async function neueDatenbank() {
  const db = new PGlite();
  await db.exec(`
    create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
    create role besitzer nologin createrole;
    grant anon, authenticated, service_role to besitzer;
    grant all on schema public to besitzer;
    grant usage on schema public to anon, authenticated, service_role;
    alter default privileges for role besitzer in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges for role besitzer in schema public grant all on functions to anon, authenticated, service_role;
    alter default privileges for role besitzer in schema public grant all on sequences to anon, authenticated, service_role;
  `);
  let kette = Promise.resolve();
  const nacheinander = (f) => { const p = kette.then(f, f); kette = p.catch(() => {}); return p; };
  const einspielen = () => nacheinander(async () => {
    await db.exec('set role besitzer');
    try { await db.exec(readFileSync(DATEI, 'utf8')); } finally { await db.exec('reset role'); }
  });
  await einspielen();

  /** Als Superuser – nur um in den Tests nachzusehen oder eine Grenze schnell zu erreichen. */
  const sql = (text, werte) => nacheinander(() => db.query(text, werte));

  /** Wie PostgREST: {status, body}. Unbekannte Funktion oder falsche Parameter: 404. Fehler der Funktion: 400. */
  const ruf = (name, params, rolle = 'anon') => nacheinander(async () => {
    const namen = Object.keys(params || {});
    if (!/^[a-z_]+$/.test(name) || namen.some((n) => !TYP[n])) return { status: 404, body: { code: 'PGRST202', message: 'Could not find the function in the schema cache' } };
    const werte = namen.map((n) => (TYP[n] === 'jsonb' ? JSON.stringify(params[n]) : params[n]));
    const text = `select ${name}(${namen.map((n, i) => `${n} => $${i + 1}::${TYP[n]}`).join(', ')}) as r`;
    await db.exec(`set role ${rolle}`);
    try {
      const r = await db.query(text, werte);
      return { status: 200, body: r.rows[0].r };
    } catch (e) {
      const fehlt = /does not exist|permission denied/.test(e.message);
      return { status: fehlt ? 404 : 400, body: { code: e.code || '', message: e.message } };
    } finally {
      await db.exec('reset role');
    }
  });

  /**
   * Nimmt das Kleeblatt aus dem Stapel der laufenden Partie. In einem von ein paar Hundert Läufen gewinnt sonst jemand
   * damit, bevor alle einmal dran waren (so am 31.12.2026 in der CI) – die App macht dann alles richtig, der Test nicht.
   */
  const ohneKleeblatt = () => sql("update tutto_tisch set version = version + 1, stand = jsonb_set(stand, '{spiel,stapel,10}', '0') where stand ->> 'phase' = 'spiel'");

  return { db, sql, ruf, einspielen, ohneKleeblatt, FUNKTIONEN, zu: () => db.close() };
}

/**
 * Der Server, wie js/sitzung.js ihn erwartet (neu, lesen, schreiben) – direkt an der Datenbank, ohne HTTP.
 * stoer: {aus: true} bricht jeden Aufruf ab wie ein Handy ohne Netz; {verlust: 0.2} lässt Antworten
 * verloren gehen, nachdem der Server schon gearbeitet hat (das Gemeinste, was ein Netz tun kann).
 */
export function direktServer(datenbank, Netzfehler, Serverfehler, stoer = {}) {
  const ruf = async (name, params) => {
    if (stoer.aus) throw new Netzfehler('kein Netz');
    if (stoer.verzug) await new Promise((r) => setTimeout(r, stoer.verzug()));
    const r = await datenbank.ruf(name, params);
    if (stoer.verlust && stoer.zufall() < stoer.verlust) throw new Netzfehler('Antwort verloren');
    if (r.status !== 200) throw new Serverfehler(r.body.message, r.status);
    return r.body;
  };
  return {
    neu: (code, wer, stand) => ruf('tutto_neu', { p_code: code, p_wer: wer, p_stand: stand }),
    lesen: (code, wer, version, bild) => ruf('tutto_lesen', { p_code: code, p_wer: wer, p_version: version, p_bild: bild }),
    schreiben: (code, wer, version, stand, bilder, bild) => ruf('tutto_schreiben', { p_code: code, p_wer: wer, p_version: version, p_stand: stand, p_bilder: bilder, p_bild: bild }),
  };
}
