/*
 * Kleine Helfer für die Oberfläche: Elemente holen, Würfel zeichnen, Blätter (von unten) öffnen und
 * schließen, eine kurze Meldung am unteren Rand.
 */
export const $ = (id) => document.getElementById(id);

/** Tests setzen window.__TUTTO_TEST vor dem Laden: {tempo: 0} lässt alle Pausen weg. */
export const TEST = globalThis.__TUTTO_TEST || null;

/** Eine Augenzahl, die sicher 1 bis 6 ist – der Stand eines Online-Tischs kommt von fremden Handys. */
export const augen = (a) => Math.min(6, Math.max(1, Math.trunc(Number(a)) || 1));
/** Ein Würfel als SVG. klasse kommt nur aus dem eigenen Code. */
export const wuerfelSVG = (a, klasse) => `<svg${klasse ? ` class="${klasse}"` : ''} aria-hidden="true"><use href="#d${augen(a)}"/></svg>`;

let offenesBlatt = null, fokusVorher = null;
const beimOeffnen = {}, beimSchliessen = [];

/** fn läuft jedes Mal, bevor das Blatt aufgeht (zum Füllen). */
export function beiBlatt(id, fn) { beimOeffnen[id] = fn; }
export function beimZumachen(fn) { beimSchliessen.push(fn); }
export const blattOffen = () => offenesBlatt;

export function oeffne(id) {
  if (!offenesBlatt) fokusVorher = document.activeElement;
  for (const b of document.querySelectorAll('.blatt')) b.hidden = b.id !== id;
  offenesBlatt = id;
  $('schleier').hidden = false;
  if (beimOeffnen[id]) beimOeffnen[id]();
  const zu = $(id).querySelector('[data-zu]');
  if (zu) zu.focus();
}

export function schliesse() {
  if (!offenesBlatt) return;
  $('schleier').hidden = true;
  offenesBlatt = null;
  for (const fn of beimSchliessen) fn();
  if (fokusVorher && document.contains(fokusVorher)) fokusVorher.focus();
}

let toastUhr = 0;
export function toast(text, ms = 3600) {
  const el = $('toast');
  el.textContent = text;
  el.hidden = false;
  clearTimeout(toastUhr);
  toastUhr = setTimeout(() => { el.hidden = true; }, ms);
}

document.addEventListener('click', (ev) => {
  const auf = ev.target.closest('[data-blatt]');
  if (auf) { oeffne(auf.dataset.blatt); return; }
  if (ev.target === $('schleier') || ev.target.closest('[data-zu]')) schliesse();
});
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') schliesse(); });
