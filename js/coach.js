// =====================================================================
// Der Coach: bewertet jede Möglichkeit einer Lage mit der Zug-Rechnung, sucht die beste
// und begründet, warum eine andere Wahl schlechter war. Der Bot spielt nach derselben Rechnung.
// Er zählt mit: Es kommt darauf an, welche Karten noch im Stapel liegen (lage.stapel; null: jede Karte aus allen 56).
// =====================================================================

import {
  KARTEN_NR, BONUS_SCHRITTE, NIETE_P, TUTTO_CHANCE, STRASSE_CHANCE,
  STAPEL, alleAuswahlen, auswahlen, neueZahlen, positionenFuer, uWert, spielRechnung, punkteRechnung, kartenZahl,
} from './logik.js';

// Eine Lage, in der etwas zu entscheiden ist.
export function lageAus(s) {
  const z = s.zug;
  return {karte: z.karte, punkte: z.punkte, wurf: z.wurf.slice(), liegt: z.liegt.slice(), klee: z.klee, stapel: s.stapel ? s.stapel.slice() : null};
}

/** Die Nummer, unter der die Rechnung die Karte auf dem Tisch kennt: 0 bis 5 für Bonus und ×2, sonst -1. */
export const kartenNr = (karte) => (karte in KARTEN_NR ? KARTEN_NR[karte] : -1);

// Alle Möglichkeiten der Lage mit ihrem Wert. dp: Zug-Rechnung für den aktuellen Stand (es gilt Stufe 0).
// Jede Möglichkeit: welche Würfel (k, pts, einser, fuenfer, dr oder bei der Straße anzahl neuer Zahlen),
// rest = Würfel danach, aktion, tutto, stand = Punkte im Zug danach, wert, chance (bei Pflicht-Karten).
// wert null heißt: so weit reicht die Rechnung nicht mehr (der Zug ist dann längst gewonnen).
export function moeglichkeiten(lage, dp) {
  const liste = [];
  const I = dp.I, st = dp.stopp[0], pl = dp.pleite[0];
  const i = lage.punkte / 50, n = lage.wurf.length;
  const stW = (x) => st[x > I ? I : x];
  const neu = (a, rest, aktion, tutto, stand, wert, chance) => {
    liste.push({k: a.k, pts: a.pts, einser: a.einser, fuenfer: a.fuenfer, dr: a.dr, rest: rest, aktion: aktion, tutto: tutto,
      stand: stand * 50, wert: wert, chance: chance === undefined ? null : chance});
  };
  const k = lage.karte;
  if (k in KARTEN_NR) {
    const c = KARTEN_NR[k];
    for (const a of alleAuswahlen(lage.wurf)) {
      const j = i + a.pts / 50, r = n - a.k;
      if (r > 0) {
        neu(a, r, "stopp", false, j, stW(j));
        neu(a, r, "weiter", false, j, j <= I ? uWert(dp, c, 0, r, j) : null);
      } else {
        const jj = c < 5 ? j + BONUS_SCHRITTE[c] : 2 * j;
        neu(a, 0, "stopp", true, jj, stW(jj));
        neu(a, 0, "karte", true, jj, jj <= I ? dp.NEU[0][jj] : null);
      }
    }
  } else if (k === "plusminus") {
    // Die Punkte der Würfel zählen nicht: je Würfelzahl eine Möglichkeit.
    const nx = dp.nxt[0], tI = i + 20;
    for (const a of auswahlen(lage.wurf)) {
      const r = n - a.k;
      if (r > 0) {
        const ch = TUTTO_CHANCE[r];
        const t = tI > I ? dp.stopp[nx][I] : dp.T[nx][tI];
        neu(a, r, "weiter", false, i, ch * t + (1 - ch) * pl, ch);
      } else {
        neu(a, 0, "stopp", true, tI, dp.stopp[nx][tI > I ? I : tI]);
        neu(a, 0, "karte", true, tI, tI <= I ? dp.NEU[nx][tI] : null);
      }
    }
  } else if (k === "kleeblatt") {
    const q6 = TUTTO_CHANCE[6];
    for (const a of auswahlen(lage.wurf)) {
      const r = n - a.k;
      if (r > 0) {
        const ch = TUTTO_CHANCE[r] * (lage.klee === 0 ? q6 : 1);
        neu(a, r, "weiter", false, i, ch * dp.sieg + (1 - ch) * pl, TUTTO_CHANCE[r]);
      } else if (lage.klee === 0) neu(a, 0, "weiter", true, i, q6 * dp.sieg + (1 - q6) * pl, 1);
      else neu(a, 0, "sieg", true, i, dp.sieg, 1);
    }
  } else if (k === "strasse") {
    const neue = neueZahlen(lage.liegt, lage.wurf), tI = i + 40;
    for (let j = 1; j <= neue.length; j++) {
      const a = {k: j, pts: 0, einser: 0, fuenfer: 0, dr: null};
      const rest = n - j;
      if (rest > 0) {
        const ch = STRASSE_CHANCE[rest];
        const t = tI > I ? st[I] : dp.T[0][tI];
        neu(a, rest, "weiter", false, i, ch * t + (1 - ch) * pl, ch);
      } else {
        neu(a, 0, "stopp", true, tI, stW(tI));
        neu(a, 0, "karte", true, tI, tI <= I ? dp.NEU[0][tI] : null);
      }
    }
  }
  return liste;
}

// Die beste Möglichkeit. Bei gleichem Wert: mehr Punkte, dann lieber aufhören.
export function besteMoeglichkeit(liste) {
  let best = null;
  for (const o of liste) {
    if (o.wert === null) continue;
    if (!best || o.wert > best.wert + 1e-12
      || (Math.abs(o.wert - best.wert) <= 1e-12 && (o.pts > best.pts || (o.pts === best.pts && o.aktion === "stopp" && best.aktion !== "stopp")))) best = o;
  }
  return best;
}

// Sucht die gewählte Möglichkeit in der Liste. Bei Karten ohne Würfelpunkte zählt nur, wie viele Würfel zur Seite kamen.
export function findeMoeglichkeit(liste, karte, wahl, aktion) {
  const mitPunkten = karte in KARTEN_NR;
  for (const o of liste) {
    if (o.aktion !== aktion || o.k !== wahl.k) continue;
    if (mitPunkten && o.pts !== wahl.pts) continue;
    return o;
  }
  return null;
}

// Positionen im Wurf, die zu einer Möglichkeit gehören.
export function positionenDer(lage, o) {
  if (lage.karte === "strasse") {
    const neue = neueZahlen(lage.liegt, lage.wurf).slice(0, o.k);
    return neue.map((a) => lage.wurf.indexOf(a));
  }
  return positionenFuer(lage.wurf, o);
}

// Der Bot: nimmt die beste Möglichkeit.
export function botWahl(lage, dp) {
  const o = besteMoeglichkeit(moeglichkeiten(lage, dp));
  return {positionen: positionenDer(lage, o), aktion: o.aktion, moeglichkeit: o};
}

// ---------- Wörter und Zahlen ----------

export const MENGE_WORT = ["", "eine", "zwei", "drei", "vier", "fünf", "sechs"];
export function zahlDE(n) { return Math.round(n).toLocaleString("de-DE"); }
export function prozent1(x) { return (x * 100).toFixed(1).replace(".", ",") + "\u00a0%"; }
export function prozent0(x) { return Math.round(x * 100) + "\u00a0%"; }
export function prozent2(x) { return (x * 100).toFixed(2).replace(".", ",") + "\u00a0%"; }
export function mitWuerfeln(n) { return n === 1 ? "einem Würfel" : n + " Würfeln"; }
export function stueckText(n, auge) { return n === 1 ? "eine " + auge : MENGE_WORT[n] + " " + auge + "er"; }
export function reiheText(t) { return t.length > 1 ? t.slice(0, -1).join(", ") + " und " + t[t.length - 1] : t[0]; }

// Verlust an Gewinnchance in Prozentpunkten, z. B. "0,4".
export function punkteText(verlust) {
  const p = verlust * 100;
  return p.toFixed(p < 0.095 ? 2 : 1).replace(".", ",");
}

export const KARTEN_NAME = {"200": "Bonus 200", "300": "Bonus 300", "400": "Bonus 400", "500": "Bonus 500", "600": "Bonus 600", "x2": "×2",
  stop: "Stop", feuerwerk: "Feuerwerk", plusminus: "Plus/Minus", strasse: "Straße", kleeblatt: "Kleeblatt"};

// "eine 1 und eine 5", "drei 2er", bei der Straße "eine neue Zahl". zahlen: die tatsächlich gelegten Zahlen der Straße, falls bekannt.
export function auswahlText(lage, o, zahlen) {
  if (lage.karte === "strasse") {
    if (zahlen && zahlen.length) return reiheText(zahlen.slice().sort().map((a) => "die " + a));
    if (o.rest === 0) return o.k === 1 ? "die letzte Zahl" : (o.k === 2 ? "beide" : "alle " + MENGE_WORT[o.k]) + " fehlenden Zahlen";
    return o.k === 1 ? "nur eine neue Zahl" : MENGE_WORT[o.k] + " neue Zahlen";
  }
  const t = [];
  if (o.einser) t.push(stueckText(o.einser, 1));
  if (o.fuenfer) t.push(stueckText(o.fuenfer, 5));
  for (const z of [2, 3, 4, 6]) if (o.dr[z]) t.push(stueckText(3 * o.dr[z], z));
  return reiheText(t);
}

// "mit 5 Würfeln weiterwürfeln", "aufhören (550 Punkte)", ...
export function aktionText(o) {
  if (o.aktion === "weiter") return o.rest === 0 ? "mit allen sechs Würfeln weiterwürfeln" : "mit " + mitWuerfeln(o.rest) + " weiterwürfeln";
  if (o.aktion === "stopp") return "aufhören (" + zahlDE(o.stand) + " Punkte)";
  if (o.aktion === "karte") return "eine neue Karte ziehen";
  return "das Spiel gewinnen";
}

export function beschreibung(lage, o, zahlen) {
  return auswahlText(lage, o, zahlen) + " zur Seite, dann " + aktionText(o);
}

// Was eine Möglichkeit im Schnitt an Punkten für diesen Zug bringt (ohne Blick auf den Spielstand).
// ev: die Punkte-Rechnung zu dieser Lage, wenn sie schon da ist.
export function punkteWert(lage, o, ev = punkteRechnung(lage.stapel, kartenNr(lage.karte))) {
  const j = o.stand / 50;
  if (o.aktion === "stopp" || j > ev.I) return o.stand;
  if (o.aktion === "karte") return ev.NEU[0][j];
  if (o.aktion === "weiter" && lage.karte in KARTEN_NR) return uWert(ev, KARTEN_NR[lage.karte], 0, o.rest, j);
  return null;
}

// ---------- Bewerten ----------

// Darunter gelten zwei Möglichkeiten als gleich gut: Feiner ist die Rechnung nicht (README „Der echte Stapel“).
export const GLEICH_GUT = 5e-5;            // jede Karte aus allen 56: die Tabelle ist genau
export const GLEICH_GUT_STAPEL = 1e-3;     // echter Stapel: Die Verluste stimmen auf knapp ein Zehntel Prozentpunkt

// Bewertet eine Entscheidung. kontext: {a, b} Stände in Punkten (du, Gegner), pos, schluss.
// wahl: geprüfte Auswahl {k, pts, zahlen?}; aktion: was danach gewählt wurde.
export function bewerte(lage, dp, kontext, wahl, aktion) {
  const liste = moeglichkeiten(lage, dp), gleich = lage.stapel ? GLEICH_GUT_STAPEL : GLEICH_GUT;
  const B = besteMoeglichkeit(liste);
  const C = findeMoeglichkeit(liste, lage.karte, wahl, aktion);
  let verlust, geschaetzt = false;
  if (C.wert === null) { verlust = NIETE_P[C.rest || 6] * Math.max(0, B.wert - dp.pleite[0]); geschaetzt = true; }
  else verlust = Math.max(0, B.wert - C.wert);
  const selbe = C.k === B.k && C.pts === B.pts && C.aktion === B.aktion;
  let urteil;
  if (verlust <= gleich) urteil = selbe ? "optimal" : "gleich";
  else if (verlust < 0.0025) urteil = "ungenau";
  else if (verlust < 0.015) urteil = "fehler";
  else urteil = "grob";
  const e = {lage: lage, kontext: kontext, liste: liste, gewaehlt: C, beste: B, verlust: verlust, geschaetzt: geschaetzt,
    urteil: urteil, einzig: liste.length === 1, zahlen: wahl.zahlen || null, nurStapel: false};
  if (lage.stapel && urteil !== "optimal" && urteil !== "gleich") e.nurStapel = mitVollemStapelRichtig(e);
  e.text = begruende(e);
  return e;
}

// Wäre dieselbe Wahl mit einem vollen Stapel richtig gewesen? Dann liegt es nur an den Karten, die schon weg sind.
function mitVollemStapelRichtig(e) {
  const K = e.kontext, C = e.gewaehlt;
  const liste = moeglichkeiten(e.lage, spielRechnung(K.a / 50, K.b / 50, K.pos, K.schluss));
  const da = liste.find((o) => o.aktion === C.aktion && o.k === C.k && o.pts === C.pts), best = besteMoeglichkeit(liste);
  return !!da && da.wert !== null && best.wert - da.wert <= GLEICH_GUT_STAPEL;
}

// ---------- Begründen ----------

// Warum der Spielstand die Entscheidung dreht (wenn der reine Punkteschnitt für die eigene Wahl spräche).
// Eine Ursache wird nur genannt, wo sie eindeutig ist. Sonst stehen nüchtern beide Zahlen da.
export function spielstandSatz(e, evC, evB) {
  const K = e.kontext, C = e.gewaehlt, B = e.beste, a = K.a, b = K.b;
  const riskanter = C.aktion === "stopp" && B.aktion !== "stopp";
  const sicherer = B.aktion === "stopp" && C.aktion !== "stopp";
  if (K.schluss) {
    return "Es ist dein letzter Zug: Es zählt nur noch, ob du am Ende mehr als " + zahlDE(b - a) + " Punkte hast. Der Punkteschnitt spielt keine Rolle mehr.";
  }
  if (K.pos === 0 && C.aktion === "stopp" && a + C.stand >= 6000 && riskanter) {
    return "Mit 6.000 hast du noch nicht gewonnen: Der Bot hat danach einen letzten Zug und müsste nur " + zahlDE(a + C.stand - b) + " Punkte aufholen. Mehr Vorsprung macht ihm das deutlich schwerer.";
  }
  if (riskanter && b - a >= 1500 && b >= 4500) {
    return "Du liegst " + zahlDE(b - a) + " Punkte zurück, und der Bot braucht nur noch " + zahlDE(6000 - b) + ". Mit kleinen sicheren Zügen holst du das kaum auf, deshalb lohnt hier mehr Risiko als sonst.";
  }
  if (sicherer && a - b >= 1500 && a >= 4500) {
    return "Du liegst " + zahlDE(a - b) + " Punkte vorn und brauchst nur noch " + zahlDE(6000 - a) + ". Sichere Punkte sind dir hier mehr wert als der Punkteschnitt: Aufholen muss der Bot, nicht du.";
  }
  const schnitt = evC !== null && evB !== null
    ? "Nach Punkteschnitt wäre deine Wahl nicht schlechter (" + zahlDE(evC) + " gegen " + zahlDE(evB) + " Punkte). "
    : "";
  return schnitt + "Beim Stand " + zahlDE(a) + " zu " + zahlDE(b) + " bringt die andere Möglichkeit trotzdem die etwas höhere Gewinnchance.";
}

// Wenn nur die Karten den Ausschlag geben, die schon weg sind (mitVollemStapelRichtig).
const STAPEL_SATZ = "Den Ausschlag gibt, was noch im Stapel liegt: Mit allen 56 Karten wäre deine Wahl richtig gewesen.";

// Lagen, in denen der Spielstand alles entscheidet: letzter Zug oder sofortiger Sieg. Sonst null.
export function entscheidenderSatz(e) {
  const K = e.kontext, C = e.gewaehlt, B = e.beste, a = K.a, b = K.b;
  if (K.schluss) {
    const braucht = b - a;
    if (B.aktion === "stopp" && B.stand > braucht && C.aktion !== "stopp") {
      return "Es ist dein letzter Zug, und mit " + zahlDE(B.stand) + " Punkten liegst du schon vorn. Aufhören gewinnt das Spiel.";
    }
    if (C.aktion === "stopp" && C.stand < braucht) {
      return "Es ist dein letzter Zug: Du brauchst mehr als " + zahlDE(braucht) + " Punkte, sonst gewinnt der Bot. Aufhören mit " + zahlDE(C.stand) + " reicht nicht.";
    }
    if (C.aktion === "stopp" && C.stand === braucht) {
      return "Es ist dein letzter Zug: Mit genau " + zahlDE(C.stand) + " Punkten gibt es nur ein Unentschieden. Für den Sieg brauchst du mehr.";
    }
    return null;
  }
  if (K.pos === 1 && B.aktion === "stopp" && a + B.stand >= 6000 && C.aktion !== "stopp") {
    return "Mit " + zahlDE(B.stand) + " Punkten kommst du auf " + zahlDE(a + B.stand) + ". Du bist in dieser Runde als Zweiter dran, damit ist das Spiel sofort gewonnen.";
  }
  return null;
}

// Wie viele Stop-Karten noch kommen können. dazu: was außerdem schiefgehen kann.
export function stopSatz(stapel, dazu) {
  const n = stapel ? kartenZahl(stapel) : 56;
  if (n === 1) return "Im Stapel liegt nur noch eine Karte: " + KARTEN_NAME[STAPEL[stapel.findIndex((x) => x > 0)].id] + ".";
  const stop = stapel && n ? stapel[STAPEL.findIndex((k) => k.id === "stop")] : 10;
  let t = n === 0 ? "Der Stapel ist leer und wird neu gemischt: Von allen 56 Karten sind 10 Stop"
    : "Von den " + n + " Karten" + (stapel ? " im Stapel " : " ") + (stop === 0 ? "ist keine mehr Stop" : (stop === 1 ? "ist eine Stop" : "sind " + stop + " Stop"));
  if (stop > 0) t += " (" + prozent0(stop / (n || 56)) + ")";
  return t + ", " + dazu + ".";
}

// Aufhören oder neue Karte nach einem Tutto.
export function grundTutto(e, evC, evB, evPasst) {
  const C = e.gewaehlt, B = e.beste, s = [];
  if (C.aktion === "stopp" && B.aktion === "karte") {
    s.push("Mit " + zahlDE(C.stand) + " Punkten im Zug lohnt sich noch eine neue Karte.");
    if (evPasst) s.push("Im Schnitt werden daraus " + zahlDE(evB) + " Punkte.", stopSatz(e.lage.stapel, "dazu kommt eine mögliche Niete"));
  } else if (C.aktion === "karte" && B.aktion === "stopp") {
    s.push("Mit " + zahlDE(C.stand) + " Punkten im Zug ist eine neue Karte zu riskant.");
    if (evPasst) s.push(stopSatz(e.lage.stapel, "dazu kommt das Würfelrisiko"), "Im Schnitt bleiben dir " + zahlDE(evC) + " Punkte, sicher wären " + zahlDE(B.stand) + " gewesen.");
  }
  return s;
}

export function begruende(e) {
  const L = e.lage, C = e.gewaehlt, B = e.beste;
  const gut = e.urteil === "optimal" || e.urteil === "gleich";
  const text = {
    titel: e.urteil === "optimal" ? "Optimal" : (e.urteil === "gleich" ? "Gleich gut" : (e.urteil === "ungenau" ? "Fast optimal" : "Nicht optimal")),
    du: beschreibung(L, C, e.zahlen),
    besser: gut ? "" : beschreibung(L, B, null),
    grund: "",
    zahlen: ""
  };
  if (e.einzig) { text.titel = "Einzige Möglichkeit"; return text; }
  if (e.urteil === "optimal") return text;
  if (e.urteil === "gleich") {
    text.grund = "Der Solver hätte " + beschreibung(L, B, null) + " gewählt. Für die Gewinnchance macht das hier keinen messbaren Unterschied.";
    return text;
  }
  if (C.wert !== null) {
    const fein = prozent1(B.wert) === prozent1(C.wert) ? prozent2 : prozent1;
    text.zahlen = "Gewinnchance: " + fein(B.wert) + " statt " + fein(C.wert) + ".";
  }

  const s = [];
  let evC = null, evB = null, evPasst = true;
  const punkte = L.karte in KARTEN_NR;
  if (punkte || (C.tutto && B.tutto)) {
    const ev = punkteRechnung(L.stapel, kartenNr(L.karte));
    evC = punkteWert(L, C, ev); evB = punkteWert(L, B, ev);
    evPasst = evC !== null && evB !== null && evB > evC + 0.5;
  }

  const klar = entscheidenderSatz(e);
  if (!punkte) {
    // Plus/Minus, Kleeblatt, Straße
    if (C.tutto && B.tutto && klar) s.push(klar);
    else if (C.tutto && B.tutto) s.push(...grundTutto(e, evC, evB, evPasst));
    else if (B.tutto && !C.tutto) {
      if (L.karte === "strasse") s.push("Du hättest die Straße fertig machen können: Alle fehlenden Zahlen lagen im Wurf.");
      else s.push("Du hattest das Tutto schon auf dem Tisch: Nimmst du " + auswahlText(L, B, null) + ", liegen alle Würfel zur Seite.");
    } else if (L.karte === "strasse") {
      s.push("Mit " + mitWuerfeln(B.rest) + " im Becher schaffst du die Straße noch in " + prozent1(STRASSE_CHANCE[B.rest]) + " der Fälle, mit " + mitWuerfeln(C.rest) + " nur in " + prozent1(STRASSE_CHANCE[C.rest]) + ".");
      s.push(C.k > B.k ? "Mit vielen Würfeln kommt fast immer eine neue Zahl, mit wenigen droht schnell die Niete."
        : "Ein einzelner Würfel ist hier besser als zwei oder drei.");
    } else {
      s.push("Bei dieser Karte zählt nur, ob du alle Würfel wegbekommst.");
      s.push("Mit " + mitWuerfeln(B.rest) + " im nächsten Wurf klappt das Tutto in " + prozent1(TUTTO_CHANCE[B.rest]) + " der Fälle, mit " + mitWuerfeln(C.rest) + " nur in " + prozent1(TUTTO_CHANCE[C.rest]) + ".");
    }
    if (C.tutto && B.tutto && !evPasst && !klar) s.push(e.nurStapel ? STAPEL_SATZ : spielstandSatz(e, evC, evB));
    else if (e.nurStapel) s.push(STAPEL_SATZ);
    text.grund = s.join(" ");
    return text;
  }

  // Bonus-Karten und ×2
  let brauchtStand = !evPasst;
  if (B.tutto && !C.tutto) {
    s.push("Du hattest ein Tutto auf dem Tisch: Nimmst du " + auswahlText(L, B, null) + ", liegen alle Würfel zur Seite.");
    s.push((L.karte === "x2" ? "Das verdoppelt deine Punkte im Zug" : "Das bringt die " + L.karte + " Bonuspunkte") + ", und danach darfst du aufhören oder mit allen sechs Würfeln neu anfangen.");
    brauchtStand = false;
  } else if (klar) {
    if (C.aktion === "stopp") s.push("Zu früh aufgehört.");
    else if (B.aktion === "stopp") s.push("Zu viel riskiert.");
    s.push(klar);
    brauchtStand = false;
  } else if (C.tutto && B.tutto) {
    s.push(...grundTutto(e, evC, evB, evPasst));
  } else if (C.tutto && !B.tutto) {
    s.push("Das Tutto war hier ausnahmsweise nicht die beste Wahl.");
  } else if (C.aktion === "stopp" && B.aktion === "weiter") {
    s.push("Zu früh aufgehört.");
    if (evPasst) {
      s.push("Mit " + mitWuerfeln(B.rest) + " kommt nur in " + prozent0(NIETE_P[B.rest]) + " der Fälle eine Niete, und du hättest erst " + zahlDE(B.stand) + " Punkte riskiert.");
      s.push("Im Schnitt bringt Weiterwürfeln hier " + zahlDE(evB) + " Punkte, aufgeschrieben hast du " + zahlDE(C.stand) + ".");
    }
  } else if (C.aktion === "weiter" && B.aktion === "stopp") {
    s.push("Zu viel riskiert.");
    s.push("Mit " + mitWuerfeln(C.rest) + " kommt in " + prozent0(NIETE_P[C.rest]) + " der Fälle eine Niete, und dann sind " + zahlDE(C.stand) + " Punkte weg.");
    if (evPasst) s.push("Im Schnitt bringt Weiterwürfeln hier " + zahlDE(evC) + " Punkte, Aufhören hätte " + zahlDE(B.stand) + " gesichert.");
    if (B.pts > C.pts) s.push("Beim Aufhören außerdem alles mitnehmen, was zählt: " + auswahlText(L, B, null) + ".");
  } else if (C.aktion === "weiter" && B.aktion === "weiter") {
    if (C.k > B.k) {
      s.push("Zu viele Würfel zur Seite gelegt.");
      s.push("Mit " + B.rest + " statt " + C.rest + " Würfeln sinkt das Niete-Risiko im nächsten Wurf von " + prozent0(NIETE_P[C.rest]) + " auf " + prozent0(NIETE_P[B.rest]) + ".");
      if (evPasst) s.push("Die " + zahlDE(C.pts - B.pts) + " Punkte mehr gleichen das nicht aus: Im Schnitt bringt der Zug so " + zahlDE(evB) + " statt " + zahlDE(evC) + " Punkte.");
    } else if (C.k < B.k) {
      s.push("Zu wenig mitgenommen.");
      if (evPasst) s.push("Die " + zahlDE(B.pts - C.pts) + " Punkte mehr sind hier mehr wert als " + (B.k - C.k === 1 ? "ein Würfel" : (B.k - C.k) + " Würfel") + " mehr im nächsten Wurf: Im Schnitt bringt der Zug so " + zahlDE(evB) + " statt " + zahlDE(evC) + " Punkte.");
    } else {
      s.push("Mit gleich vielen Würfeln waren mehr Punkte drin: " + auswahlText(L, B, null) + " bringt " + zahlDE(B.pts) + " Punkte, deine Auswahl " + zahlDE(C.pts) + ".");
      brauchtStand = false;
    }
  } else if (C.aktion === "stopp" && B.aktion === "stopp") {
    s.push("Wenn du aufhörst, zählen nur noch die Punkte. Alles zusammen (" + auswahlText(L, B, null) + ") hätte " + zahlDE(B.stand) + " statt " + zahlDE(C.stand) + " Punkte gebracht.");
    brauchtStand = false;
  }
  if (e.nurStapel) s.push(STAPEL_SATZ);
  else if (brauchtStand) s.push(spielstandSatz(e, evC, evB));
  if (e.geschaetzt) s.push("Du warst schon so weit vorn, dass jeder weitere Wurf nur noch schaden konnte.");
  text.grund = s.join(" ");
  return text;
}
