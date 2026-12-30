/*
 * Service Worker von Tutto – die App geht auch ohne Netz auf, das Training läuft dann ganz normal.
 *
 * Liegt in /Tutto/ (Repo Finanzdienste/Tutto), sein Geltungsbereich ist genau dieser Ordner. Gebaut wie
 * sw.js in Finanzdienste/Apps:
 *
 *   Seitenaufrufe   erst Netz, ohne Netz der Vorrat.
 *   Alles andere    aus dem Vorrat, nur was dort fehlt vom Netz.
 *
 * Den Vorrat füllt nur die Installation (nie ein Abruf), damit sich keine zwei Fassungen mischen. Andere Apps
 * im selben Ursprung räumen beim Update fremde Vorräte weg; deshalb heilt sich dieser selbst: Fehlt er nach
 * einem Seitenaufruf mit Netz, füllt der Worker ihn neu. Anfragen an den Server der Online-Tische (ein
 * anderer Ursprung) fasst der Worker nicht an.
 *
 * VERSION bei jeder Änderung an einer Datei aus SHELL hochzählen; dieselbe Fassung steht als FASSUNG in
 * js/app.js (tests/test-app.mjs vergleicht beide und prüft, dass in SHELL nichts fehlt).
 */

const VERSION = 't4';
const CACHE = `tutto-${VERSION}`;

const SHELL = [
  './',
  './index.html',
  './css/tutto.css',
  './js/app.js',
  './js/bot.js',
  './js/coach.js',
  './js/config.js',
  './js/daten.js',
  './js/dom.js',
  './js/logik.js',
  './js/melden.js',
  './js/netz.js',
  './js/sitzung.js',
  './js/spiel.js',
  './js/spieltisch.js',
  './js/tisch.js',
  './js/tutorial.js',
  './schrift/bricolage-grotesque-latin.woff2',
  './schrift/atkinson-hyperlegible-latin-400.woff2',
  './schrift/atkinson-hyperlegible-latin-700.woff2',
  './icon.svg',
  './icon-180.png',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './manifest.webmanifest',
];

/* Am Zwischenspeicher des Browsers vorbei: GitHub Pages gibt zehn Minuten Haltbarkeit. */
const frisch = (eingabe) => fetch(new Request(eingabe, { cache: 'reload' }));

function fuellen() {
  return caches.has(CACHE).then((schonDa) => caches.open(CACHE)
    .then((cache) => Promise.all(SHELL.map((url) => frisch(url).then((res) => {
      if (!res || !res.ok) throw new Error(`${url}: ${res ? res.status : 'keine Antwort'}`);
      return cache.put(url, res);
    }))))
    // Gescheitert: den halb gefüllten Vorrat wegräumen, der alte Worker bleibt.
    .catch((e) => (schonDa ? Promise.reject(e) : caches.delete(CACHE).then(() => { throw e; }))));
}

self.addEventListener('install', (event) => {
  event.waitUntil(fuellen().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      // Nur die eigenen alten Fassungen – im selben Ursprung liegen die Vorräte der anderen Apps.
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('tutto-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith(new URL('./', self.location).pathname)) return;

  const imVorrat = (req) => caches.open(CACHE).then((c) => c.match(req, { ignoreSearch: true }));
  const gut = (res) => res && res.ok && !res.redirected && res.type === 'basic';
  const zuletztGut = () => imVorrat(request).then((hit) => hit || imVorrat('./index.html'));

  if (request.mode === 'navigate') {
    event.respondWith(
      frisch(request)
        .then((res) => {
          if (gut(res)) {
            // Selbst heilen, falls eine andere App den Vorrat geräumt hat.
            event.waitUntil(caches.has(CACHE).then((da) => (da ? null : fuellen())).catch(() => null));
            return res;
          }
          return zuletztGut().then((hit) => hit || res);
        })
        .catch(() => zuletztGut().then((hit) => hit || Response.error())),
    );
    return;
  }

  event.respondWith(imVorrat(request).then((hit) => hit || frisch(request)));
});
