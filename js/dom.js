/*
 * Kleine Helfer für die Oberfläche: Elemente holen, Würfel zeichnen, Blätter (von unten) öffnen und
 * schließen, eine kurze Meldung am unteren Rand.
 */
export const $ = (id) => document.getElementById(id);

/** Tests setzen window.__TUTTO_TEST vor dem Laden: {tempo: 0} lässt alle Pausen weg. */
export const TEST = globalThis.__TUTTO_TEST || null;

/** Keine Bewegung: in Tests (dort zählt nur, was am Ende dasteht) und wenn jemand sie am Gerät abgestellt hat. */
const wenigBewegung = globalThis.matchMedia ? globalThis.matchMedia('(prefers-reduced-motion: reduce)') : null;
export const ruhig = () => !!TEST || !!(wenigBewegung && wenigBewegung.matches);

/** Eine Augenzahl, die sicher 1 bis 6 ist – der Stand eines Online-Tischs kommt von fremden Handys. */
export const augen = (a) => Math.min(6, Math.max(1, Math.trunc(Number(a)) || 1));
/** Ein Würfel als SVG. klasse kommt nur aus dem eigenen Code. */
export const wuerfelSVG = (a, klasse) => `<svg${klasse ? ` class="${klasse}"` : ''} aria-hidden="true"><use href="#d${augen(a)}"/></svg>`;

/**
 * Rollende Würfel wechseln ihre Augen, solange es welche gibt: finde() liefert die <use>-Elemente. Das Ergebnis
 * zeichnet erst, wer den Wurf kennt. Ohne Bewegung passiert nichts.
 */
export function rolleAugen(finde) {
  if (ruhig()) return;
  const uhr = setInterval(() => {
    const alle = finde();
    if (!alle.length) { clearInterval(uhr); return; }
    for (const u of alle) u.setAttribute('href', `#d${1 + Math.floor(Math.random() * 6)}`);
  }, 85);
}

/** Der Kreis mit dem Anfangsbuchstaben vor einem Namen; bei Bots das Bot-Zeichen. i: der Platz (seine Farbe). */
export function avatar(p, i) {
  const el = document.createElement('i');
  el.className = 'avatar';
  el.setAttribute('aria-hidden', 'true');
  el.style.setProperty('--farbe', `var(--p${i})`);
  if (p.art === 'bot') el.innerHTML = '<svg><use href="#z-bot"/></svg>';
  else el.textContent = (Array.from(String(p.name || '?'))[0] || '?').toUpperCase();
  return el;
}

let offenesBlatt = null, fokusVorher = null;
const beimOeffnen = {}, beimSchliessen = [];

/** fn läuft jedes Mal, bevor das Blatt aufgeht (zum Füllen). */
export function beiBlatt(id, fn) { beimOeffnen[id] = fn; }
export function beimZumachen(fn) { beimSchliessen.push(fn); }
export const blattOffen = () => offenesBlatt;

// Die Zurück-Taste von Android schließt erst das Blatt, nicht gleich die Seite: Dafür gibt es CloseWatcher
// (Chrome ab 126, Samsung Internet ab 28). Wo es ihn nicht gibt, bleibt es beim Kreuz und beim Tipp daneben.
let waechter = null;
function wache() {
  if (waechter || !globalThis.CloseWatcher) return;
  try {
    waechter = new globalThis.CloseWatcher();
    waechter.onclose = () => { waechter = null; schliesse(); };
  } catch { waechter = null; }
}

let zuUhr = 0;
export function oeffne(id) {
  if (!offenesBlatt) fokusVorher = document.activeElement;
  wache();
  clearTimeout(zuUhr);
  const schleier = $('schleier');
  schleier.classList.remove('geht');
  lassLos();
  for (const b of document.querySelectorAll('.blatt')) b.hidden = b.id !== id;
  offenesBlatt = id;
  schleier.hidden = false;
  if (beimOeffnen[id]) beimOeffnen[id]();
  const zu = $(id).querySelector('[data-zu]');
  if (zu) zu.focus({ preventScroll: true });
}

/** Das Blatt gleitet hinaus; für die App ist es sofort zu (blattOffen() sagt gleich „nichts offen“). */
export function schliesse() {
  if (!offenesBlatt) return;
  const schleier = $('schleier');
  offenesBlatt = null;
  if (waechter) { const w = waechter; waechter = null; w.destroy(); }
  if (ruhig()) schleier.hidden = true;
  else {
    schleier.classList.add('geht');
    clearTimeout(zuUhr);
    zuUhr = setTimeout(() => { schleier.hidden = true; schleier.classList.remove('geht'); lassLos(); }, 190);
  }
  for (const fn of beimSchliessen) fn();
  if (fokusVorher && document.contains(fokusVorher)) fokusVorher.focus({ preventScroll: true });
}

// Ein Blatt lässt sich am Kopf nach unten wegziehen, wie überall am Handy: weit genug (oder mit Schwung), dann
// geht es zu, sonst federt es zurück.
const lassLos = () => { for (const b of document.querySelectorAll('.blatt')) { b.style.transform = ''; b.classList.remove('zieht', 'federt'); } };
let zug = null;
document.addEventListener('pointerdown', (ev) => {
  const kopf = ev.target.closest('.blatt-kopf');
  if (!kopf || !offenesBlatt || ev.target.closest('button')) return;
  zug = { blatt: kopf.closest('.blatt'), y0: ev.clientY, dy: 0, t0: ev.timeStamp, id: ev.pointerId };
  zug.blatt.classList.remove('federt');
  zug.blatt.classList.add('zieht');
});
document.addEventListener('pointermove', (ev) => {
  if (!zug || ev.pointerId !== zug.id) return;
  zug.dy = Math.max(0, ev.clientY - zug.y0);
  zug.blatt.style.transform = zug.dy ? `translateY(${zug.dy}px)` : '';
});
function zugVorbei(ev) {
  if (!zug || ev.pointerId !== zug.id) return;
  const { blatt, dy, t0 } = zug;
  zug = null;
  if (dy > 110 || (dy > 30 && dy / Math.max(1, ev.timeStamp - t0) > 0.6)) { schliesse(); return; }
  blatt.classList.remove('zieht'); blatt.classList.add('federt');
  blatt.style.transform = '';
}
document.addEventListener('pointerup', zugVorbei);
document.addEventListener('pointercancel', zugVorbei);

let toastUhr = 0;
export function toast(text, ms = 3600) {
  const el = $('toast');
  el.textContent = text;
  el.hidden = false;
  el.classList.remove('an'); void el.offsetWidth; el.classList.add('an');
  clearTimeout(toastUhr);
  toastUhr = setTimeout(() => { el.hidden = true; }, ms);
}

document.addEventListener('click', (ev) => {
  const auf = ev.target.closest('[data-blatt]');
  if (auf) { oeffne(auf.dataset.blatt); return; }
  if (ev.target === $('schleier') || ev.target.closest('[data-zu]')) schliesse();
});
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') schliesse(); });
