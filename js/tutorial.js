/*
 * Das Tutorial: die erste Runde, geführt (Tobi, 30.12.2026: „Und es soll natürlich ein tutorial geben“).
 *
 * Gespielt wird am echten Spieltisch gegen einen Bot, nur stehen Karten und Würfe fest (ABLAUF), und in jedem
 * Schritt geht genau das, was der Text sagt: die Karte ziehen, bestimmte Würfel antippen, aufhören oder
 * weiterwürfeln. So lernt man die Handgriffe dort, wo man sie später braucht. Drei eigene Züge zeigen das
 * ganze Spiel im Kleinen: Punkte sammeln und aufschreiben, eine Niete, ein Tutto. Der Bot zeigt nebenbei die
 * Stop-Karte.
 *
 * Oben steht der Text, unten die Knöpfe wie immer – auch „Weiter“, wenn es nur etwas zu lesen gab.
 *
 * Ein Schritt: { art, titel, text, tippe?, aktion? }
 *   'ziehen'  „Karte ziehen“ antippen
 *   'wahl'    die Würfel an den Positionen tippe zur Seite legen, dann aktion ('weiter' | 'stopp')
 *   'info'    nur lesen; „Weiter“ lässt den Bot würfeln
 *   'ende'    geschafft
 * Die Reihenfolge der Schritte folgt dem Ablauf; js/spieltisch.js zählt mit (tests/test-tutorial.mjs spielt
 * alles durch und prüft, dass Texte und Würfe zusammenpassen).
 */

/** Karten und Würfe in der Reihenfolge, in der sie gebraucht werden. Der Bot heißt wie der erste am Tisch. */
export const ABLAUF = {
  bot: 'Blechi',
  karten: ['300', 'stop', '200', '400', '500'],
  wuerfe: [
    [1, 3, 5, 2, 6, 4],       // du: die 1 und die 5 zählen
    [2, 6, 2, 2],             // du: Drilling, dann aufhören (350)
    [1, 4, 1, 6, 3, 2],       // du: zwei 1er, weiter
    [3, 6, 4, 2],             // du: Niete – die 200 sind weg
    [2, 3, 4, 6, 3, 2],       // Blechi: Niete im ersten Wurf
    [1, 5, 1, 4, 6, 3],       // du: 250, weiter mit drei Würfeln
    [4, 4, 4],                // du: Drilling – Tutto
  ],
};

export const SCHRITTE = [
  { art: 'ziehen', titel: 'Dein erster Zug',
    text: 'Jeder Zug beginnt mit einer Karte. Zieh deine erste.' },
  { art: 'wahl', tippe: [0, 2], aktion: 'weiter', titel: 'Was zählt',
    text: 'Einzeln zählen nur die 1 (100 Punkte) und die 5 (50). Tipp beide an und würfle mit den anderen vier weiter.' },
  { art: 'wahl', tippe: [0, 2, 3], aktion: 'stopp', titel: 'Drilling',
    text: 'Drei gleiche in einem Wurf zählen zusammen: dreimal die 2 sind 200. Tipp eine davon an und hör auf.' },
  { art: 'info', titel: 'Aufgeschrieben',
    text: 'Deine 350 Punkte sind sicher. Das Ziel sind 6.000. Jetzt würfelt Blechi.' },
  { art: 'ziehen', titel: 'Die Stop-Karte',
    text: 'Pech für Blechi: Die Stop-Karte beendet den Zug sofort. Du bist wieder dran.' },
  { art: 'wahl', tippe: [0, 2], aktion: 'weiter', titel: 'Weiter oder aufhören?',
    text: 'Zwei 1er sind 200 Punkte. Nimm beide und würfle mit vier Würfeln weiter. Das geht meistens gut.' },
  { art: 'info', titel: 'Niete',
    text: 'Kein Würfel zählt. Die 200 Punkte aus diesem Zug sind weg, deine 350 bleiben. Also: rechtzeitig aufhören!' },
  { art: 'ziehen', titel: 'Noch ein Versuch',
    text: 'Auch Blechi würfelt eine Niete. Zieh deine nächste Karte.' },
  { art: 'wahl', tippe: [0, 1, 2], aktion: 'weiter', titel: 'Auf zum Tutto',
    text: 'Zwei 1er und eine 5 sind 250 Punkte. Leg alle drei zur Seite und würfle mit den letzten drei weiter.' },
  { art: 'wahl', tippe: [0, 1, 2], aktion: 'stopp', titel: 'Tutto!',
    text: 'Mit drei 4ern liegen alle sechs zur Seite, und die Karte zählt: 500 extra. Tipp eine an und hör auf.' },
  { art: 'ende', titel: 'Das war’s schon',
    text: 'Nach einem Tutto kannst du auch weiterziehen. Was die anderen Karten tun, steht in „Regeln und Karten“.' },
];

/** Wie viele Schritte man selbst etwas tut – für „Schritt 3 von 10“ (das Ende zählt nicht mit). */
export const SCHRITTE_ZAHL = SCHRITTE.length - 1;
