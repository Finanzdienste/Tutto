/*
 * Die App-Hülle, ohne Browser: Passt der Vorrat des Service Workers zu den Dateien, gibt es jedes Element,
 * das der Code anfasst, lädt die App nichts von fremden Servern, und steht nichts im Repo, was nicht hinein
 * gehört?
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { check, gleich, fertig } from './pruefen.mjs';

const wurzel = new URL('../', import.meta.url);
const lies = (datei) => readFileSync(new URL(datei, wurzel), 'utf8');
const html = lies('index.html'), sw = lies('sw.js'), app = lies('js/app.js'), css = lies('css/tutto.css');

// ---- Fassung und Vorrat
const version = sw.match(/const VERSION = '([^']+)'/)[1];
const fassung = app.match(/export const FASSUNG = '([^']+)'/)[1];
gleich('VERSION in sw.js, FASSUNG in js/app.js und die Fassung oben in index.html sind gleich', [fassung, html.match(/var TUTTO = \{ fassung: '([^']+)'/)[1]], [version, version]);
check('die Fassung heißt t und eine Zahl (index.html vergleicht sie)', /^t\d+$/.test(version), version);
check('index.html sieht nach der Fassung, bevor irgendetwas geladen wird, und startet erst dann den Code', html.indexOf('var TUTTO') < html.indexOf('<link') && !/<script type="module" src=/.test(html) && html.includes("s.src = 'js/app.js'"));
const shell = [...sw.match(/const SHELL = \[([\s\S]*?)\];/)[1].matchAll(/'\.\/([^']*)'/g)].map((m) => m[1]);
for (const datei of shell) check(`im Vorrat: ${datei || './'} gibt es`, datei === '' || existsSync(new URL(datei, wurzel)));
const module = readdirSync(new URL('js/', wurzel)).filter((d) => d.endsWith('.js')).map((d) => `js/${d}`);
const schrift = readdirSync(new URL('schrift/', wurzel)).filter((d) => d.endsWith('.woff2')).map((d) => `schrift/${d}`);
const noetig = [...module, ...schrift, 'css/tutto.css', 'index.html', 'manifest.webmanifest', 'icon.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'];
gleich('alles, was die App lädt, steht im Vorrat', noetig.filter((d) => !shell.includes(d)), []);
for (const m of module) {
  for (const imp of lies(m).matchAll(/from '\.\/([^']+)'/g)) check(`${m} importiert ${imp[1]}: gibt es`, module.includes(`js/${imp[1]}`));
}
for (const m of css.matchAll(/url\("\.\.\/([^"]+)"\)/g)) check(`css lädt ${m[1]}: im Vorrat`, shell.includes(m[1]));
for (const m of html.matchAll(/(?:href|src)="([^"#:]+)"/g)) check(`index.html lädt ${m[1]}: im Vorrat`, shell.includes(m[1]));

// ---- Manifest
const manifest = JSON.parse(lies('manifest.webmanifest'));
check('Manifest: eigene Kennung, startet im eigenen Ordner', manifest.id === '/Tutto/' && manifest.start_url === '.' && manifest.scope === '.' && manifest.display === 'standalone');
for (const icon of manifest.icons) check(`Manifest: ${icon.src} gibt es`, existsSync(new URL(icon.src, wurzel)));
check('Manifest: ein randloses Symbol für Android', manifest.icons.some((i) => i.purpose === 'maskable' && i.sizes === '512x512'));
const png = (datei) => { const b = readFileSync(new URL(datei, wurzel)); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
gleich('Symbole haben die Größe, die das Manifest nennt', [png('icon-192.png'), png('icon-512.png'), png('icon-maskable-512.png'), png('icon-180.png')], [[192, 192], [512, 512], [512, 512], [180, 180]]);
// Was Chrome braucht, um das Installieren von sich aus anzubieten (web.dev/articles/install-criteria).
check('Manifest: installierbar – Name, Symbole mit 192 und 512, kein Verweis auf eine andere App', !!manifest.name && !!manifest.short_name
  && ['192x192', '512x512'].every((g) => manifest.icons.some((i) => i.sizes === g && i.type === 'image/png')) && !manifest.prefer_related_applications);
// Der Installieren-Dialog von Chrome auf Android zeigt Beschreibung und Bilder (web.dev/articles/web-apps/richer-install-ui):
// Bilder 320 bis 3840 Pixel, die lange Seite höchstens 2,3-mal die kurze, alle fürs Handy im selben Format.
check('Manifest: eine Beschreibung, die der Dialog nicht abschneidet', typeof manifest.description === 'string' && manifest.description.length > 40 && manifest.description.length <= 300, manifest.description?.length);
const bilder = manifest.screenshots || [];
check('Manifest: Bilder für den Installieren-Dialog, höchstens acht', bilder.length >= 1 && bilder.length <= 8, bilder.length);
for (const b of bilder) {
  const [w, h] = existsSync(new URL(b.src, wurzel)) ? png(b.src) : [0, 0];
  check(`Manifest: ${b.src} gibt es, ist so groß wie angegeben und fürs Handy`, b.sizes === `${w}x${h}` && b.type === 'image/png' && b.form_factor === 'narrow' && !!b.label
    && Math.min(w, h) >= 320 && Math.max(w, h) <= 3840 && Math.max(w, h) / Math.min(w, h) <= 2.3, [b.sizes, w, h]);
}
check('Manifest: alle Bilder im selben Format', new Set(bilder.map((b) => b.sizes)).size === 1);
check('die Bilder für den Dialog liegen nicht im Vorrat (die holt nur der Browser beim Installieren)', !shell.some((d) => d.startsWith('bilder/')));
// Kurzbefehl am App-Symbol: führt in den eigenen Ordner, und die App versteht ihn.
const kurz = manifest.shortcuts || [];
check('Manifest: Der Kurzbefehl „Gegen Bots“ zeigt auf …/#training, die App kennt ihn', kurz.length === 1 && kurz[0].url === './#training' && existsSync(new URL(kurz[0].icons[0].src, wurzel)) && app.includes("location.hash === '#training'"));
// Auf dem iPhone kommt das Symbol aus index.html, nicht aus dem Manifest.
check('iPhone: Symbol und Vollbild stehen in index.html', /<link rel="apple-touch-icon" href="icon-180\.png">/.test(html) && /<meta name="apple-mobile-web-app-capable" content="yes">/.test(html) && /<link rel="manifest" href="manifest\.webmanifest">/.test(html));

// ---- Jedes Element, das der Code holt, steht in index.html
const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
check('keine Kennung doppelt', ids.size === [...html.matchAll(/\sid="([^"]+)"/g)].length);
const fehlt = [];
for (const m of module) {
  const text = lies(m);
  for (const x of text.matchAll(/\$\('([^']+)'\)/g)) if (!ids.has(x[1])) fehlt.push(`${m}: ${x[1]}`);
  for (const x of text.matchAll(/oeffne\('([^']+)'\)|beiBlatt\('([^']+)'/g)) if (!ids.has(x[1] || x[2])) fehlt.push(`${m}: ${x[1] || x[2]}`);
}
for (const x of html.matchAll(/data-blatt="([^"]+)"|aria-labelledby="([^"]+)"|aria-controls="([^"]+)"|<label[^>]*for="([^"]+)"|<use (?:id="[^"]*" )?href="#([^"]+)"/g)) {
  const id = x[1] || x[2] || x[3] || x[4] || x[5];
  if (!ids.has(id)) fehlt.push(`index.html: ${id}`);
}
gleich('alle Elemente gibt es', fehlt, []);
const zeichen = new Set([...html.matchAll(/<symbol id="([^"]+)"/g)].map((m) => m[1]));
const gebraucht = module.flatMap((m) => [...lies(m).matchAll(/href="#([a-z0-9-]+)"|'#(z-[a-z]+)'/g)].map((x) => x[1] || x[2]));
gleich('alle Zeichen gibt es', gebraucht.filter((z) => !zeichen.has(z) && !/^d\$/.test(z)), []);

// ---- Nichts von fremden Servern, keine Geheimnisse
const fremd = [];
for (const datei of [...module, 'index.html', 'css/tutto.css', 'sw.js']) {
  for (const m of lies(datei).matchAll(/https?:\/\/[^\s'"`)<]+/g)) {
    const url = m[0];
    const erlaubt = url.startsWith('https://vjyohppohmvhhxgwouti.supabase.co') && datei === 'js/config.js'
      || url.startsWith('https://abacusspiele.de/') && datei === 'index.html'
      || url.startsWith('https://finanzdienste.github.io/Tutto/') && datei === 'index.html'
      // Nur ein Link zum Antippen („Freunde einladen“), geladen wird von dort nichts.
      || url.startsWith('https://wa.me/') && (datei === 'index.html' || datei === 'js/app.js')
      || url.startsWith('http://www.w3.org/2000/svg');
    if (!erlaubt) fremd.push(`${datei}: ${url}`);
  }
}
gleich('keine fremden Adressen im Code', fremd, []);
const alles = [...module, 'index.html', 'sw.js', 'supabase/tutto.sql', 'README.md', 'CLAUDE.md'].filter((d) => existsSync(new URL(d, wurzel))).map(lies).join('\n');
// Geheime Schlüssel von Supabase beginnen mit sb_secret_ oder sind lange JWTs (eyJ…).
check('kein geheimer Schlüssel im Repo', !/sb_secret_[A-Za-z0-9_-]{8,}|eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/.test(alles));
check('der öffentliche Schlüssel steht nur in js/config.js', module.filter((m) => /sb_publishable_[A-Za-z0-9_-]{10,}/.test(lies(m))).join() === 'js/config.js');
// Was vom Tisch kommt (Namen, Würfe), darf nie als HTML in die Seite: Namen nur als Text, Würfel nur über wuerfelSVG.
const html_zuweisungen = module.flatMap((m) => [...lies(m).matchAll(/innerHTML\s*=[^;]*;/g)].map((x) => x[0]));
check('Namen kommen nie als HTML in die Seite', html_zuweisungen.length > 5 && !html_zuweisungen.some((z) => /\$\{[^}]*(name|N\(|P\()|\+\s*[a-z.]*name/i.test(z)), html_zuweisungen.filter((z) => /name/i.test(z)));
check('Würfel werden auf 1 bis 6 begrenzt', /href="#d\$\{augen\(a\)\}"/.test(lies('js/dom.js')));

fertig('App-Hülle');
