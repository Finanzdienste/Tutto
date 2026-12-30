/*
 * Zeichnet die PNG-Symbole aus icon.svg: 180 (iPhone), 192, 512 und das randlose 512er für Android
 * („maskable“: Der Hintergrund füllt das ganze Quadrat, Android schneidet die Form selbst aus).
 *
 *   node werkzeug/icons.mjs            # mit TUTTO_CHROMIUM=<Pfad>, wenn Playwrights Browser fehlt
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const wurzel = new URL('../', import.meta.url);
const svg = readFileSync(new URL('icon.svg', wurzel), 'utf8');
const randlos = svg.replace('rx="112" fill="#2743c9"', 'fill="#2743c9"');
const browser = await chromium.launch(process.env.TUTTO_CHROMIUM ? { executablePath: process.env.TUTTO_CHROMIUM } : {});
const seite = await browser.newPage();
for (const [datei, px, bild, grund] of [['icon-180.png', 180, randlos, '#2743c9'], ['icon-192.png', 192, svg, 'transparent'], ['icon-512.png', 512, svg, 'transparent'], ['icon-maskable-512.png', 512, randlos, '#2743c9']]) {
  await seite.setViewportSize({ width: px, height: px });
  await seite.setContent(`<body style="margin:0;background:${grund}">${bild.replace('<svg ', `<svg width="${px}" height="${px}" style="display:block" `)}</body>`);
  writeFileSync(new URL(datei, wurzel), await seite.screenshot({ omitBackground: grund === 'transparent' }));
  console.log(datei);
}
await browser.close();
