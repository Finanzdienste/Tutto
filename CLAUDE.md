# Hinweise für Claude

## Ultracode-Empfehlung
Bevor du mit einer Aufgabe anfängst: Wenn sie sich für einen Workflow eignet
(dieselbe Arbeit über viele Dateien, eine Prüfung über das ganze Projekt oder
eine Aufgabe, die zu groß für einen einzelnen Agenten ist), schlag mir in einem
Satz vor, sie mit „ultracode“ laufen zu lassen, und warte auf meine Antwort.
Bei normalen Aufgaben erwähnst du Ultracode nicht.

## Modell und Aufwand – immer konkret
Tobi, 16.11.2026: „Sowas sollst du immer konkret mit angeben“ – und: „So eine
nachricht gibst du mir irgendwie nur in diesen chat, nicht in den anderen.“
Was gerade läuft, zeigt `get_session` (`model`, `effort_level`,
`flag_settings.ultracode`).
- **Nur melden, wenn etwas zu ändern ist** (Tobi, 26.11.2026: „Dass Opus okay
  ist brauch ich nicht zu wissen, ich brauch nur zu wissen wenn was geändert
  werden muss“): Kein Schlusssatz mehr wie „passt – nichts umstellen“. Sollte
  etwas umgestellt werden (Modell, Aufwand, neuer Chat), am Ende ein Satz mit
  Grund und dem genauen Befehl.
- **Neuer Chat – fast nie** (Tobi, 27.11.2026: „Also eigentlich brauch man
  doch nie nen neuen chat oder?“ – „Dann lass die Regel doch ändern“): Wird
  der Verlauf voll, fasst die Sitzung ihn bei etwa 90 % von selbst zusammen,
  und es geht weiter (am 27.11. von 79 % auf 27 %); das ist nicht schlechter
  als ein neuer Chat (Tobi, 26.11.: „dass hier Infos zusammengefasst wurden
  ist schlechter als bei nem neuen chat komplett von 0 zu beginnen?“ – nein).
  Darum keine Meldung nach Prozent mehr – bis 27.11. hieß es „ab etwa 80 %“
  (26.11.: „in allen Chats bescheid geben wenn ein neuer Chat nötig ist“),
  das kam kurz vor der Zusammenfassung und war überflüssig. Einen neuen Chat
  nur vorschlagen, wenn du merkst, dass du mit veraltetem oder
  widersprüchlichem Stand arbeitest, oder bei einem anderen Projekt – dann
  vorher alles Offene in die Dateien schreiben und einen kurzen Starttext
  zum Einfügen mitgeben. Die Schwelle der Zusammenfassung bleibt (Tobi
  fragte nach 95 %): Sie braucht selbst Platz, und eine einzige große
  Ausgabe (Testlauf, Bilder) kann Zehntausende Tokens haben.
- Rätst du von etwas ab (Ultracode, ein anderes Modell), sag, was stattdessen
  gilt.
- **Mehr** – vorschlagen und auf meine Antwort warten: `/model fable` mit
  `/effort high`, wenn eine Ursache nach dem ersten Durchgang unklar bleibt
  oder ein Fehler nach einer Korrektur wiederkommt. Fable kostet kein Nutzungsguthaben (Tobi, 26.11.2026; Guthaben kostet nur
  die Claude-API). Ist der Aufwand gerade gesenkt, zuerst zurück auf
  `/effort max`.
- **Weniger** – erledigen und am Ende sagen: Für reine Texte, README und
  Daten reicht `/effort high` (oder `medium`); für eine einzelne schwere Frage
  genügt dann „ultrathink“ in meiner Nachricht.
- Lieber den Aufwand senken als das Modell wechseln, und nicht hin und her:
  Nach einem Modellwechsel wird der ganze Verlauf ohne Zwischenspeicher neu
  gelesen.
- `/fast` (dasselbe Modell schneller, kostet Guthaben extra) nur, wenn ich auf
  etwas warte, das eilt.

## Offline zuerst
Tobi, 22.11.2026: „Generell sollen all meine Apps auch so weit wie möglich
offline funktionieren.“ Das gilt für jede Änderung und jede neue Funktion:
- Was ohne Netz gehen kann, geht ohne Netz: App-Hülle und zuletzt geladene
  Daten liegen im Vorrat von `sw.js`, ebenso Bilder und Kartenkacheln, die
  man schon gesehen hat.
- Änderungen ohne Netz werden lokal gemerkt und von selbst nachgeschickt –
  beim Ereignis `online`, beim nächsten Abgleich und beim nächsten Start.
  Nichts geht verloren, nichts kommt doppelt an, und was sich inzwischen
  anderswo geändert hat, wird zusammengeführt statt überschrieben.
- Was nur mit Netz geht, wird ohne Netz vorgemerkt und läuft von selbst,
  sobald Netz da ist – Tobi, 22.11.2026: „sowas wie mails senden könnte er sich
  doch vormerken und dann machen sobald er internet hat“. Also Mails senden,
  KI-Aufträge und Ähnliches: sichtbar „wartet auf Netz“ (mit „Nicht senden“),
  vor dem Ausführen gegen den neuesten Stand geprüft, nie doppelt. Braucht es
  eine Anmeldung, die nur nach einem Tipp aufgeht (Google), reicht dann ein Tipp.
  Nur was sich nicht vormerken lässt (neue Angebote, eine Suche, Push), sagt
  ohne Netz in einem Satz, dass es Netz braucht; der Rest bleibt benutzbar.
- Neue Funktionen bekommen einen Test ohne Netz (Server aus oder Anfragen
  abbrechen – Playwrights `setOffline()` schneidet die Anfragen des Service
  Workers nicht ab).

## Das Projekt
Tutto ist eine PWA für Tobi, seine Familie und Freunde: das Würfel- und Kartenspiel Tutto, jeder am eigenen Handy
(Online-Tisch über Supabase, zwei bis sechs Plätze, freie Plätze spielen Bots), oder allein gegen ein bis drei Bots
(drei Stufen; im Code „Training“), dazu ein Tutorial, eine Freundesliste mit Rangliste und eine Statistik (beides ohne
Anmeldung). Nur auf Tobis eigenen Geräten bewertet gegen einen Bot ein Coach jede Entscheidung mit einem Solver. Live unter
https://finanzdienste.github.io/Tutto/ – GitHub Pages baut von `main`. Vanilla-ES-Module ohne Build.
Inoffizielle Umsetzung, eigene Gestaltung; das Spiel ist von Abacusspiele. Regeln, Online-Tisch, Solver und
Aufbau stehen ausführlich in README.md: vor größeren Änderungen den passenden Abschnitt lesen.

## Wie Tobi arbeiten will
- Deutsch, knapp und direkt; offen sagen, was nicht geht und warum.
- Fertig bauen, testen, veröffentlichen – dann in wenigen Sätzen sagen, was sich geändert hat. Er nutzt die App
  fast nur am Handy (Android, Samsung, Chrome).
- So viel wie möglich selbst machen (auch Supabase, siehe unten); Tobi nur lassen, was nur er tun kann oder
  entscheidet. Was er selbst tun muss, als genaue Klickfolge.
- Geschmacksfragen und alles, was alle am Tisch trifft (Adresse der App, Regeln, Neuinstallation), entscheidet er.
- `README.md` ist das Gedächtnis: jede Entscheidung mit Tobis Zitat, was gilt, warum, und wo es geprüft wird.

## Befehle
- Alle Tests: `node tests/lauf.mjs` – startet selbst einen Server auf Port 8097, vorher keinen eigenen dort
  laufen lassen. Einzeln: `node tests/lauf.mjs spiel sql`.
- Ein Browsertest von Hand: `node tests/test-online.mjs` (startet den Server selbst, wenn keiner läuft).
- Lint: `npm run -s lint`.
- Nach jedem Push: CI „Prüfung“ (Linter und alle Tests) muss grün sein. package.json pinnt Playwright 1.64.1.
  Passt der vorinstallierte Browser einer Cloud-Sitzung nicht dazu („Executable doesn't exist …“): alle Tests
  mit `TUTTO_CHROMIUM=/opt/pw-browsers/chromium` starten.
- Der Solver gegen die Tabelle, ein paar Minuten: `node werkzeug/partien.mjs 3000` (README „Der Solver“).
- Wie stark die Stufen der Bots sind, eine Viertelstunde: `node werkzeug/stufen.mjs 2500` (README „Bots“).

## Regeln für Änderungen
- Nach jeder Änderung an einer Datei aus `SHELL` (sw.js): `VERSION` in `sw.js`, `FASSUNG` in `js/app.js` und
  `TUTTO.fassung` oben in `index.html` zusammen hochzählen (t2, t3, …); neue Dateien in `SHELL`. `tests/test-app.mjs`
  prüft beides.
- Updates treffen Geräte, die schon eine Fassung haben (README „Ohne Netz“, der Fehler von t4): Seite und Code müssen
  immer aus derselben Fassung kommen. Wer an `sw.js`, am Kopf von `index.html` oder am Start der App etwas ändert,
  lässt `tests/test-update.mjs` laufen. Nach dem Veröffentlichen auch mit einem Browser nachsehen, der die vorige
  Fassung schon im Vorrat hat – ein frischer merkt nichts.
- Verhalten ändert sich → Tests anpassen oder ergänzen. Die Browsertests lesen Texte und Kennungen
  (`#warte-text`, `#k-rechts`, `[data-pos]` …).
- Tutto soll sich wie eine richtige App anfühlen, die man aufs Handy lädt (Tobi, 30.12.2026; README „Als App
  aufs Handy“): Name und Stand bleiben auf dem Gerät, die Startseite bietet das Installieren an. Sieht die App
  deutlich anders aus, die Bilder für den Installieren-Dialog neu machen: `node werkzeug/bilder.mjs`.
  Was im Manifest steht (Name, Symbole, Kurzbefehle), kommt bei installierten Apps erst nach Tagen an – nichts
  bauen, das ein neues Manifest voraussetzt.
- Es gilt die Spielregel des Verlags, keine Hausregeln (Tobi, 31.12.2026: „Ne wir wollen nach den offiziellen Regeln
  spielen“). Sagt jemand aus der Familie, etwas laufe falsch: erst in der Regel nachlesen (PDF, Link im README oben), dann
  antworten. Passt es zur Regel und wirkt trotzdem wie ein Fehler, sagt die App es an der Stelle, wo die Frage entsteht.
- Regeln und Rechnung gehören zusammen: `js/logik.js`, `js/daten.js`, `js/stapeldaten.js`, `werkzeug/solver.c` und
  `werkzeug/stapel.c` rechnen mit denselben Regeln. Wer eine Regel ändert, muss den Solver neu laufen lassen und beide
  Dateien neu bauen (README „Der Solver“, „Der echte Stapel“), dazu `tests/stapel-gespielt.txt` neu spielen lassen – sonst
  urteilt der Coach falsch. `js/daten.js` und `js/stapeldaten.js` nie von Hand ändern.
- Der Stapel (README „Der echte Stapel“): In jedem Modus werden 56 Karten leer gespielt und erst dann neu gemischt (Tobi,
  31.12.2026). Coach und „Schwer“ zählen mit, Leicht und Mittel nicht. Was noch darin liegt, steht nur bei Tobi unter den
  Knöpfen (`#stapelzeile`), nicht bei den anderen und nicht am Online-Tisch (Tobi, 31.12.2026: „Ne“ auf die Frage danach).
- Der Stand eines Online-Tischs (`js/tisch.js`, Feld `f` = FORMAT) wandert zwischen Handys mit verschiedenen
  Fassungen der App. Neue Felder so, dass alte Fassungen sie mittragen; was alte Fassungen nicht verstehen
  können, braucht ein höheres FORMAT (dann sagt die alte App „neu laden“ und fasst den Tisch nicht an).
- Bots (README „Bots“): Leicht und Mittel zocken, sie machen keinen Unsinn; bei der Straße legen sie alle neuen Zahlen
  zur Seite (README „Feuerwerk und Straße“). Wer `ZOCKEN` oder die Straße in `js/bot.js` ändert, misst neu und trägt die
  Zahlen ins README ein. Ein Bot ohne `stufe` und einer, der für einen Menschen einspringt, spielen
  schwer.
- Tutorial (README „Tutorial“): Karten, Würfe und Texte stehen in `js/tutorial.js`. `tests/test-tutorial.mjs` rechnet
  jede Zahl in den Texten nach; ein Text hat bei 360 Pixeln höchstens drei Zeilen. Ändert sich ein Knopf oder ein
  Handgriff am Spieltisch, passt vielleicht ein Schritt nicht mehr.
- Einladen (README „Freunde einladen“): Zu WhatsApp geht nur der Link `wa.me/?text=…`; keine Kontakte, keine Nummern.
  In dem Text steht nie mehr als die Adresse der App – mit dem eigenen Freundeslink dahinter – oder der Link an den Tisch.
- Freundesliste (README „Freundesliste“): ohne Anmeldung, und so soll es bleiben – Tobis Einladung an die Familie
  verspricht es. Der geheime Schlüssel (`tutto.freunde`, Feld `s`) geht nur an den Server, nie in einen Link, den Stand
  eines Tischs oder ein Log. Kennung und Link-Zeichen rechnen `js/freunde.js` und `supabase/tutto.sql` gleich aus: Wer
  daran etwas ändert, trennt alle Freunde. Beim Server liegt nichts, bevor jemand fragt, Ja sagt oder seinen Link
  verschickt. Sehen Freunde mehr als bisher, müssen die Sätze in `#blatt-freunde`, `WAS_FREUNDE_SEHEN` (js/profil.js)
  und die Frage `#blatt-tobi` das sagen.
- Statistik (README „Statistik“): Gemerkt sind Partien, alles andere rechnet `summen()` daraus – keine zweite Summe
  irgendwo mitführen. Einträge alter Fassungen (`tutto.statistik`) müssen lesbar bleiben.
- Was vom Tisch oder von Freunden kommt, ist fremde Eingabe: Namen nur als Text (`textContent`), Würfel nur über `wuerfelSVG`
  (begrenzt auf 1 bis 6), Karten nur über die bekannten Kennungen. `tests/test-app.mjs` prüft das grob.
- Gestaltung „Spieltisch“ (Kommentar oben in css/tutto.css, README „Gestaltung“; Tobi, 30.12.2026: „alles soll so
  richtig smooth und gut durchdesigned sein“): Was man anfasst, hat unten eine Kante; laut ist nur der Filz; Gold
  heißt „ausgewählt“ oder „hier weiter“. Farben nur als Variablen, in beiden Blöcken (hell und dunkel). Eigene
  Zeichnungen für Würfel und Karten – keine Bilder, Logos oder Texte des Originalspiels.
- Bewegung antwortet auf etwas, hält nichts auf und schluckt keinen Tipp; alles davon hängt an `ruhig()` (js/dom.js)
  oder ist reines CSS. In den Tests ist sie aus – neue Bewegung also einmal ohne `__TUTTO_TEST` ansehen.
- Der Coach nur bei Tobi (Tobi, 30.12.2026: „Lass den Coach nur bei mir einbauen, nicht bei den anderen“;
  README „Training und Coach“): Tobis Gerät ist eines, auf dem `apps.pass.v1` liegt (er ist in „Meine Apps“
  angemeldet; `beiTobi()` in `js/app.js` – nur nachsehen, ob es da ist, den Wert nie lesen). Alles, was den
  Coach zeigt oder erwähnt, hängt an `H.coach()` oder `[data-coach]`. Tests: `handy(browser, { tobi: true })`.
- Was an Tobis Übersicht geht (`js/melden.js`, README „Was Tobi von der Nutzung sieht“): mit Namen nur nach
  dem „Okay“ dessen, der spielt, sonst nur Zahlen ohne Namen. Ein neues Ereignis trägt nur die eigenen Daten –
  nie Würfe, nie Namen oder Punkte der anderen, nie den Code eines Tischs – und braucht drei Stellen:
  `EREIGNISSE` in `js/melden.js`, die Liste in `tutto_melden` (SQL) und `tunText()` im Repo Apps. Sieht Tobi
  mehr als bisher, muss der Text der Frage in `index.html` (`#blatt-tobi`) das sagen.
- Öffentliches Repo: keine echten Namen anderer Leute, nichts Privates, keine Schlüssel. Tests nutzen „Kim“,
  „Jo“ und „Lea“, Gastgeber ist „Tobi“. Der service_role-Schlüssel von Supabase gehört nie in die App.
- Supabase (supabase/tutto.sql, Projekt vjyohppohmvhhxgwouti – dasselbe wie Freizeit, Boxenstopp und Meine
  Apps, also nur Dinge mit `tutto_` anfassen): Das SQL spielt Claude selbst über den Supabase-Connector als
  Migration ein, nachdem `node tests/lauf.mjs sql sitzung` grün ist. Die Datei lässt sich beliebig oft
  ausführen; danach die Sicherheitshinweise des Projekts ansehen (get_advisors). Hat sich nur ein Abschnitt
  geändert, nur den einspielen: Die Datei legt die Funktionen der Tische neu an, während vielleicht jemand
  spielt. Die Tabellen der Nutzung liest `apps_uebersicht` im Repo Apps (`tools/apps-uebersicht.sql`) – wer
  dort eine Spalte ändert, muss beide Seiten ändern.
- Lehnt ein Sicherheitsfilter eine Aktion ab: nicht umgehen, Tobi sagen, was blockiert ist.
- Lange Hintergrundjobs über eine PID-Datei beenden, nie mit `pkill -f` (das trifft die eigene Shell).
- Workflow-Dateien (.github/workflows): Manche Cloud-Sitzungen dürfen sie nicht pushen – dann ohne sie pushen
  und Tobi sagen, dass er die Datei auf GitHub hochladen muss.
