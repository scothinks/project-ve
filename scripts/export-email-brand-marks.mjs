// Manual export of the email header marks from the approved vector master.
// Email clients cannot use the CSS mask that BrandSignature uses, so the mark is
// exported in the header ink colour (light mode) and canvas colour (dark mode).
import { readFileSync } from 'node:fs';
import sharp from 'sharp';

export const emailMarks = [
  { file: 'aperture-a2-ink-96.png', fill: '#252327' },
  { file: 'aperture-a2-light-96.png', fill: '#f6f3ed' },
];

export function emailMarkSvg(fill, geometry) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><path fill="${fill}" d="${geometry}"/></svg>`;
}

export function masterGeometry() {
  const master = readFileSync(new URL('../public/brand/aperture-a2.svg', import.meta.url), 'utf8');
  return master.match(/\bd="([^"]+)"/)[1];
}

if (process.argv[1] && new URL(import.meta.url).pathname === process.argv[1]) {
  const geometry = masterGeometry();
  for (const { file, fill } of emailMarks) {
    await sharp(Buffer.from(emailMarkSvg(fill, geometry))).png().toFile(new URL(`../public/brand/${file}`, import.meta.url).pathname);
  }
  console.log(`Exported ${emailMarks.length} email marks to public/brand/.`);
}
