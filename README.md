# Tutto

Das Würfel- und Kartenspiel Tutto als App fürs Handy: zusammen spielen, jeder am eigenen Gerät, oder allein
gegen Bots in drei Stufen. Dazu eine Freundesliste mit Rangliste und eine Statistik. Wer Tutto nicht kennt, spielt
die erste Runde als Tutorial. Auf Tobis eigenen Geräten rechnet ein Coach jede Entscheidung nach.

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

Nach der ersten Fassung, 30.12.2026: „Wenn man einmal nen Namen ausgewählt hat soll sich die app den natürlich
merken. Also es soll Sone richtige app sein die man sich aufs Handy lädt und so“. Daraus wurde Fassung t2:
Der gemerkte Name steht sichtbar auf der Startseite, und die App bietet selbst an, sich installieren zu lassen
– siehe „Als App aufs Handy“.

Noch am selben Tag: „Lass den Coach nur bei mir einbauen, nicht bei den anderen. Außerdem will ich die Nutzung im
Detail unter meine Apps sehen können“. Daraus wurde Fassung t3: Den Coach gibt es nur noch auf Tobis eigenen
Geräten (siehe „Training und Coach“), und Tutto meldet an seine Übersicht „Meine Apps“ – mit Namen nur von
denen, die in der App „Okay“ gesagt haben (siehe „Was Tobi von der Nutzung sieht“).

Und abends: „Lass mal in die app noch ne Knopf einbauen "Einen Freund einladen" oder so mit dem sie ihre Freunde
per WhatsApp einladen können. Und man soll natürlich auch gegen bots auf verschiedener schwierigkeitsstufe usw
spielen können. Und es soll natürlich ein tutorial geben und alles soll so richtig smooth und gut durchdesigned
sein und so“. Daraus wurden die Fassungen t4 bis t6 (t5: mit einem Tipp Tisch und Einladung; t6: Updates, siehe
„Ohne Netz“):

| Tobi | Was daraus wurde | Mehr |
|---|---|---|
| „Einen Freund einladen“, per WhatsApp | **Freunde einladen** auf der Startseite (schickt die App), in der Lobby und im Menü am Tisch (schickt den Link an diesen Tisch) | „Freunde einladen“ |
| „gegen bots auf verschiedener schwierigkeitsstufe usw“ | drei Stufen, allein gegen ein bis drei Bots, und am Tisch je Bot einstellbar | „Bots“ |
| „ein tutorial“ | die erste Runde geführt, am echten Spieltisch; auch beim Warten in der Lobby | „Tutorial“ |
| „richtig smooth und gut durchdesigned“ | Gestaltung und Bewegung einmal ganz neu | „Gestaltung“ |

Am 31.12.2026 hat Tobi die App in die Familiengruppe geschickt, und von dort kam die erste Rückmeldung: „So ganz klappt
das noch nicht“ – „Glaube bei Feuerwerk spielt der automatisch für einen“ – „Und bei Straße nehmen die Bots immer nur
einen raus“. Beides war nach den Regeln richtig und sah trotzdem nach einem Fehler aus. Daraus wurde Fassung t9 (siehe
„Feuerwerk und Straße“).

Am selben Tag Tobi: „Lass doch machen dass man auch ne Freundesliste haben kann und dass Siege usw getrackt werden und
so“. Daraus wurde Fassung t10 (siehe „Freundesliste“ und „Statistik“).

## So spielt die Familie

1. Tobi öffnet die App, trägt seinen Namen ein und tippt **Tisch aufmachen**.
2. **Freunde einladen** schickt den Link per WhatsApp, zum Beispiel in die Familiengruppe.
3. Wer den Link antippt, landet in der App, gibt einmal seinen Namen ein und sitzt am Tisch. Der Name wird auf
   dem Handy gemerkt: Bei der nächsten Einladung geht es ohne Frage direkt an den Tisch.
   Wer Tutto nicht kennt, tippt beim Warten **Zeig mir, wie es geht**: Das Tutorial läuft, und startet die
   Partie, holt ihn die App zurück an den Tisch.
   Einmal fragt die App jeden außer Tobi: „Darf Tobi sehen, wie du spielst?“ – „Okay“ oder „Lieber nicht“,
   beides ist in Ordnung und lässt sich auf der Startseite unter „Was Tobi sieht“ ändern.
4. Der Gastgeber setzt, wenn er will, Bots dazu (**Ändern** stellt ihre Stufe ein) und tippt **Spiel starten**.
5. Wer dran ist, tippt **Karte ziehen**, dann die Würfel, die zur Seite sollen, und entscheidet. Alle anderen
   sehen denselben Ablauf auf ihrem Handy.
6. Unter dem Ergebnis steht, wer noch nicht in der eigenen Freundesliste ist: **Hinzufügen** fragt ihn. Sagt er Ja,
   sieht man sich gegenseitig in der Rangliste und lädt sich beim nächsten Mal mit einem Tipp an den Tisch ein.

Als App aufs Handy: auf der Startseite oben **Installieren** (Band „Tutto als App“), in der Lobby „Als App
installieren“. Mehr dazu unter „Als App aufs Handy“.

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

Es gilt die Spielregel des Verlags, ohne Hausregeln. Tobi, 31.12.2026: „Ne wir wollen nach den offiziellen Regeln
spielen“ (auf das Angebot, beim Feuerwerk eine Hausregel zum Einschalten zu bauen). An dem Tag noch einmal Satz für Satz
gegen die Ausgabe von 2024 gelesen: Es passt alles. Eine Abweichung gab es bis t10 mit Absicht – allein gegen Bots wurde
vor jeder Karte neu gemischt –, seit t11 ist auch die weg („Der echte Stapel“).

So spielt die App. Wo die gedruckte Regel Spielraum lässt, steht die Entscheidung dabei.

- Sechs Würfel. Einzeln zählen nur die 1 (100) und die 5 (50). Drei gleiche **aus einem Wurf** sind ein
  Drilling: drei 1er 1.000, sonst Augenzahl mal 100.
- Zug: Karte, würfeln, mindestens einen gültigen Würfel zur Seite, dann aufhören (Punkte aufschreiben) oder mit
  dem Rest weiterwürfeln. Wurf ohne gültigen Würfel = Niete, die Punkte des Zugs sind weg. Alle sechs zur
  Seite = Tutto: Die Karte zählt, danach aufhören oder neue Karte und weiter mit sechs Würfeln.
- 56 Karten: je 5 × Bonus 200, 300, 400, 500, 600 (bei Tutto dazu), 5 × ×2 (Tutto verdoppelt die Punkte des
  Zugs), 10 × Stop, 5 × Feuerwerk (würfeln bis zur Niete, alles Gültige muss zur Seite, die Punkte bleiben),
  5 × Plus/Minus, 5 × Straße (jeder Wurf muss eine fehlende Zahl bringen, mindestens eine davon kommt zur Seite;
  alle sechs = 2.000 und Tutto), 1 × Kleeblatt (zwei Tuttos hintereinander gewinnen sofort).
- **Plus/Minus:** Aufhören verboten, die Würfel zählen nicht. Das Tutto bringt genau 1.000 Punkte, und **alle
  Führenden außer dem Würfelnden** verlieren **sofort** 1.000 – auch wenn der Zug danach noch scheitert. Niemand
  fällt unter 0. Liegt der Würfelnde allein vorn, verliert niemand etwas. (Die Regel nennt den Zeitpunkt des
  Abzugs nicht ausdrücklich; „sofort und endgültig“ ist die Lesart, mit der auch der Solver rechnet.)
- **Ende:** Schreibt jemand 6.000 oder mehr auf, wird die Runde zu Ende gespielt. Dann gewinnt der höchste
  Stand, bei Gleichstand gewinnen mehrere. Das gilt auch, wenn der Auslöser durch ein späteres Plus/Minus
  wieder unter 6.000 fällt.
- **Stapel:** Überall liegt ein Stapel mit 56 Karten, der leer gespielt und erst dann neu gemischt wird – am Online-Tisch
  schon immer, gegen Bots seit t11. Jede Partie beginnt mit einem vollen. Im Stand steht nur, wie viele Karten jeder Art
  noch drin sind, nicht ihre Reihenfolge: Niemand kann die nächste Karte nachlesen.
- Wer anfängt: am Online-Tisch ausgelost, danach reihum der Nächste; gegen Bots von Spiel zu Spiel reihum.

Geprüft in `tests/test-spiel.mjs` (jede Karte, Plus/Minus und Ende mit mehreren Plätzen, Stapel).

## Feuerwerk und Straße

Zwei Karten, bei denen die App bis t8 richtig spielte und trotzdem kaputt wirkte (aus der Familie, 31.12.2026: „Glaube
bei Feuerwerk spielt der automatisch für einen“, „Und bei Straße nehmen die Bots immer nur einen raus“). Seit t9:

**Beim Feuerwerk würfelt man selbst.** Die Regel lässt nichts zu entscheiden: Nach jedem Wurf muss alles Gültige zur
Seite, gewürfelt wird bis zur Niete. Darum lief es bis t8 von allein ab, und man sah seinem besten Zug nur zu. Jetzt hält
die Partie nach jedem Wurf an: Alles Gültige ist schon ausgewählt und lässt sich nicht abwählen, man tippt
**Weiterwürfeln**, bis die Niete kommt. Die anderen am Tisch sehen jeden Wurf und dabei „Kim hat ein Feuerwerk“. Ein Bot
würfelt seins weiter in einem Stück durch – auch das eines Menschen, für den er mittendrin einspringt.

- `js/spiel.js`: `zieheKarte()` und `entscheide()` bekommen `selbst`, wenn ein Mensch würfelt (`js/tisch.js`); dann hält
  `laufe()` beim Feuerwerk in der Phase `wahl` an, erlaubt ist nur alles Gültige und `weiter`.
- Das Format des Tischs ist gleich geblieben: Eine App von t8 zeigt in dieser Zeit „Kim überlegt“ und spielt ihr eigenes
  Feuerwerk weiter in einem Stück.
- Der Coach bewertet dabei nichts, es gibt ja keine Wahl.

Am selben Nachmittag kam aus der Familie: Man könne beim Feuerwerk doch „nen 3x2 liegen lassen und erneut würfeln“, und
nach einem Tutto müsse die App fragen, ob man eine neue Karte ziehen möchte. Beides schließt die Spielregel des Verlags
aus: Alles Gültige muss zur Seite, und nach einem Tutto geht es ohne neue Karte weiter. Schon die Ausgabe von 2004 sagt
das ([ungarische Übersetzung](https://tarsasjatekok.com/files/common/6/66/66e/66edf80a926dbf9cd111229aea450255/aba13535-tutto-1.doc)).
Die Regel bleibt also; seit t10 sagt die App sie dort, wo die Frage entsteht: im Satz unter den Würfeln (er wackelt, wenn
man einen davon abwählen will), nach dem Tutto und unter „Regeln und Karten“. Eine Hausregel zum Einschalten wollte Tobi
nicht („Regeln“).

**Bei der Straße legen Leicht und Mittel alle neuen Zahlen zur Seite.** Pflicht ist nur eine, und eine ist oft sogar
besser: Die übrigen Zahlen fehlen dann zwar noch, aber es rollen mehr Würfel, und mit denen trifft man eher die nächste.

| Wer so spielt … | … schafft die Straße |
|---|---|
| immer das Beste (Schwer) | 19,69 % |
| immer nur eine raus | 18,52 % |
| immer alle raus (Leicht und Mittel) | 16,28 % |

Bis t8 spielten alle drei Stufen das Beste. Am Tisch sah das aus, als könnten die Bots die Karte nicht. Leicht und
Mittel machen jetzt denselben kleinen Fehler wie fast jeder Mensch, das passt zu ihnen; ihre Stärke ändert es kaum
(„Bots“). Schwer bleibt bei der Rechnung, sagt aber beim ersten Mal, warum: „Funke legt nur die 1 raus: Mit 5 Würfeln
kommt eher die nächste fehlende Zahl.“ Der Satz steht drei Sekunden und kommt einmal je Öffnen der App. Dasselbe erklärt
„Regeln und Karten“ unter „In dieser App“.

Geprüft in `tests/test-feuerwerk.mjs` (im Browser: jeder Wurf von Hand, nichts lässt sich abwählen, die anderen sehen
mit, die Erklärung bei der Straße, schmale Handys), `tests/test-spiel.mjs`, `tests/test-tisch.mjs` (Mensch und Bot) und
`tests/test-bot.mjs` (die drei Prozentzahlen exakt nachgerechnet, wer was zur Seite legt, Übernahme mitten im Feuerwerk).

## Aufbau

Vanilla-ES-Module ohne Bauschritt, keine Abhängigkeiten zur Laufzeit.

| Datei | Was sie tut |
|---|---|
| `index.html`, `css/tutto.css` | alle Ansichten (Startseite, Lobby, Spieltisch, Blätter), Gestaltung „Spieltisch“ |
| `js/app.js` | Startseite, Lobby, Wechsel der Ansichten, Einladen, Bots auswählen, Speicher des Handys, Service Worker; erkennt Tobis Geräte (`beiTobi`), stellt die Frage „Darf Tobi sehen, wie du spielst?“ |
| `js/spieltisch.js` | zeigt eine Partie: spielt die „Bilder“ ab, nimmt die eigenen Züge an; führt durchs Tutorial; gegen einen Bot – auf Tobis Geräten – der Coach |
| `js/tutorial.js` | das Tutorial als Daten: feste Karten und Würfe, die Schritte mit ihren Texten |
| `js/dom.js` | kleine Helfer: Würfel zeichnen, Blätter auf und zu (auch mit der Zurück-Taste und durch Wegziehen), kurze Meldung, `ruhig()` = keine Bewegung |
| `js/melden.js` | was an Tobis Übersicht „Meine Apps“ geht: Zahlen ohne Namen, und nach „Okay“ Zeitpunkte und Ereignisse mit Namen; merkt ohne Netz vor |
| `js/sitzung.js` | ein Handy an einem Tisch: `TrainingSitzung` (allein gegen Bots, lokal), `TutorialSitzung` (dasselbe mit festen Karten) und `OnlineSitzung` (Abgleich mit dem Server) |
| `js/tisch.js` | der Tisch als JSON und jede Änderung daran (`tu`): Plätze, Bots, Start, Züge, Vertretung; die Ergebnisse der letzten fünf Partien |
| `js/statistik.js` | zählt jede Partie, die zu Ende ging, auf diesem Handy genau einmal, und rechnet Siege, Serien und Rekorde daraus |
| `js/freunde.js` | die Freundesliste: der geheime Schlüssel, der Abgleich mit dem Server, was ohne Netz liegen bleibt |
| `js/profil.js` | was man davon sieht: die Blätter „Freunde“, „Freund“ und „Deine Statistik“, die Karten mit Fragen und Einladungen |
| `js/spiel.js` | die Regeln für zwei bis sechs Plätze; jede Aktion liefert „Bilder“ |
| `js/bot.js` | der Bot in drei Stufen (Schwer: für zwei Plätze dasselbe wie der Coach, sonst gegen den Stärksten gerechnet; er zählt die Karten mit) |
| `js/coach.js` | bewertet und begründet Entscheidungen |
| `js/logik.js`, `js/daten.js`, `js/stapeldaten.js` | Würfel, Wahrscheinlichkeiten, Zug-Rechnung; die Tabelle des Solvers; was die Karten im Stapel ausmachen |
| `js/netz.js`, `js/config.js` | der Weg zum Server, Codes, Einladungen und Freundeslinks; Adresse und öffentlicher Schlüssel |
| `sw.js`, `manifest.webmanifest`, `bilder/` | Vorrat für den Betrieb ohne Netz; Installation, Kurzbefehl „Gegen Bots“, Bilder für den Installieren-Dialog |
| `supabase/tutto.sql` | Tabellen und Funktionen der Online-Tische, darunter die Abschnitte „Nutzung“ (was die App meldet) und „Freunde“ |
| `werkzeug/` | Solver (`solver.c`), Tabelle bauen (`daten_bauen.py`), der echte Stapel (`stapel.c`, `stapel_bauen.py`, Gegenprobe mit gespielten Partien `stapel_probe.c`), Vergleichspartien (`partien.mjs`), Stärke der Stufen messen (`stufen.mjs`), Symbole (`icons.mjs`), Bilder für den Installieren-Dialog (`bilder.mjs`) |
| `tests/` | siehe „Tests“ |

**Bilder.** Jede Aktion im Spiel hängt kleine Momentaufnahmen an eine Liste: Zug beginnt, Karte aufgedeckt,
Wurf, zur Seite gelegt, Tutto, Zug vorbei, Ende. Alle Handys spielen dieselben Bilder nacheinander ab (mit
Pausen, damit man folgen kann) und zeigen danach den Tisch „in Ruhe“. Deshalb sieht jeder denselben Ablauf,
egal wie oft sein Handy gerade nachgesehen hat. Wer zu viel verpasst hat (mehr als 30 Bilder oder eine Lücke),
springt direkt zum Stand.

**Training** heißt im Code (und im Speicher, in den Meldungen und in der Adresse `#training`), was in der App seit
t4 „Gegen Bots“ heißt – umbenannt ist nur, was man liest, sonst passten alte Stände und Übersichten nicht mehr.

Auf dem Handy liegt (localStorage): `tutto.ich` (Kennung und Name), `tutto.tisch` (Code des letzten Tischs; mit
`offen` eine Einladung, die noch auf Netz wartet), `tutto.eingeladen` (eine Einladung, für die noch der Name fehlt),
`tutto.statistik` (jede beendete Partie), `tutto.freunde` (der geheime Schlüssel, die Liste, wie sie zuletzt war, und
was noch hinaus muss), `tutto.ort` (wohin die App nach dem Neuladen zurückgeht),
`tutto.einst` (Tempo, Vibration, Stufe und Zahl der Bots), `tutto.training`, `tutto.coach`, `tutto.app` (ob die
Startseite das Installieren noch anbietet), `tutto.tutorial` (`fertig` oder `weg`: durchgespielt oder abgewinkt),
`tutto.da` (die App war schon einmal offen), `tutto.fassung` (welche Fassung zuletzt lief), `tutto.melden` (die Antwort auf „Darf Tobi sehen, wie du spielst?“,
eine eigene zufällige Kennung fürs Melden und was noch nicht hinausgegangen ist).
Nur gelesen, nie geschrieben: ob `apps.pass.v1` da ist – der Schlüssel gehört „Meine Apps“ und heißt hier
„Tobis Gerät“ (siehe „Training und Coach“).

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
  erkennt das Handy sein Zeichen im Stand wieder (`wids`, die letzten zwanzig; bis t9 acht) und würfelt nicht noch
  einmal. War es so lange weg, dass auch das Zeichen fehlt, fällt die Aktion weg, statt im nächsten eigenen Zug eine
  Karte zu ziehen (seit t10).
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

## Freunde einladen

Tobi, 30.12.2026: „Lass mal in die app noch ne Knopf einbauen "Einen Freund einladen" oder so mit dem sie ihre
Freunde per WhatsApp einladen können.“ Bis t3 gab es nur in der Lobby einen Knopf, der das Teilen-Menü des
Handys öffnete. Jetzt heißt er überall **Freunde einladen** und öffnet ein Blatt mit der fertigen Nachricht:

- **Von der Startseite** geht die Adresse der App hinaus („Lust auf eine Runde Tutto? …“), seit t10 mit dem eigenen
  Freundeslink, sobald man einen Namen hat (siehe „Freundesliste“). Wer gleich zusammen
  spielen will, tippt darunter **Tisch aufmachen und einladen**: Der Tisch geht auf, und dasselbe Blatt
  zeigt sofort dessen Link (seit t5; in t4 stand dort nur ein Satz, dass man das selbst tun soll).
- **Aus der Lobby und aus dem Menü am Tisch** geht der Link an diesen Tisch hinaus („Komm an meinen
  Tutto-Tisch. …“). Einladen dürfen alle am Tisch, nicht nur der Gastgeber. Obenan stehen dort die eigenen Freunde
  mit einem Knopf je Name: Bei ihnen geht es ohne WhatsApp.
- **Per WhatsApp schicken** öffnet `https://wa.me/?text=…`: WhatsApp zeigt die Kontakte zur Auswahl, der Text steht
  schon da ([WhatsApp: Click to Chat](https://faq.whatsapp.com/5913398998672934)). Die App sieht dabei keine
  Kontakte und keine Telefonnummern. **Anders teilen** nimmt das Teilen-Menü (nur, wo es das gibt), **Link
  kopieren** geht immer, auch ohne Netz.

Wer den Link antippt und noch keinen Namen hat, sieht genau eine Sache: „Du bist eingeladen“, das Feld für den
Namen und **An den Tisch**. „Tisch aufmachen“ ist so lange weg – in t3 stand es direkt unter dem Namensfeld, und
wer es nach dem Tippen erwischte, saß allein an einem neuen Tisch. „Nicht jetzt“ führt zur normalen Startseite.

**Kein Netz, wenn der Link aufgeht:** Die Einladung geht nicht verloren. Sie steht auf der Startseite („Deine
Einladung wartet“), und sobald der Server wieder antwortet, geht es von selbst an den Tisch – aber nur, solange
man auf der Startseite ist und nichts anderes tut (kein Blatt offen, kein Spiel, kein Tippen). Seit t10 auch, wenn die
App dazwischen neu geladen hat, und längstens drei Stunden lang; danach steht die Einladung noch da und wartet auf
einen Tipp. Fehlt noch der Name, übersteht sie das Neuladen eine Stunde lang.

Geprüft in `tests/test-einladen.mjs` (was in WhatsApp ankäme, und dass ein Freund mit genau diesem Text am Tisch
landet; Teilen-Menü, Kopieren, Vormerken ohne Netz). Nicht prüfbar ohne echtes Handy: WhatsApp selbst.

## Freundesliste

Tobi, 31.12.2026: „Lass doch machen dass man auch ne Freundesliste haben kann und dass Siege usw getrackt werden und
so“. Seit t10 (`js/freunde.js`, `js/profil.js`, SQL: Abschnitt „Freunde“ in `supabase/tutto.sql`):

- Die Kachel **Freunde** auf der Startseite öffnet die Rangliste: du und deine Freunde, nach Siegen am Tisch, dahinter
  die letzten sechs Plätze als Würfel und wer gerade da ist oder spielt. Ein Tipp auf einen Namen zeigt seine Siege und
  Rekorde, wie oft wer von euch beiden vorn lag, und **An den Tisch einladen**.
- **Einladen mit einem Tipp:** Sitzt man noch an keinem Tisch, geht einer auf. Der Freund sieht auf seiner Startseite
  „Tobi lädt dich ein“ mit **Mitspielen**, mitten in einem Spiel gegen Bots nur eine Zeile. Das klappt, wenn er Tutto
  gerade offen hat oder in den nächsten drei Stunden öffnet und am Tisch noch jemand ist. Sonst hilft der Link.

**So kommt man hinein,** und zwar immer nur, wenn beide Ja sagen:

1. Mit dem eigenen **Freundeslink**. Er steckt in „Freunde einladen“ auf der Startseite: Wer ihn antippt, wird gefragt
   („Mit Tobi befreundet sein?“). Ihn zu verschicken ist das eigene Ja.
2. Wer schon zusammen gespielt hat, steht unter dem Ergebnis und im Blatt „Freunde“ mit **Hinzufügen**. Der andere sieht
   die Frage auf der Startseite, in der Lobby oder unter seinem Ergebnis.

Ein Nein erfährt der andere nicht: Bei ihm steht weiter „Gefragt“, und fragt er noch einmal, kommt das nicht mehr an.
Wer jemanden aus der Liste nimmt, verschwindet auch bei ihm, ohne Meldung. Fragt man ihn später selbst, geht es wieder.

**Ohne Anmeldung.** Tobis Einladung an die Familie verspricht das. Statt eines Kontos denkt sich jedes Handy einmal einen
geheimen Schlüssel aus (32 Zeichen, `tutto.freunde`). Daraus rechnen Handy und Server dieselben zwei Zeichen: die
Kennung, unter der einen andere kennen (sie steht als `freund` am eigenen Platz am Tisch), und das Zeichen im
Freundeslink. Der Schlüssel selbst steht nirgends in der Datenbank. Die Kehrseite: Die Liste gehört zu diesem Handy. Auf
einem neuen, oder wenn jemand die Browserdaten löscht, fängt sie von vorn an. Auf dem iPhone sagt die App dazu, dass sie
nur sicher bleibt, wenn Tutto auf dem Home-Bildschirm liegt (Safari räumt sonst nach sieben Tagen ohne Besuch auf).

**Wer was sieht.** Beim Server liegt vom eigenen Handy nichts, solange man die Freundesliste nicht benutzt. Wer nur an
einem Tisch saß, sieht nach, ob ihn jemand gefragt hat; das hinterlässt keine Spur. Erst wer fragt, Ja sagt oder seinen
Link verschickt, hat dort ein Profil: Name, Siege und Rekorde (nur Zahlen), wann zuletzt da, ob er gerade am Tisch
spielt. Das sehen nur Freunde; den Namen allein sehen auch die, die man fragt und die den Link haben. Keine einzelnen
Partien, keine Namen anderer. „Freundesliste löschen“ nimmt alles weg, auch bei den Freunden, und danach gilt ein neuer
Link. Tobis Übersicht hat damit nichts zu tun – steht er in der Liste, sieht er dort dasselbe wie jeder Freund; das sagt
auch die Frage „Darf Tobi sehen, wie du spielst?“.

**Ohne Netz** bleibt die Liste, wie sie zuletzt war. Fragen, antworten und entfernen gehen trotzdem: Sie stehen als
„wartet auf Internet“ da und gehen von selbst hinaus. Kommt etwas doppelt an, ändert sich nichts. Den Link kann man auch
ohne Netz verschicken – öffnet ihn jemand, bevor der Server ihn kennt, sieht dessen App einen Tag lang weiter nach. Nur
an den Tisch einladen braucht Netz.

Nachgesehen wird nur, solange die App vorn ist: alle zehn Sekunden auf der Startseite und in der Lobby, am Tisch alle
dreißig. Wer weder Freunde hat noch je an einem Tisch saß, fragt den Server gar nicht.

Auf dem Server: `tutto_profil`, `tutto_freund` (je Paar eine Zeile), `tutto_einladung`, ohne Zugriff von außen; hinein
geht es nur mit dem Schlüssel über `tutto_freunde`, `tutto_freund_tun`, `tutto_freund_link` und `tutto_freunde_weg`. Die
Siege zählt das Handy, der Server lässt nur Zahlen durch: Wer schummeln will, kann das – wie am Küchentisch. Grenzen:
2.000 Profile, 200 neue am Tag, 100 Freunde und 30 offene Fragen je Profil, 20.000 Paare. Ein Profil fällt nach 400 Tagen
ohne Lebenszeichen weg, eine Frage nach 60 Tagen, eine Einladung nach drei Stunden.

**Ältere Fassungen am selben Tisch:** `freund` ist ein Feld mehr am Platz, das Format des Stands bleibt gleich. Wer noch
t9 hat, hat dort keins und lässt sich erst nach seinem Update hinzufügen.

Geprüft in `tests/test-sql-freunde.mjs` (wer was sieht, Nein bleibt unter sich, Link, Einladung, fremde Eingaben,
Grenzen, Löschen), `tests/test-freunde.mjs` (mehrere Handys im Browser: Link ohne Namen, Frage nach der Partie,
Rangliste, einladen, ohne Netz, verlorene Antworten, schmale Handys) und `tests/test-sql.mjs` (Rechte).

## Statistik

Seit t10 zählt jedes Handy mit, was aus den eigenen Partien wurde (`js/statistik.js`, Kachel **Statistik**): getrennt
„Mit anderen“ und „Gegen Bots“ Siege, die letzten zehn Plätze, höchster Stand, bester Zug, längste Siegesserie und
Tuttos; am Tisch dazu, wer im direkten Vergleich öfter vorn lag, gegen Bots die Siege je Stufe; und die letzten zwanzig
Partien. Alles rechnet und liegt auf dem Handy, auch ohne Netz und ohne Freundesliste.

- **Was zählt:** jede Partie, die zu Ende gespielt ist und in der man mindestens einmal selbst gewürfelt hat. Wer nur
  dasaß, während ein Bot für ihn spielte, hat weder gewonnen noch verloren. Abgebrochenes zählt nicht.
- „Mit anderen“ heißt: Mindestens ein anderer Mensch saß am Tisch. Allein mit Bots an einem Online-Tisch zählt als Spiel
  gegen Bots.
- **Der Rang:** Wer gewonnen hat, ist Erster, auch gemeinsam und auch mit dem Kleeblatt bei weniger Punkten; dahinter
  zählen die Punkte (`raenge()` in `js/spiel.js`). So steht es seit t10 auch im Ergebnis – bis t9 stand nach einem
  Kleeblatt der mit den meisten Punkten oben.
- **Nie doppelt, nie verloren:** Jede Partie hat eine Kennung (am Tisch das Ende des Codes und ihre Nummer). Neuladen
  oder ein zweites Fenster ändert nichts. Und wer den Schluss verpasst, weil sein Handy weg war und der Gastgeber gleich
  die nächste gestartet hat, zählt sie beim Zurückkommen nach: Der Tisch trägt die letzten fünf Ergebnisse mit (`fertig`).
- **Von früher** kommt die Bilanz gegen Bots mit (Spiele und Siege, bis t9 beim Coach gemerkt). Partien am Tisch vor t10
  hat niemand gemerkt.
- 400 Partien liegen einzeln da, ältere wandern in die Summen; es fehlt dann nur ihre Zeile unter „Letzte Partien“.
- „Zurücksetzen“ stellt alles auf null, auf Nachfrage.

Ein Rang ist überall ein **Würfel**: Am Tisch sitzen höchstens sechs. Eine 1 ist ein Sieg und golden umrandet.

Geprüft in `tests/test-statistik.mjs` (Rang, Serien, Rekorde, doppelt, verpasst, alter Stand, lange Listen, kaputte
Ergebnisse vom Tisch), `tests/test-tisch.mjs` (`fertig`), `tests/test-sitzung.mjs` und `tests/test-freunde.mjs`.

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
oder weiter) und nimmt als Wert danach die Tabelle. Was gerade noch im Stapel liegt, kommt seit t11 dazu (nächster
Abschnitt). Zahlen zum Merken und zum Gegenprüfen, mit dem Durchschnitt aller 56 Karten:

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

**Mit mehr als zwei Plätzen** gibt es keine fertige Tabelle. Der Bot („Schwer“) rechnet dann, als spielte er nur gegen
den Stärksten der anderen; schreibt er 6.000 auf oder ist es sein letzter Zug, zählt, wie wahrscheinlich
keiner der Plätze nach ihm seinen Stand noch überholt. Für zwei Plätze kommt dabei exakt die Rechnung des
Solvers heraus (`tests/test-bot.mjs` und `tests/test-stapel.mjs` vergleichen Zahl für Zahl). Mit mehr Plätzen ist er also
sehr gut, nicht beweisbar optimal.

## Der echte Stapel

Tobi, 31.12.2026: „Ja, es soll in jedem Modus ein Stapel leer gespielt werden. Dann müssen wir den Coach halt anpassen“.
Bis t10 kam gegen Bots jede Karte aus allen 56, weil der Coach nur so rechnen konnte. Seit t11 liegt auch dort ein Stapel,
und Coach und „Schwer“ zählen mit. Ein Spiel, das beim Update noch lief, bekommt einen frisch gemischten Stapel und geht
weiter.

**Was das für die Rechnung heißt.** Nach zwanzig Karten können noch neun Stop unter 36 sein oder nur drei. Das zählt in
diesem Zug (lohnt sich noch eine Karte?) und danach, denn der Gegner und man selbst ziehen weiter aus demselben Rest. Eine
Tabelle dafür gibt es nicht: Es sind über 200 Millionen mögliche Reste, jeder mit 28.800 Ständen. So geht es trotzdem
(`js/logik.js`):

- **In diesem Zug** (`stapelRechnung`) kommt die nächste Karte aus dem Rest und die übernächste aus dem Rest ohne sie. Erst
  bei der dritten Karte im selben Zug fehlt von den beiden davor nur eine; das macht keinen Unterschied, den man messen kann.
- **Nach diesem Zug** (`nachZug`) hilft, dass sich die Gewinnchance fast geradlinig mit dem Rest verschiebt: um „Anteil der
  Karte im Rest minus Anteil im vollen Stapel“ mal ihre Wirkung, zusammengezählt über die elf Kartenarten. Die Wirkung hängt
  am Spielstand und daran, wie viele Karten noch kommen, bis neu gemischt wird. `werkzeug/stapel.c` rechnet sie als Ableitung
  rückwärts durch jeden Zug, bis zu 44 Züge weit; `werkzeug/stapel_bauen.py` verpackt die 17 Millionen Werte auf 47 kB
  (`js/stapeldaten.js`).

```
gcc -O3 -march=native -ffast-math -fopenmp -o /tmp/stapel werkzeug/stapel.c -lm
(cd /tmp && ./stapel 44)                                # braucht W2.bin vom Solver, 20 Minuten auf zwei Kernen
python3 werkzeug/stapel_bauen.py /tmp
```

**Wie das geprüft ist:**

- Gegen gespielte Partien, ohne jede Näherung: 80 zufällige Entscheidungen aus Partien mit echtem Stapel, je zwei
  Möglichkeiten, jede vier Millionen Mal zu Ende gespielt (`werkzeug/stapel_probe.c`; das Ergebnis liegt in
  `tests/stapel-gespielt.txt` und läuft bei jedem Test mit). Was die App als Verlust nennt, liegt im Mittel 0,08
  Prozentpunkte daneben, 0,03 davon sind der Zufall der Partien selbst. Ohne Karten zählen wären es 0,37. In 40 Lagen, in
  denen sich beide Rechnungen am stärksten widersprechen, waren es 0,13 statt 0,92.
- An 92.000 Entscheidungen aus 2.500 Partien gegen die unverpackten Tabellen, eine Karte tiefer gerechnet (einmalig, am
  31.12.2026): Die Verluste weichen im Mittel um 0,03 Prozentpunkte ab, in 99 von 100 Fällen um höchstens 0,13. Wer immer tut,
  was die App für das Beste hält, verschenkt je Partie 0,001 Prozentpunkte.
- Der letzte Zug gegen eine zweite Rechnung ohne jede Abkürzung, als Baum über alle Würfe und Stapel; dieselbe Zahl für
  Coach und Bot; jede Chance zwischen 0 und 1 bei jedem Stapel (`tests/test-stapel.mjs`).
- Ganze Partien ab 0 : 0 mit echtem Stapel: Der Erste gewinnt 47,99 % ± 0,03 (die Tabelle sagt 47,94 %). Mit dem Spiel
  und dem Bot der App selbst (`node werkzeug/partien.mjs 4000 stapel`) waren es 48,3 % ± 0,8.

**Was Karten zählen bringt: fast nichts.** In 98,5 von 100 Entscheidungen ist die beste Wahl dieselbe wie ohne Zählen, und
wer es lässt, verschenkt je Partie 0,1 Prozentpunkte Gewinnchance. Die alten Faustregeln gelten also weiter. Je leerer der
Stapel, desto mehr macht es aus: Unter zwanzig Karten bringt es je Entscheidung zehnmal so viel wie am Anfang. Eine Partie zu
zweit braucht im Schnitt 31 Karten.

**Was man davon sieht** (nur mit Coach): Unter den Knöpfen steht, was noch im Stapel liegt (`#stapelzeile`) – er zählt mit,
also soll man es auch können. Die Begründungen nennen, wie viele Stop noch kommen können. War eine Wahl nur wegen des Stapels
falsch, steht das dabei: „Mit allen 56 Karten wäre deine Wahl richtig gewesen.“ Bei den anderen und am Online-Tisch steht
nichts davon, und so bleibt es: Ob die Zeile auch dort stehen soll, hat Tobi am 31.12.2026 mit „Ne“ beantwortet.

**„Gleich gut“** heißt mit Stapel: höchstens 0,1 Prozentpunkte schlechter (bis t10: 0,005). Feiner ist die Rechnung nicht.

**Ohne Stapel** (`stapel: null`) rechnet alles weiter mit dem Durchschnitt. Das braucht nur noch `werkzeug/partien.mjs`, um
die Tabelle nachzuprüfen.

## Bots

Tobi, 30.12.2026: „man soll natürlich auch gegen bots auf verschiedener schwierigkeitsstufe usw spielen können“.
Bis t3 spielte jeder Bot so gut, wie es geht. Jetzt gibt es drei Stufen (`js/bot.js`):

| Stufe | Wie er spielt | Gewinnt gegen Schwer |
|---|---|---|
| **Leicht** | zockt viel zu lange | 24,3 % ± 1,7 |
| **Mittel** | zockt etwas zu lange | 37,5 % ± 1,9 |
| **Schwer** | rechnet auf die Gewinnchance und zählt die Karten mit (siehe „Der Solver“ und „Der echte Stapel“) | 50 % |

Gemessen am 31.12.2026 (t11, mit echtem Stapel) mit je 2.500 Partien zu zweit, wer anfängt, wechselt:
`node werkzeug/stufen.mjs 2500`. In t9 waren es 25,2 % und 38,6 %, bis t8 (als Leicht und Mittel auch die Straße wie der
Solver spielten) 26,4 % und 37,9 % – die Unterschiede liegen im Rauschen. Warum die beiden bei der Straße alle neuen Zahlen
zur Seite legen, steht unter „Feuerwerk und Straße“. Karten zählen sie nicht.

**Warum zocken und nicht würfeln, was kommt?** Ein Bot, der ab und zu Unsinn macht, fühlt sich kaputt an. Leicht
und Mittel spielen darum vernünftig, aber mit einem Fehler, den auch Menschen machen: Sie hören zu spät auf.
Dafür rechnen sie denselben Zug wie der Solver, nur nicht auf die Gewinnchance, sondern auf „Punkte im Zug hoch
g“ – je größer g, desto mehr zählt der große Wurf (Mittel g = 1,8, Leicht g = 3). Andere Werte zum Vergleich,
gegen den reinen Punkteschnitt (g = 1): 0,3 → 45,3 %, 1,3 → 49,8 %, 1,6 → 44,3 %, 1,8 → 41,9 %, 2 → 35,2 %,
3 → 25,9 %, 4 → 17,3 %. Zu vorsichtig zu spielen kostet also fast nichts, zu gierig viel; und der reine
Punkteschnitt ist fast so gut wie der Solver (50,2 % ± 5,7 in 300 Partien) – als „Mittel“ wäre er viel zu stark
gewesen. Am Ziel rechnen alle Stufen richtig: im letzten Zug und sobald Aufhören 6.000 Punkte brächte. Sonst
würfe Leicht gewonnene Spiele weg, und das sähe nach einem Fehler der App aus.

**Allein gegen Bots** (Startseite, „Gegen Bots“): Stufe und ein bis drei Bots wählen, beides merkt sich das
Gerät. Von sich aus steht dort ein Bot auf Mittel, bei Tobi auf Schwer (dagegen rechnet sein Coach). Ein
angefangenes Spiel geht mit seinen Bots weiter, auch wenn inzwischen etwas anderes eingestellt ist; „Neues
Spiel“ sagt vorher, dass das alte verloren geht. Aus dem Menü am Tisch geht dasselbe Blatt auf. Je mehr Bots
mitspielen, desto zügiger würfeln sie (`BOT_EILE`), und **Überspringen** springt über alle bis zum eigenen Zug.

**Am Online-Tisch** kommen neue Bots als Mittel dazu; der Gastgeber stellt jeden einzeln um (Lobby, **Ändern**)
und nimmt ihn dort auch wieder vom Tisch. Alle sehen die Stufe. Würfelt ein Bot für einen Menschen, der gerade
weg ist, spielt er schwer – niemandem soll sein Platz verzockt werden.

**Ältere Fassungen am selben Tisch:** Die Stufe steht als `stufe` am Platz des Bots; das Format des Stands ist
gleich geblieben. Eine App von vor t4 trägt das Feld mit, kennt es aber nicht: Ist sie das Handy des Gastgebers,
würfelt sie für alle Bots wie bisher (schwer). Ein Bot ohne `stufe` spielt schwer.

Geprüft in `tests/test-bot.mjs` (regelgerecht, richtig am Ziel, Leicht deutlich schwächer), `tests/test-tisch.mjs`
(wer die Stufe einstellen darf, Ablösen, Einspringen, alte Stände), `tests/test-sitzung.mjs`,
`tests/test-training.mjs` und `tests/test-online.mjs`.

## Training und Coach

Allein gegen einen Bot (im Code „Training“) kann ein Coach mitrechnen, alles auf dem Handy. Vor dem Ausführen wird
jede Entscheidung bewertet: alle Möglichkeiten mit ihrer Gewinnchance, die beste, der Verlust in Prozentpunkten.
Urteile: „Optimal“, „Gleich gut“ (bis 0,1 Punkte), „Fast optimal“ (unter 0,25), „Nicht optimal“. Dazu eine
Begründung aus der Rechnung (Niete-Risiko, Punkteschnitt, was noch im Stapel liegt, letzter Zug …), der Verlauf aller
Entscheidungen und eine Bilanz.

Den Coach gibt es nur gegen **einen** Bot: Nur für zwei Spieler gibt es die Tabelle. Seit t11 zählt er die Karten mit
(„Der echte Stapel“). Er rechnet immer so, als spielte der Gegner perfekt. Gegen „Schwer“ stimmt das, und nur dann steht auch die
Gewinnchance in der Kopfzeile. Gegen Leicht und Mittel ist sein Urteil weiter ein guter Maßstab (die Fußzeile
sagt, womit er rechnet), die Chance wäre aber zu niedrig und bleibt weg.

**Nur auf Tobis Geräten (seit t3).** Tobi, 30.12.2026: „Lass den Coach nur bei mir einbauen, nicht bei den
anderen.“ Bis t2 hatte jeder den Coach. Jetzt gilt:

- **Tobis Gerät** ist eines, auf dem er in seiner Übersicht „Meine Apps“ angemeldet ist. Die liegt unter
  derselben Herkunft (finanzdienste.github.io) und teilt sich deshalb den Speicher des Browsers mit Tutto:
  Liegt dort `apps.pass.v1`, ist es Tobis Gerät (`beiTobi()` in `js/app.js`). Tutto sieht nur nach, ob der
  Eintrag da ist – der Wert wird nie gelesen, nie verschickt. Meldet er sich in „Meine Apps“ ab, ist der Coach
  beim nächsten Öffnen von Tutto weg; meldet er sich an, ist er da. Das gilt je Browser: Die über Chrome
  installierte App teilt sich den Speicher mit Chrome, nicht mit Samsung Internet.
- **Alle anderen** spielen dasselbe ohne Coach: kein Urteil nach der Entscheidung, keine Gewinnchance in der
  Kopfzeile, kein Verlauf der Entscheidungen, am Ende kein „davon optimal“. Die Bilanz (Partien, Siege) bleibt; seit
  t10 kommt sie aus der Statistik.
  Im Blatt „Gegen Bots“ und in den Regeln fehlen die Sätze über den Coach (`[data-coach]`).
- Das ist ausgeblendet, nicht geheim: Das Repo ist öffentlich, `js/coach.js` und die Tabelle des Solvers
  liegen weiter bei jedem im Vorrat. Wer in seinem Browser den Eintrag von Hand anlegt, hat den Coach auch.
  Für eine Familienrunde reicht das; ein echter Schutz bräuchte eine Anmeldung, und die gibt es hier nicht.

Geprüft in `tests/test-training.mjs` („Alle anderen: gegen Bots ohne Coach“, An- und Abmelden in „Meine Apps“
schaltet um) und `tests/test-offline.mjs` (der Coach rechnet auf Tobis Gerät ohne Netz). Dass der Schlüssel
dort so heißt, prüft `tests/test-apps.mjs` im Repo Apps.

**Nicht in dieser App:** die Erklärungen von Fable aus dem Artifact „Tutto-Trainer“. Die laufen dort über das
Claude-Konto dessen, der zuschaut; eine öffentliche App bräuchte dafür einen API-Schlüssel im Code, und der
gehört nicht in ein öffentliches Repo. Die festen Begründungen des Solvers sind dieselben wie dort.

## Tutorial

Tobi, 30.12.2026: „Und es soll natürlich ein tutorial geben“. Kein Text zum Durchblättern, sondern die erste Runde
am echten Spieltisch, geführt: Oben steht in höchstens drei Zeilen, was zu tun ist, unten sind die Knöpfe wie
immer, und was man antippen soll, pulsiert golden. Alles andere tut in diesem Schritt nichts. So lernt man die
Handgriffe dort, wo man sie danach braucht. Es dauert etwa zwei Minuten, zehn Schritte:

1. Karte ziehen; eine 1 und eine 5 zur Seite, weiterwürfeln; ein Drilling, aufhören: 350 Punkte.
2. Der Bot zieht die Stop-Karte.
3. Zwei 1er, weiterwürfeln – Niete, die Punkte des Zugs sind weg.
4. Der Bot hat eine Niete. Dann alle sechs zur Seite: Tutto, die Karte zählt. Am Ende steht es 1.500 zu 0.

Karten und Würfe stehen fest (`ABLAUF` in `js/tutorial.js`), die Schritte mit ihren Texten auch (`SCHRITTE`).
Gespielt wird mit denselben Regeln wie sonst; der Test rechnet nach, dass jede Zahl in den Texten stimmt.

- **Angeboten** wird es auf der Startseite groß („Neu bei Tutto?“), solange jemand weder Namen noch Spiel hat;
  danach steht es klein als „So geht’s“. **Kenn ich** räumt die große Karte weg.
- **Wer eingeladen ist**, soll zuerst an den Tisch: Dort fragt die Lobby „Neu bei Tutto?“. Das Tutorial läuft dann,
  während der Tisch im Hintergrund weiterläuft (`wartet` in `js/app.js`) – die anderen sehen einen weiter dort
  sitzen. Startet die Partie, holt die App einen mitten aus dem Tutorial an den Tisch („Es geht los!“). Die
  Zurück-Taste führt in die Lobby. Wer einmal eine Partie gespielt hat, wird nicht mehr gefragt.
- **Es ist kein Spiel:** Nichts davon zählt in der Bilanz, ein angefangenes Spiel gegen Bots bleibt liegen, der
  Coach schweigt, und an Tobis Übersicht geht nichts darüber (nur, dass die App offen ist).

Geprüft in `tests/test-tutorial.mjs` (Regeln und Zahlen; jeder Schritt im Browser; falsche Tipps; Abbrechen,
Zurück, Neuladen; 360 × 640 ohne Wischen), aus der Lobby heraus in `tests/test-einladen.mjs`, ohne Netz in
`tests/test-offline.mjs`.

## Was Tobi von der Nutzung sieht

Tobi, 30.12.2026: „Außerdem will ich die Nutzung im Detail unter meine Apps sehen können“. „Meine Apps“ ist seine
Übersicht über alle seine Apps (Repo Finanzdienste/Apps, mit Passwort); seit a17 hat Tutto dort eine Karte.
Bis t2 meldete Tutto nichts. Seit t3 meldet die App in zwei Stufen (`js/melden.js`, SQL: Abschnitt „Nutzung“
in `supabase/tutto.sql`):

**Ohne Namen, von jedem Gerät.** Einmal am Tag, dass Tutto offen war, und jedes beendete Spiel gegen Bots – als
bloße Zahl je Tag (`tutto_zaehlen` → `tutto_tage`). Keine Kennung, kein Name; jede Meldung trägt nur eine
zufällige Nummer, damit nichts doppelt zählt. Die Partien am Online-Tisch zählt der Server selbst (Trigger
`tutto_partie`, wenn der Stand eines Tischs auf „Ende“ geht).

**Mit Namen, nur nach „Okay“.** Wer wann spielt, ist Sache dessen, der spielt. Darum fragt die App jeden
einmal – nicht nur ein Hinweis, sondern eine Frage mit zwei gleich großen Knöpfen, wie in Tobis Sachen-App:

> **Darf Tobi sehen, wie du spielst?** Tobi hat diese App gebaut. Mit deinem Okay sieht er in seiner Übersicht
> mit deinem Namen: wann und wie lange du Tutto offen hast, ob du gegen Bots spielst oder am Tisch sitzt, und
> wie deine Partien ausgehen. – **Okay** / **Lieber nicht**

- Gefragt wird einmal je Gerät, beim Start auf der Startseite oder in der Lobby – nie mitten in einer Partie,
  und bei einer Einladung erst, wenn der Name steht. Wer die App zum allerersten Mal öffnet und noch keinen
  Namen hat, soll erst ankommen: Ihn fragt sie beim zweiten Start oder am Tisch (seit t4; bis dahin geht
  ohnehin nichts mit Namen hinaus, und „Was Tobi sieht“ steht von Anfang an unten). Das Blatt nur zu schließen
  ist keine Antwort: Die App fragt beim nächsten Start wieder.
- Nach „Okay“ meldet das Gerät (`tutto_melden`): wann die App vorn ist und wo man gerade ist – Startseite,
  Lobby, Tisch, Training –, je zwei Minuten und Ort ein Zeitpunkt; dazu Ereignisse: Tisch aufgemacht, an einen
  Tisch gesetzt, Partie gestartet („3 am Tisch, davon 1 Bot“), Partie beendet (eigener Platz, eigene Punkte,
  Runden), Spiel gegen Bots beendet (Ergebnis, Runden, Stufe; gegen mehrere der eigene Platz), als App
  installiert. Dazu Name, Fassung und ob installiert.
- **Nie:** einzelne Würfe oder Entscheidungen, Namen oder Punkte der anderen am Tisch, der Code eines Tischs.
  Die Kennung fürs Melden ist eine eigene zufällige – nicht die, mit der das Handy am Tisch sitzt.
- „Lieber nicht“ meldet nichts mit Namen; nach einem früheren „Okay“ löscht es auch, was schon bei Tobi liegt
  (`tutto_vergessen`).
- **Tobis eigene Geräte** (siehe „Training und Coach“) fragt die App nicht – dort meldet sie immer, und gegen
  einen Bot steht dabei, wie viele Entscheidungen der Coach optimal fand. Hat das Gerät in der App keinen Namen,
  heißt es in der Übersicht „Tobi“.

Ohne Netz bleibt alles auf dem Gerät (`tutto.melden`, höchstens 300 Zeitpunkte, 300 Ereignisse, 60 Zählungen)
und geht beim Ereignis `online`, beim Zurückkommen, mit dem nächsten Zeitpunkt und beim nächsten Start hinaus.
Doppelt kommt nichts an: Der Server nimmt je Gerät, zwei Minuten und Ort eine Zeile, und jedes Ereignis und
jede Zählung hat eine zufällige Nummer. Auch ein „Lieber nicht“ ohne Netz wird vorgemerkt.

Die Freundesliste (seit t10) ist davon getrennt: andere Kennung, andere Tabellen, und Tobi sieht darin nur, was jeder
Freund sieht. Weil er dort auch ohne „Okay“ Siege sieht, wenn man ihn hinzufügt, steht das im Blatt mit der Frage.

Gemeldet wird nur von echten Geräten: an der Live-Adresse und nicht aus einem ferngesteuerten Browser
(`echt()`); ein Entwicklerrechner und die Tests melden nichts, außer ein Test schaltet es ein.

Auf dem Server: fünf Tabellen (`tutto_geraet`, `tutto_nutzung`, `tutto_tun`, `tutto_tage`, `tutto_gezaehlt`),
alle ohne Zugriff von außen; hinein geht es nur über `tutto_melden`, `tutto_vergessen` und `tutto_zaehlen`,
gelesen wird nur über `apps_uebersicht(pass)` aus dem Repo Apps. Grenzen: 300 Zeiten und 300 Ereignisse je
Aufruf, nur aus den letzten 30 Tagen; höchstens 300 Geräte, 40 neue am Tag. Zeiten und Ereignisse fallen nach
120 Tagen weg, ebenso ein Gerät, das so lange still war; die Zahlen je Tag bleiben (eine Zeile je Tag, ohne
Namen). Der Trigger am Tisch fängt jeden eigenen Fehler ab – das Zählen kann keinen Zug kaputt machen.

Geprüft in `tests/test-melden.mjs` (Browser gegen das echte SQL: Tobis Gerät ohne Frage; Kim wird einmal
gefragt, Schließen ist keine Antwort, „Lieber nicht“, „Okay“; eine Partie am Tisch mit nur den eigenen
Ergebnissen; Neuladen ohne Doppeltes; ohne Netz vorgemerkt; verlorene Antwort; Löschen ohne Netz vorgemerkt;
keine Frage mitten im Spiel; Zeitpunkte nur, solange die App vorn ist; nichts von einem Entwicklerrechner),
in `tests/test-sql.mjs` (Grenzen, Rechte, Trigger, doppelte Nummern) und in `tests/test-offline.mjs`.

## Als App aufs Handy

Tobi, 30.12.2026: „Wenn man einmal nen Namen ausgewählt hat soll sich die app den natürlich merken. Also es
soll Sone richtige app sein die man sich aufs Handy lädt und so“.

**Der Name.** Wird beim ersten Tippen auf dem Handy gespeichert (`tutto.ich`, zusammen mit der Kennung des
Handys) und bleibt. Die Startseite zeigt ihn danach als Zeile „Du spielst als Tobi“ mit **Ändern** statt als
Feld – so sieht man, dass er gemerkt ist. Wer sich am Tisch umbenennt, ändert auch den gemerkten Namen. Eine
Einladung führt mit gemerktem Namen ohne Frage an den Tisch – auch nicht für den Augenblick, in dem die Lobby
schon steht und der eigene Platz noch zum Server unterwegs ist (in t1 blitzte dort kurz „Setz dich dazu“ auf;
jetzt steht „Einen Moment, du setzt dich an den Tisch.“). Die App bittet den Browser, ihren Speicher nicht
von sich aus zu leeren (`navigator.storage.persist()`; Firefox würde dafür nachfragen und wird ausgelassen).

Wo der Name trotzdem weg sein kann – das liegt am Gerät, nicht an der App:

- Er gilt pro Handy und pro Browser. Auf Android teilen sich Chrome und die aus Chrome installierte App
  denselben Speicher ([web.dev: WebAPKs](https://web.dev/articles/webapks)); wer die Seite in Samsung Internet
  öffnet und in Chrome installiert, tippt ihn einmal neu.
- Auf dem iPhone hat die installierte App einen eigenen Speicher: Sie fragt einmal neu. Safari allein löscht
  den Speicher einer Seite, mit der man sieben Tage Safari-Nutzung lang nichts gemacht hat; auf den
  Home-Bildschirm gelegte Web-Apps haben ihren eigenen Zähler und sind davon praktisch ausgenommen
  ([WebKit: Full Third-Party Cookie Blocking and More](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/)).
  Das sagt die Anleitung fürs iPhone in zwei Sätzen.
- Der Speicher gehört zur Adresse `finanzdienste.github.io` und damit allen Apps dort gemeinsam: „Websitedaten
  löschen“ für eine davon löscht auch Namen und Tisch von Tutto.

**Installieren.** Tutto bleibt eine Web-App – wie Freizeit und Boxenstopp, so hat Tobi es beim Aufsetzen
gewählt –, verhält sich nach dem Installieren aber wie eine App: eigenes Symbol, eigenes Fenster ohne
Browserleiste, startet ohne Netz. Auf Android macht Chrome daraus ein richtiges Paket (WebAPK), das in der
App-Übersicht und in den Einstellungen des Handys steht ([web.dev: WebAPKs](https://web.dev/articles/webapks)).

- Startseite, solange die Seite im Browser läuft: oben das Band **Tutto als App** mit **Installieren** und
  einem Kreuz für „Später“. Nach „Später“ bleibt unten der Textknopf „Als App installieren“. Wer mit einer
  Einladung kommt und noch keinen Namen hat, sieht erst nur den Textknopf. Die Lobby hat denselben Textknopf.
- Kann der Browser selbst installieren (Chrome, Samsung Internet), öffnet der Knopf dessen Dialog. Chrome gibt
  ihn erst frei, wenn man die Seite einmal angetippt und 30 Sekunden offen hatte
  ([web.dev: Install criteria](https://web.dev/articles/install-criteria)). Bis dahin, und überall sonst,
  zeigt ein Blatt die Schritte: Android (Chrome-Menü, Samsung Internet) oder iPhone (Safari → Teilen → „Zum
  Home-Bildschirm“), je nach Gerät. Meldet sich der Browser, während das Blatt offen ist, bekommt es den Knopf
  „Jetzt installieren“.
- Der Dialog von Chrome auf Android zeigt Beschreibung und fünf Bilder der App
  ([web.dev: Richer Install UI](https://web.dev/articles/web-apps/richer-install-ui)): `description` und
  `screenshots` im Manifest, die Bilder liegen in `bilder/` (720 × 1480) und kommen aus
  `node werkzeug/bilder.mjs`. Sie liegen nicht im Vorrat des Service Workers – nur der Browser holt sie, beim
  Installieren.
- Läuft die Seite als App (`display-mode: standalone`), ist vom Installieren nichts zu sehen. Ist sie
  installiert und geht trotzdem im Browser auf, auch nicht: `tutto.app` merkt sich `installiert`
  (Ereignis `appinstalled`, angenommener Dialog oder ein Start als App) oder `spaeter`. Bietet der Browser das
  Installieren wieder an, ist die App entfernt worden – dann gilt das Angebot wieder.
- Langer Druck auf das App-Symbol zeigt den Kurzbefehl **Gegen Bots** (`shortcuts` im Manifest, Adresse
  `…/#training`): Ein angefangenes Spiel geht weiter, sonst beginnt eins mit der gemerkten Stufe.
- Kleinigkeiten, die eine App von einer Seite unterscheiden: kein Zoom beim schnellen Doppeltipp, Knöpfe und
  Würfel lassen sich nicht markieren; die Leiste des Handys nimmt die Farbe der Seite an; Blätter lassen sich
  am Kopf nach unten wegziehen, und die Zurück-Taste von Android schließt erst das Blatt (`CloseWatcher`, Chrome
  ab 126, Samsung Internet ab 28 – anderswo schließt das Kreuz).
- Neue Fassungen: Holt sich der Service Worker nach dem Start, dann lädt sich die App einmal neu (siehe „Ohne
  Netz“). Was im Manifest steht (Name, Symbol, Kurzbefehl), übernimmt Chrome für ein installiertes Paket erst
  später – es sieht höchstens alle 24 Stunden nach und tauscht das Paket, wenn die App zu ist und das Handy am
  Strom und im WLAN hängt ([web.dev: Manifest updates](https://web.dev/articles/manifest-updates)).

Einladungen: Auf Android öffnen Links in den Ordner der App die installierte App, wenn sie aus Chrome
installiert wurde ([web.dev: WebAPKs](https://web.dev/articles/webapks)); auf dem iPhone öffnen sie nach
allem, was sich dazu findet, weiter Safari (die Anleitung sagt „meist“). Für Android verspricht die App dazu
nichts – in beiden Fällen kommt man an den Tisch.

Nicht im Play Store. Das ginge (die Web-App in eine Android-Hülle gepackt), kostet einmalig 25 US-Dollar für
das Entwicklerkonto und verlangt bei einem neuen privaten Konto vorher einen geschlossenen Test mit zwölf
Leuten über 14 Tage
([Google Play: Testanforderungen](https://support.google.com/googleplay/android-developer/answer/14151465),
[Registrierung](https://support.google.com/googleplay/android-developer/answer/6112435)). iPhones hätten davon
nichts. Entscheidet Tobi.

Geprüft in `tests/test-start.mjs` (Name, Einladungen, Band, Blatt, nachgestellter Dialog des Browsers, als App,
Kurzbefehl), `tests/test-app.mjs` (Manifest: installierbar, Bilder, Kurzbefehl) und `tests/test-offline.mjs`
(Name, Anleitung und Kurzbefehl ohne Netz). Nicht prüfbar ohne echtes Handy: der Dialog von Chrome selbst, das
installierte Paket, das iPhone.

## Ohne Netz

- Die App liegt im Vorrat von `sw.js` (Seite, Module, Schriften, Symbole) und geht immer von dort auf – ohne Netz,
  und bei schlechtem Netz genauso schnell. Das Spiel gegen Bots (alle Stufen) und das Tutorial laufen ohne Netz
  ganz normal.
- **Eine neue Fassung** holt der Browser von selbst, nachdem die App aufgegangen ist: Der neue Worker füllt seinen
  Vorrat, übernimmt, und die App lädt sich einmal neu – sie kommt dort wieder an, wo man war. Man sieht also ein
  paar Sekunden lang die alte Fassung, dann die neue, nie eine Mischung. In den Vorrat kommt nur eine vollständige
  Auslieferung: Tragen Seite und Code nicht dieselbe Fassung wie der Worker, bleibt der alte.
- Der Online-Tisch braucht Netz. Ohne sagt die Startseite das in einem Satz; am Tisch steht oben „Keine
  Verbindung. Ich versuche es weiter.“, und die angefangene Aktion geht von selbst hinaus, sobald Netz da ist.
  Eine Einladung, die ohne Netz aufgeht, wird vorgemerkt (siehe „Freunde einladen“).
- Schriften liegen in `schrift/` (Bricolage Grotesque und Atkinson Hyperlegible, beide SIL Open Font License,
  Lizenztexte daneben). Die App fragt außer dem eigenen Server und dem der Tische niemanden.

- Was die App an Tobis Übersicht meldet, bleibt ohne Netz auf dem Gerät und geht von selbst nach (siehe „Was
  Tobi von der Nutzung sieht“).
- Die Statistik zählt auf dem Handy, ganz ohne Netz. Die Freundesliste zeigt den letzten Stand, und was man dort tippt,
  geht später hinaus (siehe „Freundesliste“).

**Der Fehler von t4** (30.12.2026, nach etwa 45 Minuten behoben): Bis t5 kam die Seite „erst vom Netz“, der Code aber
aus dem Vorrat. Beim ersten Öffnen nach einem Update lief so die neue Seite mit dem alten Code. Solange nur etwas
dazukam, fiel das nicht auf; t4 nahm aber Knöpfe weg, die der alte Code suchte – die Startseite war tot, bis man
die App ein zweites Mal öffnete. Gefunden mit einem Browser, der t3 schon im Vorrat hatte; die übliche Live-Prüfung
mit frischen Browsern merkt so etwas nicht. Behoben in t6 auf beiden Seiten: Der neue Worker liefert Seite und Code
aus einem Guss, und für Geräte, die noch einen Worker bis t5 haben, sieht index.html ganz oben nach. Liegt dort noch
der Vorrat einer älteren Fassung, zeigt sie deren Seite, bis der neue Worker übernimmt.

**Nachgezogen in t7** (30.12.2026): Beim Übertragen auf Meine Apps, Workout, Mahlzeit, Schilddrüse, Boxenstopp,
Freizeit und Body Check (Tobi: „Jo“ auf den Vorschlag) kamen vier Absicherungen dazu, die t6 noch fehlten. Läuft eine
Fassung gar nicht an, lädt die Seite von selbst neu, sobald die nächste da ist. Antwortet der Speicher des Browsers
nicht, startet die App nach zwei Sekunden trotzdem. Neu geladen wird einmal je Fassung statt einmal je Sitzung – die
installierte App bleibt tagelang dieselbe Sitzung. Und der Worker liest jede Datei gleich ganz, sonst richtet er sich
bei einem Server ohne Haltbarkeit über HTTP/1.1 nie ein (GitHub Pages ist nicht so einer).

**t8**, eine Stunde später: Ein weggeräumter Vorrat füllt sich auch dann wieder, wenn ihn eine Anfrage, die gerade
unterwegs war, leer wieder angelegt hat. Bis t7 sah der Worker nur nach, ob es ihn gibt.

**t9** (31.12.2026): Der neue Worker bittet nach zwei Sekunden ein zweites Mal ums Übernehmen. Hat der alte in dem
Moment noch zu tun, überhört Chrome die erste Bitte manchmal und lässt den neuen fünf Minuten warten (an „Frag mal“
gemessen: bei 6 von 30 Updates; mit der zweiten Bitte bei keinem).

**t10** (31.12.2026): Steht der Cursor gerade in einem Feld, lädt sich die App erst neu, wenn man es verlässt. Sonst traf
es jemanden, der zu einer Einladung seinen Namen eintippt: halber Name, und die Einladung war weg.

Geprüft in `tests/test-offline.mjs` (Server wirklich abgeschaltet) und `tests/test-update.mjs` (Updates mit echtem
Service Worker: von einer Fassung bis t5, auf die nächste, halb ausgeliefert, weggeräumter Vorrat, ohne Netz, eine
Fassung, die nicht anläuft, zwei Fassungen in der offenen App, mitten im Tippen).

## Tests

`node tests/lauf.mjs` (alles, gut vier Minuten) und `npm run lint`. Jeder Test ist ein eigenes Programm.

| Test | Was er prüft |
|---|---|
| `test-logik` | Auswahlen, Wahrscheinlichkeiten, Zug-Rechnung, Tabelle, Stichprobe der Vergleichsfälle |
| `test-spiel` | jede Karte, Plus/Minus und Ende mit mehreren Plätzen, Stapel, Bilder, 200 Zufallspartien |
| `test-bot` | zu zweit gleich dem Solver; Partien mit zwei bis sechs Bots; klare Lagen mit mehreren Plätzen; Leicht und Mittel: regelgerecht, richtig am Ziel, schwächer; Straße: wer was zur Seite legt |
| `test-stapel` | der echte Stapel: der letzte Zug gegen eine zweite Rechnung, Verluste gegen Millionen gespielter Partien, Coach und Bot gleich, was der Coach dazu sagt |
| `test-tisch` | Bots mit Stufen: wer sie einstellen darf, Ablösen und Einspringen, Tische aus älteren Fassungen, ein bis drei Bots allein; Feuerwerk von Mensch und Bot; die letzten fünf Ergebnisse |
| `test-statistik` | zählt jede Partie genau einmal: Rang, Serien, Rekorde, gegen wen; verpasster Schluss, alter Stand, lange Listen |
| `test-sql` | `supabase/tutto.sql` in einem echten Postgres (PGlite): Versionen, Bilder, Grenzen, Rechte; Nutzung: Melden, Vergessen, Zählen, Trigger, nichts doppelt |
| `test-sql-freunde` | die Freundesliste auf dem Server: wer was sieht, ein Nein bleibt unter sich, Link, Einladungen, fremde Eingaben, Grenzen, Löschen |
| `test-sitzung` | mehrere Handys ohne Browser gegen das echte SQL: ganze Partien, verlorene Antworten, Gastgeber fällt aus, jemand geht, jemand steigt ein, Tisch weg, neuere Fassung; ohne Server: ein und drei Bots, alte Spielstände, Tutorial |
| `test-app` | Vorrat des Service Workers vollständig, alle Elemente da, Manifest installierbar (Bilder, Kurzbefehl), nichts von fremden Servern, keine Schlüssel |
| `test-start` | der Name bleibt (Neuladen, neues Fenster, Umbenennen, zweite Einladung ohne Frage); Installieren: Band, „Später“, Schritte je Gerät, nachgestellter Dialog des Browsers, als App nichts davon; „Neu bei Tutto?“, der Becher, Kurzbefehl |
| `test-einladen` | was per WhatsApp hinausgeht und dass ein Freund damit am Tisch landet; Teilen, Kopieren, Einladung ohne Netz; Tutorial beim Warten in der Lobby |
| `test-tutorial` | Karten, Würfe und Texte passen zu den Regeln; alle Schritte im Browser, nur das Verlangte geht; Abbrechen, Zurück, Neuladen, wenig Höhe |
| `test-training` | gegen Bots im Browser mit vorgegebenen Karten und Würfen: Stufen, ein bis drei Bots, Weiterspielen, Überspringen; auf Tobis Gerät sagt der Coach, was der Solver sagt; alle anderen spielen ohne Coach |
| `test-feuerwerk` | Feuerwerk von Hand, allein und am Tisch; die Erklärung bei der Straße; schmale Handys: Die Würfel verdecken nichts |
| `test-melden` | was an Tobis Übersicht geht: die Frage, „Okay“ und „Lieber nicht“, eine Partie am Tisch, Spiele gegen Bots, ohne Netz, verlorene Antwort, nichts doppelt, nichts von Testgeräten |
| `test-freunde` | mehrere Handys im Browser: Freundeslink, Frage nach der Partie, Ja und Nein, Rangliste, einladen mit einem Tipp, ohne Netz, verlorene Antworten, jede Partie zählt auf jedem Handy einmal, Löschen, schmale Handys |
| `test-online` | vier Handys im Browser: Einladung, Lobby, Bots und ihre Stufe, Partie, jemand ist weg, Einsteigen, Ergebnis, nochmal, Verlassen |
| `test-update` | eine neue Fassung auf Geräten, die schon eine haben: nie zwei gemischt, kein Fehler, Name und Stand bleiben |
| `test-offline` | App, Tutorial, Bots in jeder Stufe und Coach ohne Server; Link kopieren; gemerkter Name, Anleitung zum Installieren und Kurzbefehl ohne Netz; Meldungen bleiben auf dem Gerät |

Die Browsertests laufen am Handyformat 360 × 740 und prüfen, dass nichts über den Rand ragt.

## Veröffentlichen

1. Tests und Linter grün.
2. Hat sich eine Datei aus `SHELL` geändert: `VERSION` in `sw.js`, `FASSUNG` in `js/app.js` und `TUTTO.fassung` oben
   in `index.html` hochzählen (`test-app` vergleicht alle drei).
3. Sieht die App deutlich anders aus: `node werkzeug/bilder.mjs` (Bilder für den Installieren-Dialog).
4. Push auf `main`; GitHub Pages liefert aus. Live prüfen: `sw.js` laden und `VERSION` vergleichen.
5. Hat sich `supabase/tutto.sql` geändert: über den Supabase-Connector als Migration einspielen (nach grünem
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

Stand 30.12.2026 (Fassung t2, „Als App aufs Handy“):

- An der Live-Adresse mit zwei Handys im Browser (360 × 740, als Chrome auf Android): Fassung t2, Vorrat
  `tutto-t2` mit 24 Dateien; Band „Tutto als App“ und die Android-Schritte; Name nach dem Neuladen als
  „Du spielst als Tobi“; erste Einladung fragt einmal nach dem Namen, die zweite führt ohne Frage an den Tisch
  (auch nicht für einen Augenblick); Neuladen in der Lobby behält den Platz; `…/#training` startet das
  Training; „Später“ lässt nur den Textknopf. 20 Punkte geprüft, 21 Aufrufe an den Server, keiner gescheitert,
  kein Fehler in der Seite, gefragt wurden nur github.io und der Server der Tische. Zwei Probetische bleiben
  auf dem Server liegen (er räumt sie nach 30 Tagen ohne Änderung weg).
- Chromium selbst gefragt (eigenes Profil, kein privates Fenster; `Page.getAppManifest` und
  `Page.getInstallabilityErrors`): Manifest ohne Fehler, keine Einwände gegen das Installieren, die vier Bilder
  und der Kurzbefehl werden gelesen. Der Browser meldet sich mit `beforeinstallprompt`, und der Knopf
  **Installieren** stellt daraufhin die Frage des Browsers (einmal, ohne Fehler) statt das Blatt zu zeigen.
- Weiter nicht geprüft, weil es ein echtes Handy braucht: wie der Dialog von Chrome auf Android aussieht, das
  installierte Paket (Symbol, Kurzbefehl, Einladung öffnet die App), Samsung Internet und das iPhone.

Stand 30.12.2026 (Fassung t3, Coach nur bei Tobi und „Was Tobi von der Nutzung sieht“):

- Nur der Abschnitt „Nutzung“ als Migration `tutto_nutzung` eingespielt (die Funktionen der Tische blieben
  unberührt, falls gerade jemand spielt). Vorher in PGlite geprobt: der Stand von t2 plus nur dieser Abschnitt
  ergibt dasselbe wie die ganze neue Datei. Auf dem Server haben die vier neuen Funktionen dieselben Prüfsummen
  wie in der Datei, die sieben alten sind unverändert; ausführen darf nur `anon` die drei neuen Aufrufe, an die
  fünf Tabellen kommt keine Rolle, der Trigger lässt sich von außen nicht aufrufen.
- Die Sicherheitshinweise von Supabase nennen Tutto weiter nur an den zwei gewollten Stellen: „RLS Enabled No
  Policy“ (jetzt sieben Tabellen) und „Public Can Execute SECURITY DEFINER Function“ (jetzt sechs Funktionen).
- An der Live-Adresse wie ein echtes Gerät (360 × 740, kein Testschalter, `navigator.webdriver` aus), zwei
  eigene Browserprofile. **Fremdes Gerät:** Fassung t3, Vorrat `tutto-t3` mit 25 Dateien; die App fragt von
  selbst, zwei gleich große Knöpfe; vor einer Antwort geht nur eine Zählung „offen“ hinaus (Nummer, Tag, Art –
  sonst nichts); nach „Lieber nicht“ nichts mit Namen, Startseite und Training ohne Coach; nach „Okay“ kommen
  Name, Fassung und Zeitpunkte für Startseite und Training an; beim nächsten Öffnen keine zweite Frage; „Lieber
  nicht“ löscht – in der Datenbank nachgesehen: Das Gerät war da und danach weg. **Tobis Gerät** (Zeichen im
  Speicher): keine Frage, Coach-Kasten und Gewinnchance im Training, meldet mit Namen. 40 Punkte geprüft,
  jeder Aufruf angenommen, kein Fehler in der Seite, gefragt wurden nur github.io und der Server der Tische.
- Ein Probetisch auf dem echten Server von „Lobby“ über „Spiel“ auf „Ende“ (und noch einmal „Ende“): alle
  Züge angenommen, gezählt wurde genau eine Partie.
- Danach aufgeräumt: beide Probegeräte über `tutto_vergessen`, ihre zwei Zählungen, die gezählte Partie und
  der Probetisch – die Tabellen der Nutzung waren wieder leer.
- Nicht geprüft: ein echtes Handy, und die Karte in „Meine Apps“ mit echten Daten – dafür braucht es Tobis
  Passwort (dort geprüft: die ausgelieferte Seite mit erfundenen Zahlen, siehe README im Repo Apps).

Stand 30.12.2026 (Fassungen t4 bis t6: Freunde einladen, Bots in drei Stufen, Tutorial, Gestaltung):

- Am Server der Tische hat sich nichts geändert, keine Migration.
- t5 an der Live-Adresse mit zwei Handys im Browser (360 × 740, ohne Testschalter, mit aller Bewegung): Vorrat mit 26
  Dateien; Becher; Nachricht für WhatsApp von der Startseite und vom Tisch; Tutorial ganz durch bis 1.500 : 0; gegen
  zwei Bots auf Leicht; „Tisch aufmachen und einladen“; Kim kommt über den Link, übt in der Lobby und wird beim Start an
  den Tisch geholt; ein Bot auf Leicht; zwei Runden zu dritt, beide sehen denselben Stand; Verlassen. 21 Punkte, 87
  Aufrufe an den Server, keiner gescheitert, kein Fehler, gefragt wurden nur github.io und der Server der Tische.
- t6 an der Live-Adresse mit zwei Browserprofilen, die seit der Prüfung von t3 dessen Vorrat hatten (ein fremdes
  Gerät und eines mit Tobis Zeichen): erst t3, dann von selbst t6, kein Fehler, Name noch da, der alte Vorrat weg;
  der Coach nur auf dem Gerät mit Tobis Zeichen. Dasselbe lokal mit den echten Dateien von t1, t3 und t5.
- Danach der ganze Durchgang noch einmal mit t6: 21 Punkte, 102 Aufrufe, kein Fehler.
- Diese Browser geben sich als ferngesteuert zu erkennen, darum hat die App dabei nichts an Tobis Übersicht gemeldet.
  Eine der Probepartien war nach einer Runde vorbei (Kleeblatt, in der Datenbank nachgesehen) und zählte deshalb als
  beendete Partie; der Zähler des Tages ist um diese eine zurückgesetzt. Fünf Probetische bleiben liegen, der Server
  räumt sie nach 30 Tagen ohne Änderung weg.
- Nicht geprüft, weil es ein echtes Handy braucht: WhatsApp selbst, das Teilen-Menü, Vibrieren, Zurück-Taste und
  Safari auf dem iPhone.

Stand 31.12.2026 (Fassung t9: Feuerwerk von Hand, Straße):

- Am Server hat sich nichts geändert. An der Live-Adresse mit einem Browser, der t8 im Vorrat hatte: erst t8, nach vier
  Sekunden von selbst t9, kein Fehler; beim nächsten Öffnen gleich t9. Danach ein Feuerwerk mit vorgegebenen Würfen von
  Hand gespielt und die Straße eines Bots auf Schwer mit ihrer Erklärung gesehen.

Stand 31.12.2026 (Fassung t10: Freundesliste und Statistik):

- Nur der Abschnitt „Freunde“ als Migration `tutto_freunde` eingespielt. Vorher in PGlite geprobt: der Stand von t9 plus
  dieser Abschnitt ergibt dasselbe wie die ganze Datei. Auf dem Server verglichen: 20 Funktionen und 10 Tabellen mit
  Prüfsummen, Rechten, Spalten und Indizes wie in der Datei. Die Sicherheitshinweise von Supabase nennen Tutto weiter nur an
  den zwei gewollten Stellen (jetzt zehn Tabellen, zehn Funktionen).
- An der Live-Adresse mit zwei Browserprofilen und dem echten Server: t9, nach gut vier Sekunden von selbst t10; die alte
  Bilanz ist da (3 Siege in 7 Partien); Freundeslink, „Ja“, Einladung an den Tisch mit einem Tipp, zwei Runden mit gleichem
  Stand, Freundesliste auf beiden gelöscht. 13 Punkte geprüft, kein Aufruf gescheitert, kein Fehler in der Seite, gefragt
  wurden nur github.io und der Server der Tische.
- Danach lagen auf dem Server weder Profile noch Paare noch Einladungen. Ein Probetisch bleibt liegen, der Server räumt ihn
  nach 30 Tagen ohne Änderung weg.

Stand 31.12.2026 (Fassung t11: überall ein echter Stapel, der Coach zählt mit):

- Am Server hat sich nichts geändert. An der Live-Adresse mit einem Browser, der t10 und ein angefangenes Spiel gegen den
  Bot hatte: erst t10, nach drei bis fünf Sekunden von selbst t11, kein Fehler. Das Spiel ging mit 300 : 1.200 in Runde 3
  weiter, mit 56 Karten im Stapel. Nach 14 Entscheidungen lagen noch 32 darin, und die Zeile unter den Knöpfen passte jedes
  Mal zum Stand. Ohne Netz neu geladen: Der Coach urteilt weiter, die neuen Tabellen kommen aus dem Vorrat (30 Dateien).
  Beim nächsten Öffnen gleich t11. Ohne Tobis Zeichen weder Coach noch Stapelzeile.
- Unter sechsfach gebremster Rechenleistung dauert eine Bewertung 30 bis 50 Millisekunden, so lange wie vorher.

## Gestaltung

Tobi, 30.12.2026: „alles soll so richtig smooth und gut durchdesigned sein“. Seit t4 gilt „Spieltisch“ für die ganze
App (`css/tutto.css`, Kommentar oben):

- **Alles, was man anfasst, hat unten eine Kante** – Würfel, Karten, Knöpfe, Kacheln. Ein Druck schiebt es auf den
  Tisch. Das ist die eine Idee, aus der der Rest kommt.
- **Die eine laute Fläche ist der Filz**, tiefblau. Nur auf ihm liegen Würfel und Karten: am Spieltisch in der
  Mitte, auf der Startseite oben, in den Regeln bei „Was zählt“. Alles andere bleibt ruhig.
- **Gold heißt überall „ausgewählt“ oder „hier geht es weiter“** (gewählte Würfel, Tutorial, Tutto).
- Schrift: Bricolage Grotesque für Zahlen und Überschriften, Atkinson Hyperlegible zum Lesen. Hell und dunkel folgen
  dem Gerät. Sechs Platzfarben als Erkennungspunkte neben den Namen, nie die einzige Auskunft.
- **Startseite:** Statt eines Logos liegen oben sechs echte Würfel. Antippen würfelt, und die Zeile darunter sagt,
  was in diesem Wurf zählt – mit derselben Rechnung wie am Tisch.
- **Am Tisch** zeigt „Zur Seite“ sechs Plätze (alle voll = Tutto), Würfel, die nicht zählen, liegen blasser da, und
  die Würfel sind so groß, wie der Filz es zulässt (`data-gross`, vier Größen; ein `ResizeObserver` misst, weil
  eine Größenabfrage auf die Höhe in CSS hier nicht griff). Bei 360 Pixeln Breite passt ein Spiel gegen einen Bot
  ab 560 Höhe ohne Wischen auf den Bildschirm, gegen drei ab 620, das Tutorial ab 640.
- Bots heißen Blechi, Schraube, Funke, Zahnrad und Robo, damit sie niemand für ein Familienmitglied hält.
- **Ein Rang ist ein Würfel** (Freundesliste, Statistik): eins bis sechs Augen für Platz eins bis sechs, die Siege golden
  umrandet wie die ausgewählten Würfel am Tisch. Die eigene Bilanz liegt auf dem Filz. Wer gerade da ist, hat einen
  grünen Punkt am Kopf, und daneben steht es auch.

**Bewegung antwortet auf etwas**, sie schmückt nicht: Würfel rollen und landen, was zur Seite kommt, fliegt dorthin,
Punkte zählen hoch, Karten drehen sich um, Tutto und Niete bekommen einen Stempel, wer gewinnt, auf den regnet es
Würfel. Seiten kommen von rechts, wenn es an den Tisch geht, und von links zurück; Blätter gleiten von unten. Dazu
ein kurzes Vibrieren (abstellbar). Regeln dafür:

- Nichts davon hält den Ablauf auf oder schluckt einen Tipp (deshalb keine View Transitions: Die legen sich über
  die Seite und fangen Tipps ab, solange sie laufen).
- Wer Bewegung am Gerät abgestellt hat, bekommt keine (`ruhig()` in `js/dom.js`, `prefers-reduced-motion`); in den
  Tests ist sie auch aus.
- `html` schneidet seitlich ab, damit eine hereingleitende Seite das Fenster nicht für einen Augenblick breiter
  macht.

Nachgemessen am 30.12.2026 in Chromium mit sechsfach gebremstem Prozessor: Median 17 ms von Bild zu Bild bei jedem
Handgriff (60 Bilder je Sekunde), einzelne längere Aufgaben bis 0,25 s direkt nach einem Tipp.

## Bewusst nicht gebaut

- Ein Handy, das reihum geht (Tobi wollte: jeder am eigenen).
- Hausregeln, auch nicht zum Einschalten (Tobi, 31.12.2026: „wir wollen nach den offiziellen Regeln spielen“).
- Bots, die ab und zu absichtlich Unsinn machen (siehe „Bots“), und die Wahl der Stufe mitten in einer Partie.
- Zugriff aufs Adressbuch zum Einladen: Die Kontakte sucht man in WhatsApp aus, die App sieht sie nie.
- Das Tutorial für jede einzelne Karte: Es zeigt Bonus und Stop, den Rest erklärt „Regeln und Karten“ mit Bildern.
- Coach am Online-Tisch (mit mehr als zwei Spielern gibt es keine Tabelle, siehe „Der Solver“).
- Was noch im Stapel liegt, für alle anzeigen – bei den anderen und am Online-Tisch (Tobi, 31.12.2026: „Ne“). Wer mitzählen
  will, muss es wie am echten Tisch selbst tun.
- Der Coach für alle (Tobi wollte ihn nur bei sich) – und ein echter Schutz davor, ihn sich selbst
  freizuschalten (bräuchte eine Anmeldung).
- Mitschreiben einzelner Würfe und Entscheidungen der Mitspieler, und Namen in Tobis Übersicht ohne das „Okay“
  dessen, der spielt.
- Töne und Mitteilungen aufs gesperrte Handy – auch nicht, wenn ein Freund einlädt: Die Einladung sieht, wer Tutto offen
  hat oder bald öffnet.
- Freunde nach Namen suchen, eine Rangliste aller Spieler, Nachrichten unter Freunden. Man findet sich über den Link oder
  am Tisch.
- Eine App im Play Store oder App Store (siehe „Als App aufs Handy“) – Tutto wird aus dem Browser installiert.
- Name, Freundesliste und Statistik auf einem Konto statt auf dem Handy: Es gibt keine Anmeldung, also merkt sich jedes
  Gerät alles selbst. Auf einem neuen Handy fängt man von vorn an.
- Schutz gegen Schummeln am eigenen Tisch (siehe „Online-Tisch“).
