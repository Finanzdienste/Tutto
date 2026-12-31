/*
 * Service Worker von Tutto – die App geht auch ohne Netz auf, Spiele gegen Bots laufen dann ganz normal.
 *
 * Liegt in /Tutto/ (Repo Finanzdienste/Tutto), sein Geltungsbereich ist genau dieser Ordner. Gebaut wie
 * sw.js in Finanzdienste/Apps:
 *
 *   Die App (die Seite und alles, was sie lädt)   aus dem Vorrat, nur was dort fehlt vom Netz.
 *   Etwas anderes im Ordner aufgerufen            erst Netz, ohne Netz die App.
 *
 * So geht die App sofort auf, auch bei schlechtem Netz, und Seite und Code passen immer zusammen. Bis t5 kam die
 * Seite „erst vom Netz“: Beim ersten Öffnen nach einem Update lief dann die neue Seite mit dem alten Code (was
 * davon noch unterwegs ist, fängt index.html oben ab). Eine neue Fassung holt der Browser von selbst, nachdem die
 * App aufgegangen ist: Der neue Worker füllt seinen Vorrat, übernimmt, und die App lädt sich einmal neu.
 *
 * Den Vorrat füllt nur die Installation (nie ein Abruf), damit sich keine zwei Fassungen mischen – und nur, wenn
 * Seite und Code dieselbe Fassung tragen wie dieser Worker. Andere Apps im selben Ursprung räumen beim Update
 * fremde Vorräte weg; deshalb heilt sich dieser selbst: Fehlt er bei einem Seitenaufruf, füllt der Worker ihn neu.
 * Anfragen an den Server der Online-Tische (ein anderer Ursprung) fasst der Worker nicht an.
 *
 * VERSION bei jeder Änderung an einer Datei aus SHELL hochzählen; dieselbe Fassung steht als FASSUNG in js/app.js
 * und oben in index.html (tests/test-app.mjs vergleicht alle drei und prüft, dass in SHELL nichts fehlt; die
 * Updates selbst spielt tests/test-update.mjs durch).
 */

const VERSION = 't11';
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
  './js/freunde.js',
  './js/logik.js',
  './js/melden.js',
  './js/netz.js',
  './js/profil.js',
  './js/sitzung.js',
  './js/spiel.js',
  './js/spieltisch.js',
  './js/stapeldaten.js',
  './js/statistik.js',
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

/**
 * Erst alles holen und ansehen, dann erst in den Vorrat legen – so gibt es nie einen halben, und keinen aus zwei
 * Auslieferungen gemischten: Seite und Code müssen die Fassung dieses Workers tragen. Passt etwas nicht, bleibt
 * der alte Worker mit seinem Vorrat; der Browser versucht es beim nächsten Öffnen wieder.
 *
 * Jede Datei wird gleich ganz gelesen (t7): Eine ungelesene Antwort hält ihre Verbindung fest, und über HTTP/1.1
 * hat der Browser nur sechs je Server – dann wartete das Einrichten auf sich selbst.
 */
async function fuellen() {
  const dateien = await Promise.all(SHELL.map(async (url) => {
    const res = await frisch(url);
    if (!res || !res.ok) throw new Error(`${url}: ${res ? res.status : 'keine Antwort'}`);
    return { url, art: res.headers.get('content-type') || '', inhalt: await res.arrayBuffer() };
  }));
  const texte = ['./', './index.html', './js/app.js'].map((url) => new TextDecoder().decode(dateien[SHELL.indexOf(url)].inhalt));
  if (!texte.every((t) => t.includes(`'${VERSION}'`))) throw new Error('zwei Fassungen gemischt');
  const schonDa = await caches.has(CACHE);
  const cache = await caches.open(CACHE);
  try {
    await Promise.all(dateien.map((d) => cache.put(d.url, new Response(d.inhalt, { headers: { 'content-type': d.art } }))));
  } catch (e) {
    if (!schonDa) await caches.delete(CACHE);
    throw e;
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(fuellen().then(() => {
    // Hat der alte Worker in dem Moment noch zu tun, überhört Chrome die Bitte manchmal und lässt den neuen fünf Minuten
    // warten (an „Frag mal“ gemessen, 31.12.2026: bei 6 von 30 Updates). Darum gleich noch einmal; wer schon
    // übernommen hat, merkt nichts davon.
    setTimeout(() => self.skipWaiting(), 2000);
    return self.skipWaiting();
  }));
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

  // Nur nachsehen, nie anlegen: Ein leerer Vorrat sähe aus wie ein voller, und niemand füllte ihn mehr.
  const imVorrat = (req) => caches.has(CACHE).then((da) => (da ? caches.open(CACHE).then((c) => c.match(req, { ignoreSearch: true })) : undefined));
  const gut = (res) => res && res.ok && !res.redirected && res.type === 'basic';
  const dieSeite = () => imVorrat('./index.html');

  if (request.mode === 'navigate') {
    const ordner = new URL('./', self.location).pathname;
    const istApp = url.pathname === ordner || url.pathname === `${ordner}index.html`;
    const vomNetz = () => frisch(request)
      .then((res) => {
        if (gut(res)) {
          // Fehlt die App im Vorrat, ist er weg (eine andere App hat ihn geräumt, oder der Browser brauchte Platz)
          // oder leer wieder da (eine Anfrage war gerade unterwegs): neu füllen.
          if (istApp) event.waitUntil(fuellen().catch(() => null));
          return res;
        }
        return dieSeite().then((hit) => hit || res);
      })
      .catch(() => dieSeite().then((hit) => hit || Response.error()));
    event.respondWith(istApp ? dieSeite().then((hit) => hit || vomNetz()) : vomNetz());
    return;
  }

  event.respondWith(imVorrat(request).then((hit) => hit || frisch(request)));
});
