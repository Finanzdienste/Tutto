/*
 * Der Spieltisch: zeigt eine Partie, im Training wie am Online-Tisch.
 *
 * Er spielt die „Bilder“ der Sitzung der Reihe nach ab (js/spiel.js erklärt sie) – mit Pausen, damit man
 * folgen kann – und zeigt danach den Tisch „in Ruhe“: so, wie er im Stand der Sitzung steht. Nur in Ruhe
 * kann man selbst etwas tun. Eigene Aktionen gehen an die Sitzung; was daraus wird, kommt wieder als Bilder
 * zurück. Solange die eigene Aktion unterwegs ist, rollen die Würfel schon – so merkt man das Netz nicht.
 *
 * Im Training kommt auf Tobis Geräten der Coach dazu: Jede Entscheidung wird vor dem Ausführen mit dem Solver
 * bewertet (Tobi, 30.12.2026: „Lass den Coach nur bei mir einbauen, nicht bei den anderen“ – H.coach() sagt, ob
 * dies sein Gerät ist). Alle anderen trainieren ohne ihn: kein Urteil, kein Verlauf, keine Gewinnchance.
 */
import { $, TEST, wuerfelSVG, augen, oeffne, schliesse, toast, beiBlatt, blattOffen, beimZumachen } from './dom.js';
import { spielRechnung, pruefeAuswahl } from './logik.js';
import { bildVon, istBonus, pruefeWahl, erlaubteAktionen, allesGueltige, rechenLage } from './spiel.js';
import { lageAus, bewerte, positionenDer, zahlDE, mitWuerfeln, reiheText, auswahlText, punkteText, KARTEN_NAME } from './coach.js';
import { istAutomatisch, chefPlatz } from './tisch.js';

let S = null;                 // die Sitzung (js/sitzung.js)
let H = null;                 // was die App beisteuert: einst, merke(), teilen(), zurStartseite(), verlassen(), speicher, ich()
let schlange = [];            // Bilder, die noch zu zeigen sind: {b, eigen}
let spielt = false, gen = 0, inRuhe = false, beschaeftigt = false, ueberspringen = false;
let auswahl = [];             // angetippte Würfel (Positionen im Wurf)
let endeGezeigt = -1;         // für welche Partie das Ergebnis schon aufging
const sicht = { b: null, rollt: 0, rolltSeit: 0, markiert: [], zeile: '', band: null, niete: false, karteNeu: false, pop: false, minus: {} };

// Training: der Coach. coach hält auch ohne ihn die Bilanz (Spiele, Siege); mitCoach schaltet Urteil,
// Verlauf und Gewinnchance dazu – nur auf Tobis Geräten.
let coach = null;             // {verlauf, zeige, bilanz, chance, gezaehlt}
let mitCoach = false;
let coachNeu = false, dp = null, dpKey = '';
const COACH_SPEICHER = 'tutto.coach';

// ---------- Wer ist wer ----------

const P = (i) => S.stand.plaetze[i];
const binIch = (i) => !!P(i) && P(i).id === S.ich.id;
const N = (i) => (binIch(i) ? 'Du' : P(i).name);
const v = (i, du, er) => (binIch(i) ? du : er);
const training = () => S.art === 'training';

// ---------- Zeiten ----------

const DAUER = { zug: 650, karte: 950, stop: 1100, rollen: 520, wurf: 520, niete: 1000, wahl: 1000, tutto: 1300, aus: 1500 };

/** Wartet, bis das Bild lange genug zu sehen war. meins: eigener Zug, der läuft etwas zügiger. */
function warte(name, g, meins, schonVergangen = 0) {
  if (!name || (TEST && TEST.tempo === 0)) return Promise.resolve();
  let f = meins ? 0.75 : ({ normal: 1, schnell: 0.5, sofort: training() ? 0 : 0.5 }[H.einst.tempo] ?? 1);
  if (schlange.length > 14) f *= 0.35; else if (schlange.length > 7) f *= 0.65;      // aufholen
  if (TEST && typeof TEST.tempo === 'number') f *= TEST.tempo;
  const ms = DAUER[name] * f - schonVergangen;
  if (ms <= 0) return Promise.resolve();
  return new Promise((fertig) => {
    const t0 = performance.now();
    const schau = () => { if (g !== gen || ueberspringen || performance.now() - t0 >= ms) fertig(); else setTimeout(schau, 40); };
    setTimeout(schau, Math.min(ms, 40));
  });
}

// ---------- Texte ----------

function karteHTML(id, liegt) {
  if (id === 'ende') return '<span class="k-art">Spiel</span><span class="k-gross">Ende</span><span class="k-fuss">&nbsp;</span>';
  if (!id) return '<span class="k-art">Karte</span><span class="k-gross">?</span><span class="k-fuss">verdeckt</span>';
  if (istBonus(id)) return `<span class="k-art">Bonus</span><span class="k-gross">${id}</span><span class="k-fuss">bei Tutto dazu</span>`;
  switch (id) {
    case 'x2': return '<span class="k-art">Doppelt</span><span class="k-gross">×2</span><span class="k-fuss">Tutto verdoppelt</span>';
    case 'stop': return '<span class="k-art">Pech</span><span class="k-gross">STOP</span><span class="k-fuss">Zug vorbei</span>';
    case 'feuerwerk': return '<span class="k-art">Feuerwerk</span><svg class="k-bild" aria-hidden="true"><use href="#b-feuerwerk"/></svg><span class="k-fuss">bis zur Niete</span>';
    case 'plusminus': return '<span class="k-art">Plus/Minus</span><span class="k-gross">±</span><span class="k-fuss">1.000 hin, 1.000 weg</span>';
    case 'strasse': return `<span class="k-art">Straße</span><span class="k-reihe" aria-hidden="true">${[1, 2, 3, 4, 5, 6].map((a) => `<i${liegt.includes(a) ? ' class="da"' : ''}>${a}</i>`).join('')}</span><span class="k-fuss">2.000 Punkte</span>`;
    default: return '<span class="k-art">Kleeblatt</span><svg class="k-bild" aria-hidden="true"><use href="#b-klee"/></svg><span class="k-fuss">2 Tuttos = Sieg</span>';
  }
}

/** Wem ein Plus/Minus-Tutto jetzt Punkte abzöge: alle Führenden außer dem, der würfelt. */
function fuehrende(b) {
  const max = Math.max(...b.stand);
  return max > 0 ? b.stand.map((p, j) => (j !== b.platz && p === max ? j : -1)).filter((j) => j >= 0) : [];
}

function zugHinweis(b) {
  const id = b.karte;
  if (b.ende) return '';
  if (!id) return 'Punkte, die noch nicht aufgeschrieben sind.';
  if (istBonus(id)) return `Bei einem Tutto kommen ${id} dazu.`;
  if (id === 'x2') return 'Ein Tutto verdoppelt die Punkte im Zug.';
  if (id === 'stop') return 'Der Zug ist vorbei.';
  if (id === 'feuerwerk') return 'Würfeln bis zur Niete. Die Punkte bleiben.';
  if (id === 'plusminus') {
    const wen = fuehrende(b).map((j) => (binIch(j) ? 'dir' : P(j).name));
    return `Ein Tutto bringt 1.000 Punkte${wen.length ? ` und zieht ${reiheText(wen)} 1.000 ab` : ''}. Die Würfel zählen nicht.`;
  }
  if (id === 'strasse') return 'Alle sechs Zahlen bringen 2.000 Punkte. Die Würfel zählen nicht einzeln.';
  return `Zwei Tuttos hintereinander gewinnen das Spiel. Geschafft: ${b.klee} von 2.`;
}

function siegerText(e) {
  const namen = e.sieger.map((i) => N(i));
  const womit = e.art === 'kleeblatt' ? ' mit dem Kleeblatt' : '';
  if (namen.length === 1) return `${namen[0]} ${v(e.sieger[0], 'gewinnst', 'gewinnt')}${womit}`;
  return `Unentschieden: ${reiheText(namen)}`;
}

function ansageText(b) {
  if (b.ende) return `${siegerText(b.ende)}.`;
  const i = b.platz;
  if (b.ziel >= 0) {
    const fehlt = Math.max(...b.stand.filter((p, j) => j !== i)) - b.stand[i];
    if (binIch(i)) return fehlt < 0 ? 'Dein letzter Zug. Du liegst schon vorn.' : `Dein letzter Zug: Du brauchst mehr als ${zahlDE(fehlt)} Punkte.`;
    return fehlt < 0 ? `Letzter Zug für ${N(i)}, liegt schon vorn.` : `Letzter Zug für ${N(i)}: mehr als ${zahlDE(fehlt)} Punkte nötig.`;
  }
  return `${N(i)} ${v(i, 'bist', 'ist')} dran.`;
}

function wahlText(b) {
  const i = b.platz;
  if (b.aktion === 'pflicht') return 'Feuerwerk: Alles Gültige geht zur Seite.';
  const was = b.karte === 'strasse' ? reiheText(b.pos.map((p) => `die ${b.wurf[p]}`)) : auswahlText({ karte: b.karte }, pruefeAuswahl(b.wurf, b.pos), null);
  const rest = b.wuerfel - b.pos.length;
  let dann;
  if (b.aktion === 'weiter') dann = `${v(i, 'würfelst', 'würfelt')} mit ${rest === 0 ? 'allen sechs' : mitWuerfeln(rest)} weiter`;
  else if (b.aktion === 'stopp') dann = v(i, 'hörst auf', 'hört auf');
  else if (b.aktion === 'karte') dann = `${v(i, 'ziehst', 'zieht')} eine neue Karte`;
  else dann = v(i, 'gewinnst', 'gewinnt');
  return `${N(i)} ${v(i, 'legst', 'legt')} ${was} zur Seite und ${dann}.`;
}

function tuttoText(b) {
  const id = b.karte;
  if (istBonus(id)) return `Tutto! Dazu kommen ${id} Bonuspunkte.`;
  if (id === 'x2') return 'Tutto! Die Punkte im Zug werden verdoppelt.';
  if (id === 'feuerwerk') return 'Tutto! Weiter mit sechs Würfeln.';
  if (id === 'strasse') return 'Die Straße ist fertig: 2.000 Punkte.';
  if (id === 'kleeblatt') return b.klee >= 2 ? 'Das zweite Tutto!' : 'Tutto! Noch eins, dann ist das Spiel gewonnen.';
  const ab = (b.abzuege || []).map((a) => `${N(a.platz)} −${zahlDE(a.punkte)}`);
  return `Tutto! Das bringt 1.000 Punkte.${ab.length ? ` Abzug: ${ab.join(', ')}.` : ''}`;
}

function ausBand(b) {
  const i = b.platz;
  const bleibt = b.abzug ? ` Der Abzug von ${zahlDE(b.abzug)} bleibt.` : '';
  if (b.grund === 'niete') return { art: 'schlecht', text: 'Niete', klein: (b.verloren ? `${zahlDE(b.verloren)} Punkte sind weg.` : 'Keine Punkte in diesem Zug.') + bleibt };
  if (b.grund === 'stop') return { art: 'schlecht', text: 'Stop-Karte', klein: (b.verloren ? `${zahlDE(b.verloren)} Punkte sind weg.` : 'Der Zug ist vorbei.') + bleibt };
  if (b.grund === 'kleeblatt') return { art: 'gut', text: 'Kleeblatt geschafft', klein: 'Zwei Tuttos hintereinander.' };
  if (b.grund === 'feuerwerk') return { art: b.gebucht ? 'gut' : '', text: 'Feuerwerk vorbei', klein: b.gebucht ? `${N(i)} ${v(i, 'schreibst', 'schreibt')} ${zahlDE(b.gebucht)} Punkte auf.` : 'Keine Punkte.' };
  return { art: 'gut', text: `+${zahlDE(b.gebucht)}`, klein: `${N(i)} ${v(i, 'schreibst', 'schreibt')} auf.` };
}

// ---------- Zeichnen ----------

function baueTafel(n) {
  $('tafel').innerHTML = Array.from({ length: n }, () => '<div class="spieler"><span class="name"><i class="punkt"></i><svg class="bot" aria-label="Bot" hidden><use href="#z-bot"/></svg><span class="n"></span><em></em></span>'
    + '<span class="punkte">0</span><div class="leiste" aria-hidden="true"><i></i></div></div>').join('');
}

function renderTafel() {
  const st = S.stand, b = sicht.b, tafel = $('tafel'), n = st.plaetze.length;
  if (tafel.childElementCount !== n) baueTafel(n);
  tafel.dataset.n = String(n);
  st.plaetze.forEach((p, i) => {
    const el = tafel.children[i], punkte = b.stand[i] ?? 0;
    const weg = S.art === 'online' && p.art === 'mensch' && !p.auto && !S.istDa(p.id);
    el.dataset.dran = String(!b.ende && b.platz === i);
    el.dataset.ich = String(p.id === S.ich.id);
    el.dataset.weg = String(weg);
    el.style.setProperty('--farbe', `var(--p${i})`);
    el.querySelector('.n').textContent = N(i);
    el.querySelector('.bot').toggleAttribute('hidden', !istAutomatisch(p));
    let marke = '';
    if (b.ende && b.ende.sieger.includes(i)) marke = 'Sieg';
    else if (n === 2 && b.starter === i) marke = 'zuerst';
    el.querySelector('em').textContent = marke;
    const pk = el.querySelector('.punkte');
    pk.textContent = zahlDE(punkte);
    pk.classList.toggle('minus', (sicht.minus[i] || 0) > Date.now());
    el.querySelector('.leiste i').style.width = `${Math.min(100, punkte / 60)}%`;
    el.setAttribute('aria-label', `${N(i)}: ${zahlDE(punkte)} Punkte${weg ? ', gerade nicht da' : ''}`);
  });
}

function renderKopf() {
  const b = sicht.b;
  let kopf = b.ende ? 'Spiel vorbei' : `Runde ${b.runde}`;
  if (mitCoach && coach && coach.chance !== null && !b.ende) kopf += ` · Chance ${Math.round(coach.chance * 100)}\u00a0%`;
  $('ansage-runde').textContent = kopf;
  $('ansage-text').textContent = ansageText(b);
}

/** Der Streifen oben: Verbindung weg, ein Bot würfelt für mich, ich schaue nur zu. */
function renderBand() {
  const band = $('spiel-band'), knopf = $('spiel-band-knopf');
  let text = '', was = '', knopfText = '';
  const l = S.stand ? S.lage : null;
  if (S.status === 'offline') text = 'Keine Verbindung. Ich versuche es weiter.';
  else if (S.status === 'einrichtung') text = 'Der Server ist gerade nicht bereit. Ich versuche es weiter.';
  else if (S.status === 'weg') { text = 'Diesen Tisch gibt es nicht mehr.'; was = 'start'; knopfText = 'Zur Startseite'; }
  else if (S.status === 'veraltet') { text = 'Am Tisch läuft eine neuere Fassung der App.'; was = 'neuladen'; knopfText = 'Neu laden'; }
  else if (l && l.platz >= 0 && P(l.platz).auto) { text = 'Für dich würfelt gerade ein Bot.'; was = 'zurueck'; knopfText = 'Wieder selbst spielen'; }
  else if (l && l.platz < 0 && S.art === 'online') {
    const bot = S.stand.plaetze.findIndex((p) => p.art === 'bot');
    text = 'Du schaust zu.';
    if (bot >= 0 && S.stand.phase === 'spiel') { was = 'uebernehmen'; knopfText = `Für ${P(bot).name} einsteigen`; knopf.dataset.platz = String(bot); }
  }
  band.hidden = !text;
  $('spiel-band-text').textContent = text;
  knopf.hidden = !was;
  knopf.textContent = knopfText;
  knopf.dataset.was = was;
}

function renderTisch() {
  const b = sicht.b, el = $('karte');
  const id = b.ende ? 'ende' : (b.karte || null);
  el.dataset.art = !id ? 'leer' : (istBonus(id) ? 'bonus' : id);
  el.innerHTML = karteHTML(id, b.liegt || []);
  el.setAttribute('aria-label', b.ende ? 'Das Spiel ist vorbei' : (id ? `Karte: ${KARTEN_NAME[id]}` : 'Noch keine Karte'));
  if (sicht.karteNeu) { el.classList.remove('neu'); void el.offsetWidth; el.classList.add('neu'); sicht.karteNeu = false; }
  const zp = $('zugpunkte');
  zp.textContent = zahlDE(b.punkte || 0);
  if (sicht.pop) { zp.classList.remove('pop'); void zp.offsetWidth; zp.classList.add('pop'); sicht.pop = false; }
  $('zughinweis').textContent = zugHinweis(b);
}

/** Darf ich gerade Würfel antippen und entscheiden? */
function darfWaehlen() {
  if (!inRuhe || beschaeftigt || !S.stand || S.stand.phase !== 'spiel') return false;
  const sp = S.stand.spiel;
  return S.lage.amZug && !!sp.zug && sp.zug.phase === 'wahl';
}

function auswahlHinweis() {
  const sp = S.stand.spiel, z = sp.zug;
  const wahl = pruefeWahl(sp, auswahl);
  if (wahl && z.wuerfel - wahl.k === 0) {
    if (istBonus(z.karte)) return `Tutto! Dazu kommen ${z.karte} Bonuspunkte.`;
    if (z.karte === 'x2') return 'Tutto! Deine Punkte im Zug werden verdoppelt.';
    if (z.karte === 'plusminus') return 'Tutto! Das bringt 1.000 Punkte.';
    if (z.karte === 'strasse') return 'Die Straße ist fertig: 2.000 Punkte.';
    return z.klee === 0 ? 'Tutto! Noch eins, dann hast du gewonnen.' : 'Das zweite Tutto!';
  }
  if (z.karte === 'strasse') return wahl ? `Ausgewählt: ${wahl.k === 1 ? 'eine neue Zahl' : `${wahl.k} neue Zahlen`}.` : 'Tipp die neuen Zahlen an.';
  if (z.karte === 'plusminus' || z.karte === 'kleeblatt') return wahl ? `Ausgewählt: ${wahl.k === 1 ? '1 Würfel' : `${wahl.k} Würfel`}.` : 'Tipp an, was zur Seite soll.';
  return wahl ? `Ausgewählt: ${zahlDE(wahl.pts)} Punkte.` : 'Tipp an, was zur Seite soll.';
}

function renderWuerfel() {
  const b = sicht.b, darf = darfWaehlen();
  const seite = b.seite || [];
  $('seite').innerHTML = seite.length ? seite.map((a) => wuerfelSVG(a)).join('') : '<i>noch nichts</i>';
  const feld = $('wurf');
  const fokus = feld.contains(document.activeElement) ? document.activeElement.dataset.pos : undefined;
  let html = '';
  if (sicht.rollt) {
    for (let i = 0; i < sicht.rollt; i++) html += `<button type="button" class="w rollt" disabled aria-label="Würfel rollt">${wuerfelSVG(1 + Math.floor(Math.random() * 6))}</button>`;
  } else if (b.wurf) {
    const markiert = darf ? auswahl : sicht.markiert;
    b.wurf.forEach((a, i) => {
      html += `<button type="button" class="w" data-pos="${i}" aria-pressed="${markiert.includes(i)}"${darf ? '' : ' disabled'} aria-label="Würfel mit ${augen(a)}">${wuerfelSVG(a)}</button>`;
    });
  } else if (!b.ende) {
    for (let i = 0; i < (b.wuerfel ?? 6); i++) html += '<button type="button" class="w leer" disabled aria-label="Würfel im Becher"></button>';
  }
  feld.innerHTML = html;
  feld.classList.toggle('niete', sicht.niete && !sicht.rollt);
  feld.setAttribute('aria-label', b.ende ? 'Würfel' : (binIch(b.platz) ? 'Dein Wurf' : `Wurf von ${N(b.platz)}`));
  if (fokus !== undefined) { const el = feld.querySelector(`[data-pos="${fokus}"]:not(:disabled)`); if (el) el.focus(); }
  $('wurf-hinweis').textContent = darf ? auswahlHinweis() : sicht.zeile;
  $('alle-knopf').hidden = !darf;
}

/** Was ein Tutto mit der aktuellen Auswahl an Punkten im Zug ergäbe. */
function standNachTutto(z, wahl) {
  if (istBonus(z.karte)) return z.punkte + wahl.pts + Number(z.karte);
  if (z.karte === 'x2') return 2 * (z.punkte + wahl.pts);
  if (z.karte === 'strasse') return z.punkte + 2000;
  if (z.karte === 'plusminus') return z.punkte + 1000;
  return z.punkte;
}

/** Die Zeile, die statt der Knöpfe steht: Ergebnis eines Zugs oder wer gerade spielt. */
function warteZeile() {
  const st = S.stand, b = sicht.b;
  if (b.ende) {
    const ich = S.lage.platz;
    const gewonnen = ich >= 0 && b.ende.sieger.includes(ich);
    return { art: gewonnen ? 'gut' : (ich >= 0 && b.ende.sieger.length === 1 ? 'schlecht' : ''), text: siegerText(b.ende), klein: st.plaetze.map((p, i) => zahlDE(b.stand[i])).join(' : '), knopf: 'Ergebnis', was: 'ergebnis' };
  }
  if (sicht.band) return sicht.band;
  const i = b.platz, p = P(i), auto = istAutomatisch(p);
  if (beschaeftigt) return { art: '', text: b.karte ? 'Es wird gewürfelt' : 'Karte wird gezogen', klein: '' };
  if (!inRuhe) {
    const skip = auto && !(training() && H.einst.tempo === 'sofort');
    if (b.karte === 'feuerwerk') return { art: '', text: 'Feuerwerk', klein: 'Es wird gewürfelt, bis eine Niete kommt.', knopf: skip ? 'Überspringen' : '', was: 'ueberspringen' };
    return { art: '', text: `${N(i)} ${v(i, 'bist', 'ist')} am Zug`, klein: '', knopf: skip ? 'Überspringen' : '', was: 'ueberspringen' };
  }
  // In Ruhe, aber nicht meine Entscheidung
  if (auto) return { art: '', text: `${N(i)} ist dran`, klein: p.art === 'bot' ? 'Der Bot würfelt gleich.' : 'Ein Bot würfelt für diesen Platz.' };
  const sp = st.spiel;
  if (S.art === 'online' && !S.istDa(p.id)) {
    return { art: '', text: `${N(i)} ist gerade nicht da`, klein: 'Die App ist dort zu oder ohne Netz.', knopf: S.lage.platz >= 0 ? 'Bot würfeln lassen' : '', was: 'vertreten' };
  }
  return { art: '', text: sp.zug && sp.zug.phase === 'wahl' ? `${N(i)} überlegt` : `${N(i)} ist dran`, klein: sp.zug && sp.zug.phase === 'wahl' ? '' : 'Gleich wird die Karte gezogen.' };
}

function setzeKnopf(el, klein, aktion, text, unten, aktiv) {
  el.firstChild.nodeValue = text;
  klein.textContent = unten || '\u00a0';
  el.dataset.aktion = aktion;
  el.disabled = !aktiv;
  el.hidden = false;
}

function renderKnoepfe() {
  const L = $('k-links'), R = $('k-rechts'), W = $('warte'), kasten = $('knoepfe');
  const st = S.stand, sp = st.spiel;
  const frei = inRuhe && !beschaeftigt && st.phase === 'spiel' && S.lage.amZug;
  if (frei && sp.zug.phase === 'karte') {
    kasten.classList.add('einer'); L.hidden = true; W.hidden = true;
    setzeKnopf(R, $('k-rechts-klein'), 'ziehen', 'Karte ziehen', 'Du bist dran', true);
    return;
  }
  if (!frei || sp.zug.phase !== 'wahl') {
    L.hidden = R.hidden = true; W.hidden = false; kasten.classList.remove('einer');
    const w = warteZeile();
    W.dataset.art = w.art || '';
    $('warte-text').textContent = w.text;
    $('warte-klein').textContent = w.klein || '';
    const k = $('warte-knopf');
    k.hidden = !w.knopf; k.textContent = w.knopf || ''; k.dataset.was = w.was || '';
    return;
  }
  W.hidden = true;
  const z = sp.zug;
  const wahl = pruefeWahl(sp, auswahl);
  const rest = wahl ? z.wuerfel - wahl.k : z.wuerfel - 1;
  const akt = erlaubteAktionen(z.karte, wahl ? rest : 1, z.klee);
  const wuerfelText = (n) => (n === 1 ? '1 Würfel' : `${n} Würfel`);
  if (akt.length === 1) {
    kasten.classList.add('einer'); L.hidden = true;
    if (akt[0] === 'sieg') setzeKnopf(R, $('k-rechts-klein'), 'sieg', 'Kleeblatt geschafft', 'Du gewinnst das Spiel', !!wahl);
    else setzeKnopf(R, $('k-rechts-klein'), 'weiter', 'Weiterwürfeln', wahl ? wuerfelText(rest === 0 ? 6 : rest) : 'erst Würfel antippen', !!wahl);
    return;
  }
  kasten.classList.remove('einer');
  if (wahl && rest === 0) {
    setzeKnopf(L, $('k-links-klein'), 'stopp', 'Aufhören', `${zahlDE(standNachTutto(z, wahl))} aufschreiben`, true);
    setzeKnopf(R, $('k-rechts-klein'), 'karte', 'Neue Karte', 'weiter mit 6 Würfeln', true);
  } else {
    setzeKnopf(L, $('k-links-klein'), 'stopp', 'Aufhören', wahl ? `${zahlDE(z.punkte + wahl.pts)} aufschreiben` : '', !!wahl);
    setzeKnopf(R, $('k-rechts-klein'), 'weiter', 'Weiterwürfeln', wahl ? wuerfelText(rest) : 'erst Würfel antippen', !!wahl);
  }
}

function zeichne() {
  if (!S || !S.stand || !sicht.b) return;
  renderKopf(); renderBand(); renderTafel(); renderTisch(); renderWuerfel(); renderKnoepfe();
  if (mitCoach) renderCoach();
}

// ---------- Bilder abspielen ----------

function setze(b, mehr) {
  sicht.b = b; sicht.rollt = 0; sicht.markiert = []; sicht.niete = false;
  Object.assign(sicht, mehr);
}

function vibriere() {
  if (H.einst.vib === 'aus' || !navigator.vibrate) return;
  try { navigator.vibrate(140); } catch { /* manche Browser erlauben es nur nach einem Tipp */ }
}

/** Training: meine Gewinnchance zu Beginn des Zugs, aus der Tabelle des Solvers. */
function rechneChance(b) {
  if (!coach) return;
  const a = b.stand[b.platz] / 50, g = b.stand[1 - b.platz] / 50;
  const w = spielRechnung(a, g, b.platz === b.starter ? 0 : 1, b.ziel >= 0).NEU[0][0];
  coach.chance = b.platz === 0 ? w : 1 - w;
}

async function zeigeBild(b, eigen, g) {
  const meins = binIch(b.platz) && !istAutomatisch(P(b.platz));
  switch (b.art) {
    case 'zug':
      ueberspringen = false; auswahl = [];
      setze(b, { zeile: '', band: null });
      if (training()) rechneChance(b);
      zeichne();
      if (meins && S.art === 'online') vibriere();
      await warte(meins ? '' : 'zug', g);
      break;
    case 'karte':
      setze(b, { zeile: '', band: null, karteNeu: true });
      zeichne();
      await warte(b.karte === 'stop' ? 'stop' : 'karte', g, meins);
      break;
    case 'wurf': {
      const vergangen = sicht.rollt ? performance.now() - sicht.rolltSeit : 0;
      setze({ ...b, wurf: null }, { zeile: '', band: null, rollt: b.wurf.length });
      if (!vergangen) sicht.rolltSeit = performance.now();
      zeichne();
      await warte('rollen', g, meins, vergangen);
      if (g !== gen) return;
      setze(b, { niete: !!b.niete, zeile: b.niete ? 'Niete!' : '' });
      zeichne();
      await warte(b.niete ? 'niete' : (meins ? '' : 'wurf'), g, meins);
      break;
    }
    case 'wahl':
      if (eigen && meins && b.aktion !== 'pflicht') break;      // Meine eigene Wahl kenne ich.
      setze(b, { markiert: b.pos, zeile: wahlText(b), band: null });
      zeichne();
      await warte('wahl', g, meins);
      break;
    case 'tutto':
      setze(b, { zeile: tuttoText(b), band: null, pop: true });
      for (const a of b.abzuege || []) sicht.minus[a.platz] = Date.now() + 1800;
      if ((b.abzuege || []).length) setTimeout(() => { if (S) renderTafel(); }, 1850);
      zeichne();
      await warte('tutto', g, meins);
      break;
    case 'aus': {
      const niete = sicht.niete;
      setze(b, { band: ausBand(b), zeile: niete ? 'Niete!' : '', niete, pop: b.grund === 'gebucht' || b.grund === 'feuerwerk' });
      zeichne();
      await warte('aus', g, meins);
      break;
    }
    default:                                           // 'ende'
      setze(b, { band: null, zeile: '' });
      zeichne();
  }
}

async function abspielen() {
  if (spielt) return;
  spielt = true; inRuhe = false;
  S.frei(false);
  const g = gen;
  while (schlange.length) {
    const { b, eigen } = schlange.shift();
    await zeigeBild(b, eigen, g);
    if (g !== gen) return;
  }
  spielt = false;
  ruhe();
}

/** Nichts läuft mehr: den Tisch zeigen, wie er im Stand steht, und der Sitzung sagen, dass es weitergehen kann. */
function ruhe() {
  if (!S || !S.stand || S.stand.phase === 'lobby' || !S.stand.spiel) return;
  const st = S.stand, sp = st.spiel;
  inRuhe = true;
  setze(bildVon(sp, 'ruhe'), { band: null, zeile: '' });
  if (mitCoach && coach && coach.chance === null && !sp.ende) rechneChance(sicht.b);
  zeichne();
  if (st.phase === 'ende') zeigeEnde();
  S.frei(true);
  // Im Training zieht die Karte von selbst; am Online-Tisch tippt man sie an (dann sieht man hin).
  if (training() && st.phase === 'spiel' && S.lage.amZug && sp.zug.phase === 'karte' && !beschaeftigt) tue({ art: 'karte' });
}

function abbrechen() {
  gen++; schlange = []; spielt = false; ueberspringen = false; sicht.rollt = 0;
}

// ---------- Eigene Aktionen ----------

async function tue(a) {
  if (beschaeftigt) return;
  beschaeftigt = true; inRuhe = false;
  zeichne();
  try {
    await S.tu(a);
  } catch (e) {
    beschaeftigt = false; sicht.rollt = 0;
    toast(e && e.message ? e.message : 'Das hat nicht geklappt.');
    if (!spielt) ruhe();
    return;
  }
  beschaeftigt = false;
  if (!spielt && !schlange.length) ruhe();
}

function wackle(pos) {
  const el = $('wurf').querySelector(`[data-pos="${pos}"]`);
  if (!el) return;
  el.classList.remove('wackelt'); void el.offsetWidth; el.classList.add('wackelt');
}

/** Einen Würfel an- oder abwählen. Drillinge gehen immer zu dritt. */
function tippe(pos) {
  if (!darfWaehlen()) return;
  const z = S.stand.spiel.zug, a = z.wurf[pos];
  if (z.karte === 'strasse') {
    if (z.liegt.includes(a)) { wackle(pos); return; }
    if (auswahl.includes(pos)) auswahl = auswahl.filter((p) => p !== pos);
    else auswahl = auswahl.filter((p) => z.wurf[p] !== a).concat([pos]);
  } else if (a === 1 || a === 5) {
    auswahl = auswahl.includes(pos) ? auswahl.filter((p) => p !== pos) : auswahl.concat([pos]);
  } else {
    const gleiche = [];
    z.wurf.forEach((x, i) => { if (x === a) gleiche.push(i); });
    if (gleiche.length < 3) { wackle(pos); return; }
    const drin = gleiche.filter((p) => auswahl.includes(p));
    if (auswahl.includes(pos)) {
      const weg = [pos].concat(drin.filter((p) => p !== pos).slice(0, 2));
      auswahl = auswahl.filter((p) => !weg.includes(p));
    } else {
      const frei = gleiche.filter((p) => !auswahl.includes(p) && p !== pos);
      if (frei.length < 2) { wackle(pos); return; }
      auswahl = auswahl.concat([pos, frei[0], frei[1]]);
    }
  }
  renderWuerfel(); renderKnoepfe();
}

/** Alles auswählen, was zählt. Liegt schon alles in der Auswahl, wird sie geleert. */
function waehleAlles() {
  if (!darfWaehlen()) return;
  const alle = allesGueltige(S.stand.spiel);
  const gleich = alle.length === auswahl.length && alle.every((p) => auswahl.includes(p));
  auswahl = gleich ? [] : alle;
  renderWuerfel(); renderKnoepfe();
}

function entscheideMensch(aktion) {
  if (!darfWaehlen()) return;
  const sp = S.stand.spiel, z = sp.zug;
  const wahl = pruefeWahl(sp, auswahl);
  if (!wahl || !erlaubteAktionen(z.karte, z.wuerfel - wahl.k, z.klee).includes(aktion)) return;
  const positionen = auswahl.slice();
  if (mitCoach) bewerteEntscheidung(sp, wahl, aktion, positionen);
  // Sofort zeigen, was passiert: die Würfel liegen zur Seite, und beim Weiterwürfeln rollt der Rest schon.
  const rest = z.wuerfel - wahl.k;
  sicht.b = { ...sicht.b, seite: z.seite.concat(positionen.map((p) => z.wurf[p])), wurf: z.wurf.filter((x, i) => !positionen.includes(i)) };
  if (aktion === 'weiter') { sicht.rollt = rest === 0 ? 6 : rest; sicht.rolltSeit = performance.now(); }
  auswahl = [];
  tue({ art: 'wahl', positionen, aktion });
}

// ---------- Ergebnis ----------

function zeigeEnde() {
  const st = S.stand, sp = st.spiel, e = sp.ende;
  if (endeGezeigt === st.partie) return;
  endeGezeigt = st.partie;
  const l = S.lage;
  $('ende-h').textContent = siegerText(e);
  let text = e.art === 'kleeblatt' ? 'Zwei Tuttos mit dem Kleeblatt.' : `Nach ${sp.runde === 1 ? 'einer Runde' : `${sp.runde} Runden`}.`;
  const rang = st.plaetze.map((p, i) => i).sort((x, y) => sp.stand[y] - sp.stand[x]);
  const liste = $('ende-rang');
  liste.textContent = '';
  let platzNr = 0;
  rang.forEach((i, k) => {
    if (k === 0 || sp.stand[i] !== sp.stand[rang[k - 1]]) platzNr = k + 1;
    const li = document.createElement('li');
    li.dataset.sieg = String(e.sieger.includes(i));
    li.innerHTML = '<span class="rang"></span><i class="punkt"></i><span class="wer"></span><span class="pkt"></span>';
    li.querySelector('.rang').textContent = `${platzNr}.`;
    li.querySelector('.punkt').style.setProperty('--farbe', `var(--p${i})`);
    li.querySelector('.wer').textContent = N(i);
    li.querySelector('.pkt').textContent = zahlDE(sp.stand[i]);
    liste.appendChild(li);
  });
  const siege = st.plaetze.filter((p) => p.siege).map((p) => `${p.id === S.ich.id ? 'Du' : p.name} ${p.siege}`);
  $('ende-siege').hidden = training() || st.partie < 2 || !siege.length;
  $('ende-siege').textContent = `Siege an diesem Tisch: ${siege.join(' · ')}`;
  $('ende-zahlen').hidden = $('ende-verlauf').hidden = !mitCoach;
  $('ende-lobby').hidden = training() || !l.chef;
  $('ende-neu').hidden = !training() && !l.chef;
  $('ende-neu').textContent = training() ? 'Neues Spiel' : 'Nochmal spielen';
  const warteEl = $('ende-warte');
  warteEl.hidden = training() || l.chef;
  if (!warteEl.hidden) { const c = chefPlatz(st); warteEl.textContent = c >= 0 ? `${P(c).name} kann die nächste Partie starten.` : 'Der Gastgeber ist nicht mehr am Tisch.'; }
  if (training()) {
    const p = mitCoach ? partieZahlen() : { n: 0, gut: 0, verlust: 0 };
    if (p.n) text += ` ${p.gut === p.n ? 'Alle deine Entscheidungen waren optimal.' : `Bei ${p.n - p.gut} von ${p.n} Entscheidungen ging es besser.`}`;
    $('ende-anzahl').textContent = String(p.n);
    $('ende-optimal').textContent = p.n ? String(p.gut) : '–';
    $('ende-verlust').textContent = punkteText(p.verlust);
    if (coach && !coach.gezaehlt) {
      coach.gezaehlt = true;
      coach.bilanz.spiele++;
      if (e.sieger.length === 1 && e.sieger[0] === 0) coach.bilanz.siege++;
      coach.chance = null;
      merkeCoach();
      // Für Tobis Übersicht (js/melden.js): ohne Namen eine Trainingspartie mehr; mit Namen – nach „Okay“ –, wie
      // sie ausging. Die Zahlen des Coachs stehen nur dabei, wo es ihn gibt.
      if (H.zaehle) H.zaehle('training');
      const aus = e.sieger.length > 1 ? 'unentschieden' : (e.sieger[0] === 0 ? 'gewonnen' : 'verloren');
      if (H.melde) H.melde('training_ende', `${aus} · ${zahlDE(sp.stand[0])} : ${zahlDE(sp.stand[1])} · ${sp.runde} ${sp.runde === 1 ? 'Runde' : 'Runden'}${mitCoach && p.n ? ` · ${p.gut} von ${p.n} Entscheidungen optimal` : ''}`);
    }
  }
  $('ende-text').textContent = text;
  oeffne('blatt-ende');
}

// ---------- Der Coach (Training) ----------

const istFehler = (r) => r.urteil === 'ungenau' || r.urteil === 'fehler' || r.urteil === 'grob';
const miniWuerfel = (wurf, an) => `<span class="mini">${wurf.map((a, i) => wuerfelSVG(a, an.includes(i) ? 'an' : '')).join('')}</span>`;

function ladeCoach() {
  coach = { verlauf: [], zeige: -1, bilanz: { spiele: 0, siege: 0, entscheidungen: 0, optimal: 0 }, chance: null, gezaehlt: false };
  const d = H.speicher.lies(COACH_SPEICHER);
  if (d && Array.isArray(d.verlauf)) {
    coach.verlauf = d.verlauf;
    coach.zeige = typeof d.zeige === 'number' ? d.zeige : -1;
    if (d.bilanz) Object.assign(coach.bilanz, d.bilanz);
    coach.gezaehlt = !!d.gezaehlt;
  }
}
function merkeCoach() {
  H.speicher.schreib(COACH_SPEICHER, { verlauf: coach.verlauf, zeige: coach.zeige, bilanz: coach.bilanz, gezaehlt: coach.gezaehlt });
}

function kurzText(o, getan) {
  if (o.aktion === 'weiter') return `weiter mit ${o.rest === 0 ? 6 : o.rest}`;
  if (o.aktion === 'stopp') return `${getan ? 'aufgehört' : 'aufhören'}: ${zahlDE(o.stand)}`;
  if (o.aktion === 'karte') return `neue Karte: ${zahlDE(o.stand)}`;
  return 'Spiel gewonnen';
}

/** Bewertet die Entscheidung, bevor sie ausgeführt wird, und legt sie in den Verlauf. */
function bewerteEntscheidung(sp, wahl, aktion, positionen) {
  const lage = lageAus(sp), l = rechenLage(sp);
  const K = { a: sp.stand[sp.dran], b: sp.stand[1 - sp.dran], pos: l.pos, schluss: l.schluss };
  const key = `${l.a}|${l.b}|${l.pos}|${l.schluss ? 1 : 0}`;
  if (key !== dpKey) { dp = spielRechnung(l.a, l.b, l.pos, l.schluss); dpKey = key; }
  const e = bewerte(lage, dp, K, wahl, aktion);
  if (e.einzig) return;
  coach.verlauf.push({
    nr: coach.verlauf.length + 1, runde: sp.runde, karte: lage.karte, punkte: lage.punkte, wurf: lage.wurf,
    duPos: positionen, duKurz: kurzText(e.gewaehlt, true), bestPos: positionenDer(lage, e.beste), bestKurz: kurzText(e.beste, false),
    urteil: e.urteil, verlust: e.verlust, titel: e.text.titel, grund: e.text.grund, zahlen: e.text.zahlen,
  });
  coach.zeige = -1; coachNeu = true;
  coach.bilanz.entscheidungen++;
  if (!istFehler(coach.verlauf.at(-1))) coach.bilanz.optimal++;
  merkeCoach();
}

function gezeigterEintrag() {
  if (!coach.verlauf.length) return -1;
  return coach.zeige >= 0 && coach.zeige < coach.verlauf.length ? coach.zeige : coach.verlauf.length - 1;
}

function partieZahlen() {
  let n = 0, gut = 0, verlust = 0;
  for (const r of coach.verlauf) { n++; if (!istFehler(r)) gut++; verlust += r.verlust; }
  return { n, gut, verlust };
}

function renderCoach() {
  const idx = gezeigterEintrag(), r = idx >= 0 ? coach.verlauf[idx] : null;
  $('verlauf-knopf').textContent = coach.verlauf.length ? `Verlauf (${coach.verlauf.length})` : 'Verlauf';
  const kasten = $('coach');
  if (!r) {
    kasten.dataset.art = $('urteil').dataset.art = 'leer';
    $('urteil-bild').toggleAttribute('hidden', true);
    $('urteil-titel').textContent = 'Coach';
    $('urteil-wo').hidden = $('vergleich').hidden = $('urteil-zahlen').hidden = true;
    $('urteil-grund').hidden = false;
    $('urteil-grund').textContent = 'Triff deine erste Entscheidung. Danach steht hier, ob sie optimal war und was besser gewesen wäre.';
    return;
  }
  kasten.dataset.art = $('urteil').dataset.art = r.urteil;
  if (coachNeu) { kasten.classList.remove('neu'); void kasten.offsetWidth; kasten.classList.add('neu'); coachNeu = false; }
  $('urteil-bild').toggleAttribute('hidden', false);
  $('urteil-zeichen').setAttribute('href', istFehler(r) ? '#z-kreuz' : '#z-haken');
  $('urteil-titel').textContent = r.titel;
  $('urteil-wo').hidden = false;
  const marke = $('urteil-marke');
  marke.hidden = !istFehler(r);
  marke.textContent = `−${punkteText(r.verlust)} Prozentpunkte`;
  $('urteil-ort').textContent = `${idx === coach.verlauf.length - 1 ? '' : `Entscheidung ${r.nr} von ${coach.verlauf.length} · `}Runde ${r.runde} · ${KARTEN_NAME[r.karte]}${r.punkte ? ` · ${zahlDE(r.punkte)} im Zug` : ''}`;
  const vg = $('vergleich');
  vg.hidden = false;
  let html = `<span class="wer">Du</span>${miniWuerfel(r.wurf, r.duPos)}<span class="was"></span>`;
  if (istFehler(r) || r.urteil === 'gleich') html += `<span class="wer">${r.urteil === 'gleich' ? 'Solver' : 'Besser'}</span>${miniWuerfel(r.wurf, r.bestPos)}<span class="was"></span>`;
  vg.innerHTML = html;
  const was = vg.querySelectorAll('.was');
  was[0].textContent = r.duKurz;
  if (was[1]) was[1].textContent = r.bestKurz;
  $('urteil-grund').hidden = !r.grund;
  $('urteil-grund').textContent = r.grund || '';
  $('urteil-zahlen').hidden = !r.zahlen;
  $('urteil-zahlen').textContent = r.zahlen || '';
}

function renderVerlauf() {
  const p = partieZahlen();
  $('ver-anzahl').textContent = String(p.n);
  $('ver-optimal').textContent = p.n ? String(p.gut) : '–';
  $('ver-verlust').textContent = punkteText(p.verlust);
  $('verlauf-leer').hidden = p.n > 0;
  const liste = $('verlauf-liste');
  liste.textContent = '';
  for (let i = coach.verlauf.length - 1; i >= 0; i--) {
    const r = coach.verlauf[i];
    const li = document.createElement('li'), b = document.createElement('button');
    b.type = 'button'; b.dataset.eintrag = String(i);
    b.innerHTML = `${miniWuerfel(r.wurf, r.duPos)}<span><span class="wo"></span><span class="tat"></span></span><span class="note"></span>`;
    b.querySelector('.wo').textContent = `Runde ${r.runde} · ${KARTEN_NAME[r.karte]}`;
    b.querySelector('.tat').textContent = r.duKurz;
    const note = b.querySelector('.note');
    note.dataset.art = r.urteil;
    note.textContent = istFehler(r) ? `−${punkteText(r.verlust)}` : 'optimal';
    li.appendChild(b); liste.appendChild(li);
  }
}

function neuesTraining() {
  abbrechen();
  beschaeftigt = false; auswahl = []; endeGezeigt = -1; dpKey = '';
  coach.verlauf = []; coach.zeige = -1; coach.chance = null; coach.gezaehlt = false;
  merkeCoach();
  schliesse();
  S.neuesSpiel();
}

// ---------- Menü ----------

function platzZeile(p, i, mitKnopf) {
  const li = document.createElement('li');
  const weg = S.art === 'online' && p.art === 'mensch' && !p.auto && !S.istDa(p.id);
  li.dataset.weg = String(weg);
  li.innerHTML = '<i class="punkt"></i><span class="wer"><b></b><small></small></span>';
  li.querySelector('.punkt').style.setProperty('--farbe', `var(--p${i})`);
  li.querySelector('b').textContent = p.id === S.ich.id ? `${p.name} (du)` : p.name;
  const info = [];
  if (p.chef) info.push('Gastgeber');
  if (p.art === 'bot') info.push('Bot');
  else if (p.weg) info.push('hat den Tisch verlassen, ein Bot würfelt');
  else if (p.auto) info.push('ein Bot würfelt gerade');
  else if (weg) info.push('gerade nicht da');
  if (p.siege) info.push(`${p.siege} ${p.siege === 1 ? 'Sieg' : 'Siege'}`);
  li.querySelector('small').textContent = info.join(' · ');
  if (mitKnopf) {
    const k = document.createElement('button');
    k.type = 'button'; k.className = 'textknopf'; k.textContent = mitKnopf.text; k.dataset.was = mitKnopf.was; k.dataset.platz = String(i);
    li.appendChild(k);
  }
  return li;
}

function renderMenue() {
  const online = S.art === 'online', l = S.lage, st = S.stand;
  $('menue-h').textContent = online ? 'Der Tisch' : 'Training';
  $('menue-spieler').hidden = !online;
  if (online) {
    const liste = $('menue-plaetze');
    liste.textContent = '';
    st.plaetze.forEach((p, i) => {
      // Ein Bot kann für jeden einspringen, der gerade nicht da ist; der Gastgeber darf das für jeden Platz
      // (auch wenn das Handy an ist und nur niemand hinsieht), und jeder für sich selbst.
      let knopf = null;
      const selbst = p.art === 'mensch' && !p.auto;
      const weg = selbst && !S.istDa(p.id);
      if (st.phase === 'spiel' && l.platz >= 0 && selbst && (weg || l.chef || i === l.platz)) knopf = { text: i === l.platz ? 'Bot für mich' : 'Bot würfeln lassen', was: 'vertreten' };
      else if (st.phase === 'spiel' && l.platz < 0 && p.art === 'bot') knopf = { text: 'Einsteigen', was: 'uebernehmen' };
      liste.appendChild(platzZeile(p, i, knopf));
    });
  }
  $('neu-knopf').hidden = online;
  $('menue-bilanz').hidden = online;
  $('menue-vibration').hidden = !online || !navigator.vibrate;
  $('tempo-lab').textContent = online ? 'Tempo, wenn andere würfeln' : 'Tempo des Bots';
  $('tempo-sofort').hidden = online;
  $('menue-lobby').hidden = !online || !l.chef || st.phase === 'lobby';
  $('menue-verlassen').hidden = !online || l.platz < 0 || !!P(l.platz).weg;
  for (const k of document.querySelectorAll('[data-tempo]')) k.setAttribute('aria-pressed', String(H.einst.tempo === k.dataset.tempo || (online && H.einst.tempo === 'sofort' && k.dataset.tempo === 'schnell')));
  for (const k of document.querySelectorAll('[data-vib]')) k.setAttribute('aria-pressed', String((H.einst.vib === 'aus' ? 'aus' : 'an') === k.dataset.vib));
  if (!online) {
    const b = coach.bilanz;
    $('bil-spiele').textContent = String(b.spiele);
    $('bil-siege').textContent = String(b.siege);
    $('bil-quote').textContent = b.entscheidungen ? `${Math.round(100 * b.optimal / b.entscheidungen)}\u00a0%` : '–';
    $('bil-quote').parentElement.hidden = !mitCoach;
  }
}

// ---------- Für die App ----------

export const tisch = {
  /** Den Spieltisch für diese Sitzung aufbauen und zeigen, wie er gerade steht. */
  zeige(sitzung, hilfen) {
    S = sitzung; H = hilfen;
    abbrechen();
    inRuhe = false; beschaeftigt = false; auswahl = []; endeGezeigt = -1; dpKey = '';
    sicht.b = null; sicht.band = null; sicht.zeile = ''; sicht.minus = {};
    mitCoach = training() && !!(H.coach && H.coach());
    $('coach').hidden = !mitCoach;
    $('spiel-fuss').textContent = mitCoach ? 'Der Coach rechnet mit einem Solver für zwei Spieler. Am Online-Tisch gibt es ihn nicht.' : '';
    if (training()) ladeCoach(); else coach = null;
    if (S.stand) ruhe();
  },
  bilder(bilder, info) {
    if (!S) return;
    // Zu viel verpasst (App war im Hintergrund): nicht alles nachspielen, sondern zum Stand springen.
    if (bilder.length + schlange.length > 30) { abbrechen(); ruhe(); return; }
    // Kommen die Bilder der eigenen Aktion, ist sie angekommen: Ab jetzt zeigt der Tisch wieder, was passiert.
    if (info && info.eigen) beschaeftigt = false;
    for (const b of bilder) schlange.push({ b, eigen: !!(info && info.eigen) });
    abspielen();
  },
  sprung() {
    if (!S) return;
    abbrechen();
    beschaeftigt = false; auswahl = [];
    ruhe();
  },
  /** Der Stand hat sich geändert. Kommen dazu Bilder, zeigen die es; sonst neu zeichnen (Plätze, Namen). */
  stand() {
    if (!S || !S.stand) return;
    if (S.stand.phase === 'spiel' && blattOffen() === 'blatt-ende') schliesse();
    if (blattOffen() === 'blatt-menue') renderMenue();
    setTimeout(() => { if (S && !spielt && !schlange.length && !beschaeftigt) ruhe(); else if (S && sicht.b) { renderBand(); renderTafel(); } }, 0);
  },
  status() { if (S && sicht.b) renderBand(); },
  anwesend() {
    if (!S || !sicht.b) return;
    renderTafel();
    if (inRuhe) renderKnoepfe();
    if (blattOffen() === 'blatt-menue') renderMenue();
  },
  verbirg() { abbrechen(); S = null; },
};

// ---------- Verdrahten ----------

$('wurf').addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-pos]');
  if (b && !b.disabled) tippe(Number(b.dataset.pos));
});
$('alle-knopf').addEventListener('click', waehleAlles);
for (const id of ['k-links', 'k-rechts']) {
  $(id).addEventListener('click', () => {
    const aktion = $(id).dataset.aktion;
    if (aktion === 'ziehen') { if (inRuhe && !beschaeftigt && S.lage.amZug) tue({ art: 'karte' }); } else entscheideMensch(aktion);
  });
}
function tischAktion(was, platz) {
  if (!S) return;
  if (was === 'ueberspringen') ueberspringen = true;
  else if (was === 'ergebnis') { endeGezeigt = -1; zeigeEnde(); }
  else if (was === 'vertreten') S.tu({ art: 'vertreten', platz: Number.isInteger(platz) ? platz : sicht.b.platz }).catch((e) => toast(e.message));
  else if (was === 'zurueck') S.tu({ art: 'zurueck' }).catch((e) => toast(e.message));
  else if (was === 'uebernehmen') S.tu({ art: 'uebernehmen', platz, name: H.ich().name }).then(() => schliesse(), (e) => toast(e.message));
  else if (was === 'start') H.zurStartseite();
  else if (was === 'neuladen') location.reload();
}
$('warte-knopf').addEventListener('click', () => tischAktion($('warte-knopf').dataset.was));
$('spiel-band-knopf').addEventListener('click', () => tischAktion($('spiel-band-knopf').dataset.was, Number($('spiel-band-knopf').dataset.platz)));
$('menue-plaetze').addEventListener('click', (ev) => {
  const k = ev.target.closest('[data-was]');
  if (k) tischAktion(k.dataset.was, Number(k.dataset.platz));
});
$('menue-knopf').addEventListener('click', () => oeffne('blatt-menue'));
// Die Rückfragen („Ja, beenden“) gehen nur beim Öffnen und Schließen zu – nicht bei jedem Neuzeichnen, sonst
// verschwänden sie unter dem Finger, sobald am Tisch jemand nachsieht.
const fragenZu = () => { for (const id of ['neu-frage', 'lobby-frage', 'verlassen-frage']) $(id).hidden = true; };
beiBlatt('blatt-menue', () => { fragenZu(); if (S) renderMenue(); });
beiBlatt('blatt-verlauf', () => { if (S && coach) renderVerlauf(); });
beimZumachen(fragenZu);
$('verlauf-knopf').addEventListener('click', () => oeffne('blatt-verlauf'));
$('verlauf-liste').addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-eintrag]');
  if (!b) return;
  coach.zeige = Number(b.dataset.eintrag);
  schliesse(); renderCoach();
  $('urteil').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
});
$('neu-knopf').addEventListener('click', () => {
  const sp = S.stand.spiel;
  if (sp && !sp.ende && (sp.zugNr > 1 || coach.verlauf.length)) $('neu-frage').hidden = false; else neuesTraining();
});
$('neu-ja').addEventListener('click', neuesTraining);
$('ende-neu').addEventListener('click', () => {
  if (training()) neuesTraining(); else S.tu({ art: 'nochmal' }).catch((e) => toast(e.message));
});
$('ende-lobby').addEventListener('click', () => S.tu({ art: 'lobby' }).then(() => schliesse(), (e) => toast(e.message)));
$('ende-verlauf').addEventListener('click', () => oeffne('blatt-verlauf'));
$('menue-lobby').addEventListener('click', () => {
  if (S.stand.phase === 'spiel') $('lobby-frage').hidden = false; else S.tu({ art: 'lobby' }).then(() => schliesse(), (e) => toast(e.message));
});
$('lobby-ja').addEventListener('click', () => S.tu({ art: 'lobby' }).then(() => schliesse(), (e) => toast(e.message)));
$('menue-verlassen').addEventListener('click', () => { $('verlassen-frage').hidden = false; });
$('verlassen-ja').addEventListener('click', () => { schliesse(); H.verlassen(); });
$('menue-start').addEventListener('click', () => { schliesse(); H.zurStartseite(); });
$('menue-einladen').addEventListener('click', () => H.teilen($('menue-link')));
for (const k of document.querySelectorAll('[data-tempo]')) k.addEventListener('click', () => { H.einst.tempo = k.dataset.tempo; H.merke(); renderMenue(); if (sicht.b) renderKnoepfe(); });
for (const k of document.querySelectorAll('[data-vib]')) k.addEventListener('click', () => { H.einst.vib = k.dataset.vib; H.merke(); renderMenue(); if (k.dataset.vib === 'an') vibriere(); });
