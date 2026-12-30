# Tutto

Das Würfel- und Kartenspiel Tutto als App fürs Handy: zusammen spielen, jeder am eigenen Gerät, und ein
Training gegen den Bot mit einem Coach, der jede Entscheidung nachrechnet.

**Live:** https://finanzdienste.github.io/Tutto/ (GitHub Pages von `main`)

Inoffizielle Umsetzung für die Familie. Tutto ist ein Spiel von Abacusspiele
([Spielregel des Verlags, PDF](https://abacusspiele.de/wp-content/uploads/2024/08/Tutto2024_Regel_DE_080524_klein.pdf));
mit dem Verlag hat diese App nichts zu tun. Gestaltung, Würfel und Kartenbilder sind eigene Zeichnungen, die
Regeln stehen in eigenen Worten in der App.

Diese Datei ist das Gedächtnis des Projekts: was Tobi wollte, was gilt, warum, und wo es geprüft wird.

## Was Tobi wollte

Vorgeschichte (alles am 29./30.12.2026 in einem Chat): erst ein Spickzettel mit der besten Strategie, dann ein
Wurf-Helfer mit Solver, dann ein Trainingsspiel als Claude-Artifact („eine eigene tutto app in der ich das
gesamte Spiel spielen kann inkl einer fable ki die immer wenn ich eine Entscheidung getroffen hab entscheidet
ob diese optimal war oder nicht und falls nicht, sagt warum nicht“).

Diese App, 30.12.2026: „Okay jetzt mach ne richtige app draus die ich an meine family schicken kann sodass wir
zusammen spielen können“. Auf Nachfrage:

| Frage | Tobis Antwort | Was daraus wurde |
|---|---|---|
| Wie wollt ihr zusammen spielen? | „Jeder am eigenen Handy“ und „Bots als Mitspieler“ (nicht: ein Handy geht reihum) | Online-Tisch mit zwei bis sechs Plätzen; freie Plätze besetzt der Gastgeber mit Bots |
| Aufsetzen wie Freizeit und Boxenstopp? | „Ja, genau so“ | eigenes öffentliches Repo, installierbare PWA auf GitHub Pages, Online-Tische über sein Supabase-Projekt |
| Wie soll die App heißen? | „Tutto“ | Repo und Adresse heißen so; die App sagt auf der Startseite und bei den Regeln, dass sie inoffiziell ist |

Aus seinen anderen Apps übernommen: „Generell sollen all meine Apps auch so weit wie möglich offline
funktionieren“ – das Training läuft ganz ohne Netz, die App-Hülle liegt im Vorrat des Service Workers.

## So spielt die Familie

1. Tobi öffnet die App, trägt seinen Namen ein und tippt **Tisch aufmachen**.
2. **Einladen** öffnet das Teilen-Menü des Handys: Der Link geht zum Beispiel in die Familiengruppe.
3. Wer den Link antippt, landet in der App, gibt einmal seinen Namen ein und sitzt am Tisch. Der Name wird auf
   dem Handy gemerkt.
4. Der Gastgeber setzt, wenn er will, Bots dazu und tippt **Spiel starten**.
5. Wer dran ist, tippt **Karte ziehen**, dann die Würfel, die zur Seite sollen, und entscheidet. Alle anderen
   sehen denselben Ablauf auf ihrem Handy.

Als App aufs Handy: in Chrome „Zum Startbildschirm hinzufügen“ oder auf der Startseite „Als App installieren“
(erscheint, wenn der Browser es anbietet).

Was unterwegs passieren kann:

- **Jemand ist weg** (App zu, kein Netz): Nach 20 Sekunden zeigen die anderen ihn als „nicht da“. Ist er dran,
  kann jeder am Tisch **Bot würfeln lassen** tippen. Kommt er zurück, steht bei ihm „Für dich würfelt gerade ein
  Bot“ mit **Wieder selbst spielen**. Der Gastgeber kann im Menü für jeden Platz einen Bot einspringen lassen
  (auch wenn das Handy an ist und nur niemand hinsieht), jeder für sich selbst mit „Bot für mich“.
- **Jemand kommt später:** Der Link führt mitten in die Partie. Man schaut zu und kann für einen Bot einsteigen
  (dessen Punkte man übernimmt). Sonst in der nächsten Partie über die Lobby.
- **Der Gastgeber geht:** Der nächste Mensch am Tisch wird Gastgeber.
- **App neu geladen oder aktualisiert:** Sie kommt dort wieder an, wo man war.
- Der Bildschirm bleibt an, solange ein Tisch offen ist; wer dran ist, bekommt ein kurzes Vibrieren (abstellbar).

## Regeln

So spielt die App. Wo die gedruckte Regel Spielraum lässt, steht die Entscheidung dabei.

- Sechs Würfel. Einzeln zählen nur die 1 (100) und die 5 (50). Drei gleiche **aus einem Wurf** sind ein
  Drilling: drei 1er 1.000, sonst Augenzahl mal 100.
- Zug: Karte, würfeln, mindestens einen gültigen Würfel zur Seite, dann aufhören (Punkte aufschreiben) oder mit
  dem Rest weiterwürfeln. Wurf ohne gültigen Würfel = Niete, die Punkte des Zugs sind weg. Alle sechs zur
  Seite = Tutto: Die Karte zählt, danach aufhören oder neue Karte und weiter mit sechs Würfeln.
- 56 Karten: je 5 × Bonus 200, 300, 400, 500, 600 (bei Tutto dazu), 5 × ×2 (Tutto verdoppelt die Punkte des
  Zugs), 10 × Stop, 5 × Feuerwerk (würfeln bis zur Niete, alles Gültige muss zur Seite, die Punkte bleiben),
  5 × Plus/Minus, 5 × Straße (jeder Wurf muss eine fehlende Zahl bringen; alle sechs = 2.000 und Tutto),
  1 × Kleeblatt (zwei Tuttos hintereinander gewinnen sofort).
- **Plus/Minus:** Aufhören verboten, die Würfel zählen nicht. Das Tutto bringt genau 1.000 Punkte, und **alle
  Führenden außer dem Würfelnden** verlieren **sofort** 1.000 – auch wenn der Zug danach noch scheitert. Niemand
  fällt unter 0. Liegt der Würfelnde allein vorn, verliert niemand etwas. (Die Regel nennt den Zeitpunkt des
  Abzugs nicht ausdrücklich; „sofort und endgültig“ ist die Lesart, mit der auch der Solver rechnet.)
- **Ende:** Schreibt jemand 6.000 oder mehr auf, wird die Runde zu Ende gespielt. Dann gewinnt der höchste
  Stand, bei Gleichstand gewinnen mehrere. Das gilt auch, wenn der Auslöser durch ein späteres Plus/Minus
  wieder unter 6.000 fällt.
- **Stapel:** Am Online-Tisch wird ein echter Stapel leer gespielt und erst dann neu gemischt. Im Stand des
  Tischs steht nur, wie viele Karten jeder Art noch drin sind, nicht ihre Reihenfolge – niemand kann die
  nächste Karte nachlesen. Im Training wird vor jeder Karte neu gemischt, weil nur so die Bewertung des Coachs
  genau stimmt (sonst müsste man Karten zählen).
- Wer anfängt: am Online-Tisch ausgelost, danach reihum der Nächste; im Training abwechselnd.

Geprüft in `tests/test-spiel.mjs` (jede Karte, Plus/Minus und Ende mit mehreren Plätzen, Stapel).

## Aufbau

Vanilla-ES-Module ohne Bauschritt, keine Abhängigkeiten zur Laufzeit.

| Datei | Was sie tut |
|---|---|
| `index.html`, `css/tutto.css` | alle Ansichten (Startseite, Lobby, Spieltisch, Blätter), Gestaltung „Spieltisch“ |
| `js/app.js` | Startseite, Lobby, Wechsel der Ansichten, Speicher des Handys, Service Worker |
| `js/spieltisch.js` | zeigt eine Partie: spielt die „Bilder“ ab, nimmt die eigenen Züge an, im Training der Coach |
| `js/sitzung.js` | ein Handy an einem Tisch: `TrainingSitzung` (lokal) und `OnlineSitzung` (Abgleich mit dem Server) |
| `js/tisch.js` | der Tisch als JSON und jede Änderung daran (`tu`): Plätze, Bots, Start, Züge, Vertretung |
| `js/spiel.js` | die Regeln für zwei bis sechs Plätze; jede Aktion liefert „Bilder“ |
| `js/bot.js` | der Bot (für zwei Plätze exakt der Solver, sonst gegen den Stärksten gerechnet) |
| `js/coach.js` | bewertet und begründet Entscheidungen |
| `js/logik.js`, `js/daten.js` | Würfel, Wahrscheinlichkeiten, Zug-Rechnung; die Tabelle des Solvers |
| `js/netz.js`, `js/config.js` | die drei Aufrufe zum Server, Codes und Einladungen; Adresse und öffentlicher Schlüssel |
| `sw.js`, `manifest.webmanifest` | Vorrat für den Betrieb ohne Netz, Installation |
| `supabase/tutto.sql` | Tabellen und Funktionen der Online-Tische |
| `werkzeug/` | Solver (`solver.c`), Tabelle bauen (`daten_bauen.py`), Vergleichspartien (`partien.mjs`), Symbole (`icons.mjs`) |
| `tests/` | siehe „Tests“ |

**Bilder.** Jede Aktion im Spiel hängt kleine Momentaufnahmen an eine Liste: Zug beginnt, Karte aufgedeckt,
Wurf, zur Seite gelegt, Tutto, Zug vorbei, Ende. Alle Handys spielen dieselben Bilder nacheinander ab (mit
Pausen, damit man folgen kann) und zeigen danach den Tisch „in Ruhe“. Deshalb sieht jeder denselben Ablauf,
egal wie oft sein Handy gerade nachgesehen hat. Wer zu viel verpasst hat (mehr als 30 Bilder oder eine Lücke),
springt direkt zum Stand.

Auf dem Handy liegt (localStorage): `tutto.ich` (Kennung und Name), `tutto.tisch` (Code des letzten Tischs),
`tutto.ort` (wohin die App nach dem Neuladen zurückgeht), `tutto.einst`, `tutto.training`, `tutto.coach`.

## Online-Tisch

Wie bei Freizeit: keine Konten. Ein Tisch hat einen Code (`abcd-efgh-jkmn`, zwölf Zeichen aus 31), der in der
Einladung hinter dem `#` steht – er erreicht keinen Webserver und wird beim Öffnen aus der Adresse genommen.
In der Datenbank liegt nur der Hash des Codes.

**Der Server kennt die Spielregeln nicht.** Er verwahrt je Tisch den Stand als JSON, eine Version und die
letzten 80 Bilder, und er sorgt für zwei Dinge: Es schreibt immer nur einer (eine Änderung gilt nur, wenn sie
auf der geltenden Version aufbaut), und niemand kommt an die Tabellen (erreichbar sind nur `tutto_neu`,
`tutto_lesen`, `tutto_schreiben`, und jede will den Code).

**Gewürfelt wird auf dem Handy dessen, der dran ist**, für Bots auf dem des Gastgebers. Wer am Tisch sitzt und
schummeln will, kann das – wie am Küchentisch. Fremde können es nicht, sie kennen den Code nicht. Das ist eine
bewusste Entscheidung: Die Regeln ein zweites Mal in SQL zu bauen wäre viel Code am fremden Ende gewesen, für
ein Spiel in der Familie.

So läuft der Abgleich (`js/sitzung.js`, geprüft in `tests/test-sitzung.mjs` gegen das echte SQL):

- Jedes Handy sieht nach: jede Sekunde, wenn andere dran sind, alle drei Sekunden, wenn man selbst überlegt,
  gar nicht, wenn die App im Hintergrund ist. Tut sich zwei Minuten nichts, nur noch alle drei Sekunden, nach
  zehn Minuten alle zehn. Es bekommt nur, was neu ist.
- Eine eigene Aktion rechnet das Handy auf seinem Stand aus und schickt Stand und Bilder. War ein anderer
  schneller, kommt dessen Stand zurück, und die Aktion wird darauf neu gerechnet – oder sie passt nicht mehr.
- Geht eine Antwort verloren, wird genau dasselbe noch einmal geschickt. Kam es beim ersten Mal doch an,
  erkennt das Handy sein Zeichen im Stand wieder (`wids`, die letzten acht) und würfelt nicht noch einmal.
- Bots würfeln erst, wenn das Handy alles Gezeigte abgespielt hat – sonst liefen sie allen davon. Ist der
  Gastgeber nicht da, übernimmt nach fünf Sekunden der Nächste am Tisch.
- `f` im Stand ist das Format. Schreibt eine neuere App einen Tisch, den eine ältere nicht versteht, fasst die
  ältere ihn nicht an und bittet ums Neuladen.

Grenzen, damit niemand die Datenbank füllt (sie gehört auch den anderen Apps): Stand höchstens 12.000 Zeichen,
höchstens 80 Bilder je Aufruf, 300 Tische, 60 neue Tische je Stunde, 40 Kennungen je Tisch. Tische, an denen
sich 30 Tage nichts getan hat, räumt der Server weg. Namen sind höchstens 14 Zeichen lang und kommen nur als
Text in die Seite, nie als HTML; Würfel und Karten aus dem Stand werden auf bekannte Werte begrenzt.

Supabase-Projekt `vjyohppohmvhhxgwouti` (dasselbe wie Freizeit, Boxenstopp, Meine Apps). Alles von Tutto heißt
`tutto_…`. URL und öffentlicher Schlüssel stehen in `js/config.js` und dürfen öffentlich sein.

## Der Solver

`werkzeug/solver.c` rechnet für zwei Spieler die Gewinnchance jedes Spielstands (0 bis 5.950 in 50er-Schritten,
für beide Positionen in der Runde) per Wertiteration, mit den Regeln von oben und „Karte wird jedes Mal neu
gemischt“. Daraus entsteht `js/daten.js`:

```
gcc -O2 -fopenmp -o /tmp/solver werkzeug/solver.c -lm
(cd /tmp && ./solver)                                   # schreibt W2.bin und Hf2.txt, einige Minuten
python3 werkzeug/daten_bauen.py /tmp/W2.bin /tmp/Hf2.txt
```

`js/logik.js` rechnet im Browser für den aktuellen Stand den ganzen Zug rückwärts (welche Würfel, aufhören
oder weiter) und nimmt als Wert danach die Tabelle. Zahlen zum Merken und zum Gegenprüfen:

| | |
|---|---|
| Ein Zug bringt im Schnitt | 365,65 Punkte |
| Niete mit 6, 5, 4, 3, 2, 1 Würfeln | 3,09 % · 7,72 % · 15,74 % · 27,78 % · 44,44 % · 66,67 % |
| Tutto erzwingen (Plus/Minus, Kleeblatt) mit 6 … 1 Würfeln | 27,10 % · 26,07 % · 25,08 % · 24,49 % · 25,93 % · 33,33 % |
| Straße schaffen bei 6 … 1 fehlenden Zahlen | 19,69 % · 18,43 % · 17,16 % · 15,47 % · 13,89 % · 16,67 % |
| Feuerwerk bringt im Schnitt | 622,6 Punkte |
| Nach einem Tutto aufhören ab | 950 Punkten im Zug (nach Punkteschnitt) |
| Gewinnchance bei 0 : 0 | wer anfängt 47,94 %, der Zweite 56,14 % (nachdem der Erste leer ausging) |

Wie das geprüft ist:

- Die Auswahl-Logik gegen 365.508 Vergleichsfälle aus einer unabhängigen Python-Rechnung, ohne Abweichung
  (26 Beinahe-Gleichstände); eine Stichprobe davon liegt in `tests/vergleich.txt` und läuft bei jedem Test mit.
- Browser-Rechnung gegen die Tabelle an 514 Ständen: größte Abweichung 0,0000064 (die Auflösung der Tabelle).
- Ganze Partien Bot gegen Bot mit dem Spiel dieser App: `node werkzeug/partien.mjs 3000` ergab am 30.12.2026
  47,97 % ± 0,91 für den Ersten (Tabelle 47,94 %), 14,9 Runden im Schnitt.

**Mit mehr als zwei Plätzen** gibt es keine fertige Tabelle. Der Bot rechnet dann, als spielte er nur gegen
den Stärksten der anderen; schreibt er 6.000 auf oder ist es sein letzter Zug, zählt, wie wahrscheinlich
keiner der Plätze nach ihm seinen Stand noch überholt. Für zwei Plätze kommt dabei exakt die Rechnung des
Solvers heraus (`tests/test-bot.mjs` vergleicht Zahl für Zahl). Am Online-Tisch spielt er außerdem mit echtem
Stapel, zählt aber keine Karten. Er ist dort also sehr gut, nicht beweisbar optimal.

## Training und Coach

Du gegen den Bot, alles auf dem Handy. Vor dem Ausführen wird jede Entscheidung bewertet: alle Möglichkeiten
mit ihrer Gewinnchance, die beste, der Verlust in Prozentpunkten. Urteile: „Optimal“, „Gleich gut“ (bis
0,005 Punkte), „Fast optimal“ (unter 0,25), „Nicht optimal“. Dazu eine Begründung aus der Rechnung (Niete-Risiko,
Punkteschnitt, letzter Zug …), der Verlauf aller Entscheidungen und eine Bilanz.

Den Coach gibt es nur im Training: Nur dort (zwei Spieler, jedes Mal neu gemischt) ist die Bewertung exakt.

**Nicht in dieser App:** die Erklärungen von Fable aus dem Artifact „Tutto-Trainer“. Die laufen dort über das
Claude-Konto dessen, der zuschaut; eine öffentliche App bräuchte dafür einen API-Schlüssel im Code, und der
gehört nicht in ein öffentliches Repo. Die festen Begründungen des Solvers sind dieselben wie dort.

## Ohne Netz

- App-Hülle im Vorrat von `sw.js` (alle Module, Schriften, Symbole). Seitenaufrufe erst Netz, sonst Vorrat;
  alles andere aus dem Vorrat. Das Training läuft ohne Netz ganz normal.
- Der Online-Tisch braucht Netz. Ohne sagt die Startseite das in einem Satz; am Tisch steht oben „Keine
  Verbindung. Ich versuche es weiter.“, und die angefangene Aktion geht von selbst hinaus, sobald Netz da ist.
- Schriften liegen in `schrift/` (Bricolage Grotesque und Atkinson Hyperlegible, beide SIL Open Font License,
  Lizenztexte daneben). Die App fragt außer dem eigenen Server und dem der Tische niemanden.

Geprüft in `tests/test-offline.mjs` (Server wirklich abgeschaltet).

## Tests

`node tests/lauf.mjs` (alles, etwa zwei Minuten) und `npm run lint`. Jeder Test ist ein eigenes Programm.

| Test | Was er prüft |
|---|---|
| `test-logik` | Auswahlen, Wahrscheinlichkeiten, Zug-Rechnung, Tabelle, Stichprobe der Vergleichsfälle |
| `test-spiel` | jede Karte, Plus/Minus und Ende mit mehreren Plätzen, Stapel, Bilder, 200 Zufallspartien |
| `test-bot` | zu zweit gleich dem Solver; Partien mit zwei bis sechs Bots; klare Lagen mit mehreren Plätzen |
| `test-sql` | `supabase/tutto.sql` in einem echten Postgres (PGlite): Versionen, Bilder, Grenzen, Rechte |
| `test-sitzung` | mehrere Handys ohne Browser gegen das echte SQL: ganze Partien, verlorene Antworten, Gastgeber fällt aus, jemand geht, jemand steigt ein, Tisch weg, neuere Fassung |
| `test-app` | Vorrat des Service Workers vollständig, alle Elemente da, nichts von fremden Servern, keine Schlüssel |
| `test-training` | Training im Browser mit vorgegebenen Karten und Würfen; der Coach sagt, was der Solver sagt |
| `test-online` | vier Handys im Browser: Einladung, Lobby, Partie, jemand ist weg, Einsteigen, Ergebnis, nochmal, Verlassen |
| `test-offline` | App, Training und Coach ohne Server |

Die Browsertests laufen am Handyformat 360 × 740 und prüfen, dass nichts über den Rand ragt.

## Veröffentlichen

1. Tests und Linter grün.
2. Hat sich eine Datei aus `SHELL` geändert: `VERSION` in `sw.js` und `FASSUNG` in `js/app.js` hochzählen.
3. Push auf `main`; GitHub Pages liefert aus. Live prüfen: `sw.js` laden und `VERSION` vergleichen.
4. Hat sich `supabase/tutto.sql` geändert: über den Supabase-Connector als Migration einspielen (nach grünem
   `test-sql` und `test-sitzung`), danach die Sicherheitshinweise des Projekts ansehen.

Stand 30.12.2026 (Fassung t1):

- SQL als Migration `tutto_online_tische` eingespielt. Die Prüfsummen der sieben Funktionen auf dem Server sind
  gleich denen der Datei (`md5(prosrc)` gegen einen PGlite-Lauf der Datei verglichen); ausführen darf nur `anon`
  die drei Funktionen, an die Tabellen kommt keine Rolle.
- Die Sicherheitshinweise von Supabase nennen Tutto an zwei Stellen, beide gewollt und wie bei den anderen Apps:
  „RLS Enabled No Policy“ für die zwei Tabellen (niemand soll direkt an die Zeilen) und „Public Can Execute
  SECURITY DEFINER Function“ für die drei Funktionen (das ist der einzige Weg der App zum Server).
- Proberunde über das echte Supabase, die App vom lokalen Testserver: zwei Handys und ein Bot, 17 Runden,
  Ergebnis bei beiden gleich, „Nochmal“ und „Tisch verlassen“ – 303 Aufrufe, alle beantwortet, kein Fehler.
- GitHub Pages hat Tobi am 30.12.2026 eingeschaltet (Settings → Pages → Branch `main`; an diese Einstellung darf
  eine Cloud-Sitzung nicht heran). `.nojekyll` liegt im Repo, Pages liefert die Dateien also unverändert aus.
- Danach an der Live-Adresse geprüft (zwei Handys im Browser, 360 × 740): Service Worker mit 24 Dateien im
  Vorrat, Einladung über den Link (der Code verschwindet aus der Adresse), zwei Handys und ein Bot über fünf
  Runden mit gleichem Stand, Neuladen mitten in der Partie, Training mit Coach – 92 Aufrufe an den Server,
  kein Fehler, gefragt wurden nur github.io und der Server der Tische.
- Noch nicht geprüft: ein echtes Handy (Installieren, Teilen-Menü, Vibrieren) und Safari auf dem iPhone.

## Gestaltung

„Spieltisch“ (Kommentar oben in `css/tutto.css`): oben der Stand aller am Tisch, in der Mitte Karte und Würfel
als einzige laute Elemente, darunter die Knöpfe für den eigenen Zug. Hell und dunkel folgen dem Gerät. Sechs
Platzfarben als Erkennungspunkte neben den Namen. Bots heißen Blechi, Schraube, Funke, Zahnrad und Robo, damit
sie niemand für ein Familienmitglied hält.

## Bewusst nicht gebaut

- Ein Handy, das reihum geht (Tobi wollte: jeder am eigenen).
- Coach am Online-Tisch (wäre dort nicht exakt, siehe oben).
- Töne und Mitteilungen aufs gesperrte Handy.
- Schutz gegen Schummeln am eigenen Tisch (siehe „Online-Tisch“).
