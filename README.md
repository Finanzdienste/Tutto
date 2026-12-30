# Tutto

Das Würfel- und Kartenspiel Tutto als App fürs Handy: zusammen spielen, jeder am eigenen Gerät, und ein
Training gegen den Bot. Auf Tobis eigenen Geräten rechnet dabei ein Coach jede Entscheidung nach.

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

## So spielt die Familie

1. Tobi öffnet die App, trägt seinen Namen ein und tippt **Tisch aufmachen**.
2. **Einladen** öffnet das Teilen-Menü des Handys: Der Link geht zum Beispiel in die Familiengruppe.
3. Wer den Link antippt, landet in der App, gibt einmal seinen Namen ein und sitzt am Tisch. Der Name wird auf
   dem Handy gemerkt: Bei der nächsten Einladung geht es ohne Frage direkt an den Tisch.
   Einmal fragt die App jeden außer Tobi: „Darf Tobi sehen, wie du spielst?“ – „Okay“ oder „Lieber nicht“,
   beides ist in Ordnung und lässt sich auf der Startseite unter „Was Tobi sieht“ ändern.
4. Der Gastgeber setzt, wenn er will, Bots dazu und tippt **Spiel starten**.
5. Wer dran ist, tippt **Karte ziehen**, dann die Würfel, die zur Seite sollen, und entscheidet. Alle anderen
   sehen denselben Ablauf auf ihrem Handy.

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
| `js/app.js` | Startseite, Lobby, Wechsel der Ansichten, Speicher des Handys, Service Worker; erkennt Tobis Geräte (`beiTobi`), stellt die Frage „Darf Tobi sehen, wie du spielst?“ |
| `js/spieltisch.js` | zeigt eine Partie: spielt die „Bilder“ ab, nimmt die eigenen Züge an, im Training – auf Tobis Geräten – der Coach |
| `js/melden.js` | was an Tobis Übersicht „Meine Apps“ geht: Zahlen ohne Namen, und nach „Okay“ Zeitpunkte und Ereignisse mit Namen; merkt ohne Netz vor |
| `js/sitzung.js` | ein Handy an einem Tisch: `TrainingSitzung` (lokal) und `OnlineSitzung` (Abgleich mit dem Server) |
| `js/tisch.js` | der Tisch als JSON und jede Änderung daran (`tu`): Plätze, Bots, Start, Züge, Vertretung |
| `js/spiel.js` | die Regeln für zwei bis sechs Plätze; jede Aktion liefert „Bilder“ |
| `js/bot.js` | der Bot (für zwei Plätze exakt der Solver, sonst gegen den Stärksten gerechnet) |
| `js/coach.js` | bewertet und begründet Entscheidungen |
| `js/logik.js`, `js/daten.js` | Würfel, Wahrscheinlichkeiten, Zug-Rechnung; die Tabelle des Solvers |
| `js/netz.js`, `js/config.js` | die drei Aufrufe zum Server, Codes und Einladungen; Adresse und öffentlicher Schlüssel |
| `sw.js`, `manifest.webmanifest`, `bilder/` | Vorrat für den Betrieb ohne Netz; Installation, Kurzbefehl „Training“, Bilder für den Installieren-Dialog |
| `supabase/tutto.sql` | Tabellen und Funktionen der Online-Tische, darunter der Abschnitt „Nutzung“ (was die App meldet) |
| `werkzeug/` | Solver (`solver.c`), Tabelle bauen (`daten_bauen.py`), Vergleichspartien (`partien.mjs`), Symbole (`icons.mjs`), Bilder für den Installieren-Dialog (`bilder.mjs`) |
| `tests/` | siehe „Tests“ |

**Bilder.** Jede Aktion im Spiel hängt kleine Momentaufnahmen an eine Liste: Zug beginnt, Karte aufgedeckt,
Wurf, zur Seite gelegt, Tutto, Zug vorbei, Ende. Alle Handys spielen dieselben Bilder nacheinander ab (mit
Pausen, damit man folgen kann) und zeigen danach den Tisch „in Ruhe“. Deshalb sieht jeder denselben Ablauf,
egal wie oft sein Handy gerade nachgesehen hat. Wer zu viel verpasst hat (mehr als 30 Bilder oder eine Lücke),
springt direkt zum Stand.

Auf dem Handy liegt (localStorage): `tutto.ich` (Kennung und Name), `tutto.tisch` (Code des letzten Tischs),
`tutto.ort` (wohin die App nach dem Neuladen zurückgeht), `tutto.einst`, `tutto.training`, `tutto.coach`,
`tutto.app` (ob die Startseite das Installieren noch anbietet), `tutto.melden` (die Antwort auf „Darf Tobi
sehen, wie du spielst?“, eine eigene zufällige Kennung fürs Melden und was noch nicht hinausgegangen ist).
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

**Nur auf Tobis Geräten (seit t3).** Tobi, 30.12.2026: „Lass den Coach nur bei mir einbauen, nicht bei den
anderen.“ Bis t2 hatte jeder im Training den Coach. Jetzt gilt:

- **Tobis Gerät** ist eines, auf dem er in seiner Übersicht „Meine Apps“ angemeldet ist. Die liegt unter
  derselben Herkunft (finanzdienste.github.io) und teilt sich deshalb den Speicher des Browsers mit Tutto:
  Liegt dort `apps.pass.v1`, ist es Tobis Gerät (`beiTobi()` in `js/app.js`). Tutto sieht nur nach, ob der
  Eintrag da ist – der Wert wird nie gelesen, nie verschickt. Meldet er sich in „Meine Apps“ ab, ist der Coach
  beim nächsten Öffnen von Tutto weg; meldet er sich an, ist er da. Das gilt je Browser: Die über Chrome
  installierte App teilt sich den Speicher mit Chrome, nicht mit Samsung Internet.
- **Alle anderen** spielen dasselbe Training ohne Coach: kein Urteil nach der Entscheidung, keine Gewinnchance
  in der Kopfzeile, kein Verlauf der Entscheidungen, am Ende kein „davon optimal“. Die Bilanz (Partien, Siege)
  bleibt. Auf der Startseite und in den Regeln fehlen die Sätze über den Coach (`[data-coach]`).
- Das ist ausgeblendet, nicht geheim: Das Repo ist öffentlich, `js/coach.js` und die Tabelle des Solvers
  liegen weiter bei jedem im Vorrat. Wer in seinem Browser den Eintrag von Hand anlegt, hat den Coach auch.
  Für eine Familienrunde reicht das; ein echter Schutz bräuchte eine Anmeldung, und die gibt es hier nicht.

Geprüft in `tests/test-training.mjs` („Alle anderen: Training ohne Coach“, An- und Abmelden in „Meine Apps“
schaltet um) und `tests/test-offline.mjs` (der Coach rechnet auf Tobis Gerät ohne Netz). Dass der Schlüssel
dort so heißt, prüft `tests/test-apps.mjs` im Repo Apps.

**Nicht in dieser App:** die Erklärungen von Fable aus dem Artifact „Tutto-Trainer“. Die laufen dort über das
Claude-Konto dessen, der zuschaut; eine öffentliche App bräuchte dafür einen API-Schlüssel im Code, und der
gehört nicht in ein öffentliches Repo. Die festen Begründungen des Solvers sind dieselben wie dort.

## Was Tobi von der Nutzung sieht

Tobi, 30.12.2026: „Außerdem will ich die Nutzung im Detail unter meine Apps sehen können“. „Meine Apps“ ist seine
Übersicht über alle seine Apps (Repo Finanzdienste/Apps, mit Passwort); seit a17 hat Tutto dort eine Karte.
Bis t2 meldete Tutto nichts. Seit t3 meldet die App in zwei Stufen (`js/melden.js`, SQL: Abschnitt „Nutzung“
in `supabase/tutto.sql`):

**Ohne Namen, von jedem Gerät.** Einmal am Tag, dass Tutto offen war, und jede beendete Trainingspartie – als
bloße Zahl je Tag (`tutto_zaehlen` → `tutto_tage`). Keine Kennung, kein Name; jede Meldung trägt nur eine
zufällige Nummer, damit nichts doppelt zählt. Die Partien am Online-Tisch zählt der Server selbst (Trigger
`tutto_partie`, wenn der Stand eines Tischs auf „Ende“ geht).

**Mit Namen, nur nach „Okay“.** Wer wann spielt, ist Sache dessen, der spielt. Darum fragt die App jeden
einmal – nicht nur ein Hinweis, sondern eine Frage mit zwei gleich großen Knöpfen, wie in Tobis Sachen-App:

> **Darf Tobi sehen, wie du spielst?** Tobi hat diese App gebaut. Mit deinem Okay sieht er in seiner Übersicht
> mit deinem Namen: wann und wie lange du Tutto offen hast, ob du trainierst oder am Tisch sitzt, und wie deine
> Partien ausgehen. – **Okay** / **Lieber nicht**

- Gefragt wird einmal je Gerät, beim Start auf der Startseite oder in der Lobby – nie mitten in einer Partie,
  und bei einer Einladung erst, wenn der Name steht. Das Blatt nur zu schließen ist keine Antwort: Die App
  fragt beim nächsten Start wieder. Danach steht es auf der Startseite ganz unten unter „Was Tobi sieht“.
- Nach „Okay“ meldet das Gerät (`tutto_melden`): wann die App vorn ist und wo man gerade ist – Startseite,
  Lobby, Tisch, Training –, je zwei Minuten und Ort ein Zeitpunkt; dazu Ereignisse: Tisch aufgemacht, an einen
  Tisch gesetzt, Partie gestartet („3 am Tisch, davon 1 Bot“), Partie beendet (eigener Platz, eigene Punkte,
  Runden), Training beendet (Ergebnis, Runden), als App installiert. Dazu Name, Fassung und ob installiert.
- **Nie:** einzelne Würfe oder Entscheidungen, Namen oder Punkte der anderen am Tisch, der Code eines Tischs.
  Die Kennung fürs Melden ist eine eigene zufällige – nicht die, mit der das Handy am Tisch sitzt.
- „Lieber nicht“ meldet nichts mit Namen; nach einem früheren „Okay“ löscht es auch, was schon bei Tobi liegt
  (`tutto_vergessen`).
- **Tobis eigene Geräte** (siehe „Training und Coach“) fragt die App nicht – dort meldet sie immer, und beim
  Training steht dabei, wie viele Entscheidungen der Coach optimal fand. Hat das Gerät in der App keinen Namen,
  heißt es in der Übersicht „Tobi“.

Ohne Netz bleibt alles auf dem Gerät (`tutto.melden`, höchstens 300 Zeitpunkte, 300 Ereignisse, 60 Zählungen)
und geht beim Ereignis `online`, beim Zurückkommen, mit dem nächsten Zeitpunkt und beim nächsten Start hinaus.
Doppelt kommt nichts an: Der Server nimmt je Gerät, zwei Minuten und Ort eine Zeile, und jedes Ereignis und
jede Zählung hat eine zufällige Nummer. Auch ein „Lieber nicht“ ohne Netz wird vorgemerkt.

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
- Der Dialog von Chrome auf Android zeigt Beschreibung und vier Bilder der App
  ([web.dev: Richer Install UI](https://web.dev/articles/web-apps/richer-install-ui)): `description` und
  `screenshots` im Manifest, die Bilder liegen in `bilder/` (720 × 1480) und kommen aus
  `node werkzeug/bilder.mjs`. Sie liegen nicht im Vorrat des Service Workers – nur der Browser holt sie, beim
  Installieren.
- Läuft die Seite als App (`display-mode: standalone`), ist vom Installieren nichts zu sehen. Ist sie
  installiert und geht trotzdem im Browser auf, auch nicht: `tutto.app` merkt sich `installiert`
  (Ereignis `appinstalled`, angenommener Dialog oder ein Start als App) oder `spaeter`. Bietet der Browser das
  Installieren wieder an, ist die App entfernt worden – dann gilt das Angebot wieder.
- Langer Druck auf das App-Symbol zeigt den Kurzbefehl **Training** (`shortcuts` im Manifest, Adresse
  `…/#training`).
- Kleinigkeiten, die eine App von einer Seite unterscheiden: kein Zoom beim schnellen Doppeltipp, Knöpfe und
  Würfel lassen sich nicht markieren.
- Neue Fassungen: Die Seite in der App holt sich der Service Worker beim Start (ein Neuladen, siehe „Ohne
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

- App-Hülle im Vorrat von `sw.js` (alle Module, Schriften, Symbole). Seitenaufrufe erst Netz, sonst Vorrat;
  alles andere aus dem Vorrat. Das Training läuft ohne Netz ganz normal.
- Der Online-Tisch braucht Netz. Ohne sagt die Startseite das in einem Satz; am Tisch steht oben „Keine
  Verbindung. Ich versuche es weiter.“, und die angefangene Aktion geht von selbst hinaus, sobald Netz da ist.
- Schriften liegen in `schrift/` (Bricolage Grotesque und Atkinson Hyperlegible, beide SIL Open Font License,
  Lizenztexte daneben). Die App fragt außer dem eigenen Server und dem der Tische niemanden.

- Was die App an Tobis Übersicht meldet, bleibt ohne Netz auf dem Gerät und geht von selbst nach (siehe „Was
  Tobi von der Nutzung sieht“).

Geprüft in `tests/test-offline.mjs` (Server wirklich abgeschaltet).

## Tests

`node tests/lauf.mjs` (alles, gut zwei Minuten) und `npm run lint`. Jeder Test ist ein eigenes Programm.

| Test | Was er prüft |
|---|---|
| `test-logik` | Auswahlen, Wahrscheinlichkeiten, Zug-Rechnung, Tabelle, Stichprobe der Vergleichsfälle |
| `test-spiel` | jede Karte, Plus/Minus und Ende mit mehreren Plätzen, Stapel, Bilder, 200 Zufallspartien |
| `test-bot` | zu zweit gleich dem Solver; Partien mit zwei bis sechs Bots; klare Lagen mit mehreren Plätzen |
| `test-sql` | `supabase/tutto.sql` in einem echten Postgres (PGlite): Versionen, Bilder, Grenzen, Rechte; Nutzung: Melden, Vergessen, Zählen, Trigger, nichts doppelt |
| `test-sitzung` | mehrere Handys ohne Browser gegen das echte SQL: ganze Partien, verlorene Antworten, Gastgeber fällt aus, jemand geht, jemand steigt ein, Tisch weg, neuere Fassung |
| `test-app` | Vorrat des Service Workers vollständig, alle Elemente da, Manifest installierbar (Bilder, Kurzbefehl), nichts von fremden Servern, keine Schlüssel |
| `test-start` | der Name bleibt (Neuladen, neues Fenster, Umbenennen, zweite Einladung ohne Frage); Installieren: Band, „Später“, Schritte je Gerät, nachgestellter Dialog des Browsers, als App nichts davon; Kurzbefehl ins Training |
| `test-training` | Training im Browser mit vorgegebenen Karten und Würfen; auf Tobis Gerät sagt der Coach, was der Solver sagt; alle anderen spielen ohne Coach |
| `test-melden` | was an Tobis Übersicht geht: die Frage, „Okay“ und „Lieber nicht“, eine Partie am Tisch, Training, ohne Netz, verlorene Antwort, nichts doppelt, nichts von Testgeräten |
| `test-online` | vier Handys im Browser: Einladung, Lobby, Partie, jemand ist weg, Einsteigen, Ergebnis, nochmal, Verlassen |
| `test-offline` | App, Training und Coach ohne Server; gemerkter Name, Anleitung zum Installieren und Kurzbefehl ohne Netz; Meldungen bleiben auf dem Gerät |

Die Browsertests laufen am Handyformat 360 × 740 und prüfen, dass nichts über den Rand ragt.

## Veröffentlichen

1. Tests und Linter grün.
2. Hat sich eine Datei aus `SHELL` geändert: `VERSION` in `sw.js` und `FASSUNG` in `js/app.js` hochzählen.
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

## Gestaltung

„Spieltisch“ (Kommentar oben in `css/tutto.css`): oben der Stand aller am Tisch, in der Mitte Karte und Würfel
als einzige laute Elemente, darunter die Knöpfe für den eigenen Zug. Hell und dunkel folgen dem Gerät. Sechs
Platzfarben als Erkennungspunkte neben den Namen. Bots heißen Blechi, Schraube, Funke, Zahnrad und Robo, damit
sie niemand für ein Familienmitglied hält.

## Bewusst nicht gebaut

- Ein Handy, das reihum geht (Tobi wollte: jeder am eigenen).
- Coach am Online-Tisch (wäre dort nicht exakt, siehe oben).
- Der Coach für alle (Tobi wollte ihn nur bei sich) – und ein echter Schutz davor, ihn sich selbst
  freizuschalten (bräuchte eine Anmeldung).
- Mitschreiben einzelner Würfe und Entscheidungen der Mitspieler, und Namen in Tobis Übersicht ohne das „Okay“
  dessen, der spielt.
- Töne und Mitteilungen aufs gesperrte Handy.
- Eine App im Play Store oder App Store (siehe „Als App aufs Handy“) – Tutto wird aus dem Browser installiert.
- Der Name auf einem Konto statt auf dem Handy: Es gibt keine Anmeldung, also merkt ihn sich jedes Gerät selbst.
- Schutz gegen Schummeln am eigenen Tisch (siehe „Online-Tisch“).
