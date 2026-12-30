/*
 * Alle Tests der Reihe nach.
 *
 *     node tests/lauf.mjs                 # alles
 *     node tests/lauf.mjs spiel sql       # nur test-spiel und test-sql
 *
 * Nacheinander, nicht nebeneinander: Jeder Browsertest startet einen echten Browser, und mehrere gleichzeitig
 * machen die Wartezeiten unzuverlässig. Jeder Test ist ein eigenes Programm und meldet sein Ergebnis über den
 * Rückgabewert und seine Zeilen (grün / ROT) – ohne Rahmenwerk, so wie die App selbst ohne Bauschritt auskommt.
 */
import { readdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { starte } from './server.mjs';
import { PORT } from './browser.mjs';

const HIER = path.dirname(fileURLToPath(import.meta.url));
const wunsch = process.argv.slice(2);
const alle = readdirSync(HIER).filter((f) => f.startsWith('test-') && f.endsWith('.mjs')).sort();
const liste = wunsch.length ? alle.filter((f) => wunsch.some((w) => f === w || f === `test-${w}.mjs` || f.includes(w))) : alle;
if (!liste.length) {
  console.error(`Kein Test passt zu ${wunsch.join(', ')}.\nBekannt: ${alle.join(', ')}`);
  process.exit(2);
}

// Die Browsertests erwarten die App unter http://127.0.0.1:8097/ (browser.mjs).
const server = await starte(PORT, 0);

const fuehreAus = (datei) => new Promise((fertig) => {
  const t0 = Date.now();
  const kind = spawn(process.execPath, [path.join(HIER, datei)], { cwd: HIER });
  let text = '';
  kind.stdout.on('data', (d) => { text += d; });
  kind.stderr.on('data', (d) => { text += d; });
  // Ein hängender Test soll den Lauf nicht für immer aufhalten.
  const uhr = setTimeout(() => { text += '\nROT   abgebrochen nach fünf Minuten'; kind.kill('SIGKILL'); }, 300000);
  kind.on('close', (code) => { clearTimeout(uhr); fertig({ datei, code, text, sekunden: Math.round((Date.now() - t0) / 1000) }); });
});

let rot = 0;
for (const datei of liste) {
  const r = await fuehreAus(datei);
  const zeilen = r.text.trim().split('\n');
  const schluss = zeilen.filter((z) => /^(grün|ROT) /.test(z)).pop() || `ROT   ${datei}: ohne Ergebnis beendet`;
  if (r.code !== 0) {
    rot++;
    // Was rot ist, vollständig zeigen – aber nicht seitenweise.
    console.log(zeilen.filter((z) => z.trim()).slice(-25).map((z) => (z.length > 500 ? `${z.slice(0, 500)} …` : z)).join('\n'));
    if (!/^ROT/.test(schluss)) console.log(`ROT   ${datei} (Rückgabewert ${r.code})`);
  } else console.log(`${schluss}  (${r.sekunden} s)`);
}
server.close();
console.log(rot ? `\n${rot} von ${liste.length} Tests rot.` : `\nAlle ${liste.length} Tests grün.`);
process.exit(rot ? 1 : 0);
