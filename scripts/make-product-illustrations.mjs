// Draws one simple illustration per sample product into the web app's public folder.
// Run after changing the sample catalog: node scripts/make-product-illustrations.mjs
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { sampleImagePath, sampleProducts } from '../apps/api/src/database/seed/catalog-data.ts';

const PUBLIC = new URL('../apps/web/public', import.meta.url).href;
// This folder holds only what this script draws.
const OUTPUT = new URL('../apps/web/public/images/products/', import.meta.url);

const PLUM = '#2B1B3D';
const CREAM = '#FFF7EC';
const CORAL = '#FF5A5F';
const SUNNY = '#FFC93C';
const MINT = '#2EC4A6';
const GRAPE = '#6C4CF1';
const TINTS = ['#FFD0D2', '#BDEDE3', '#FFE9A8', '#D9CFFF'];
/** The background that goes with each variant color. */
const TINT_OF = /** @type {Record<string, string>} */ ({
  [CORAL]: '#FFD0D2',
  [MINT]: '#BDEDE3',
  [SUNNY]: '#FFE9A8',
  [GRAPE]: '#D9CFFF',
});
// For a "Standard" variant that sits beside colored ones, to look unlike all of them.
const PLAIN_TINT = '#E6DFEF';

/** Shapes on a 100 by 100 canvas. `main` is the product's own color. */
const SHAPES = /** @type {Record<string, (main: string) => string>} */ ({
  candle: (main) =>
    `<path d="M50 8c12 14 8 24 0 24s-12-10 0-24z" fill="${SUNNY}"/><rect x="48" y="30" width="4" height="10" fill="${PLUM}"/><rect x="24" y="38" width="52" height="54" rx="10" fill="${main}"/><rect x="24" y="56" width="52" height="18" fill="${CREAM}"/>`,
  mug: (main) =>
    `<path d="M68 40h8a14 14 0 010 28h-8" fill="none" stroke="${main}" stroke-width="8"/><rect x="18" y="28" width="54" height="58" rx="14" fill="${main}"/><circle cx="34" cy="50" r="6" fill="${SUNNY}"/><circle cx="55" cy="66" r="9" fill="${CREAM}"/>`,
  plant: (main) =>
    `<path d="M50 60C20 55 18 30 24 18c18 2 28 20 26 42zM50 60c28-4 32-26 28-40-18 2-30 18-28 40z" fill="${MINT}"/><path d="M28 58h44l-7 32H35z" fill="${main}"/>`,
  box: (main) =>
    `<rect x="16" y="40" width="68" height="48" rx="8" fill="${main}"/><rect x="12" y="30" width="76" height="16" rx="6" fill="${CORAL}"/><rect x="44" y="30" width="12" height="58" fill="${PLUM}"/><path d="M50 30C36 6 20 22 34 28zM50 30c14-24 30-8 16-2z" fill="${PLUM}"/>`,
  poster: (main) =>
    `<rect x="22" y="10" width="56" height="80" rx="4" fill="${main}"/><circle cx="50" cy="42" r="18" fill="${CREAM}"/><circle cx="34" cy="22" r="2" fill="${SUNNY}"/><circle cx="66" cy="68" r="3" fill="${SUNNY}"/><circle cx="38" cy="72" r="2" fill="${SUNNY}"/><rect x="34" y="78" width="32" height="4" rx="2" fill="${CREAM}"/>`,
  puzzle: (main) =>
    `<path d="M18 22h22c-4-14 20-14 16 0h24v22c14-4 14 20 0 16v22H56c4-14-20-14-16 0H18V60c14 4 14-20 0-16z" fill="${main}"/>`,
  blanket: (main) =>
    `<rect x="14" y="30" width="72" height="48" rx="10" fill="${main}"/><path d="M14 46h72M14 62h72" stroke="${CREAM}" stroke-width="5"/><path d="M22 78v10M36 78v10M50 78v10M64 78v10M78 78v10" stroke="${main}" stroke-width="4" stroke-linecap="round"/>`,
  book: (main) =>
    `<rect x="22" y="14" width="56" height="72" rx="6" fill="${main}"/><rect x="30" y="14" width="4" height="72" fill="${PLUM}"/><rect x="42" y="30" width="26" height="14" rx="4" fill="${CREAM}"/><path d="M62 14v26l6-5 6 5V14z" fill="${SUNNY}"/>`,
  coffee: (main) =>
    `<path d="M32 30h32l8 54H24z" fill="${main}"/><path d="M66 42c18-4 18 26 4 28" fill="none" stroke="${main}" stroke-width="6"/><path d="M32 34L14 24l16 26z" fill="${main}"/><rect x="36" y="18" width="24" height="12" rx="6" fill="${PLUM}"/><rect x="30" y="56" width="36" height="8" fill="${SUNNY}"/>`,
  bottle: (main) =>
    `<rect x="40" y="10" width="20" height="14" rx="4" fill="${PLUM}"/><path d="M40 24h20c0 8 12 10 12 22v36a8 8 0 01-8 8H36a8 8 0 01-8-8V46c0-12 12-14 12-22z" fill="${main}"/><rect x="28" y="54" width="44" height="18" fill="${CREAM}"/>`,
  frame: (main) =>
    `<rect x="14" y="18" width="72" height="64" rx="6" fill="${main}"/><rect x="24" y="28" width="52" height="44" fill="${CREAM}"/><circle cx="62" cy="40" r="6" fill="${SUNNY}"/><path d="M24 72l18-24 12 15 8-8 14 17z" fill="${MINT}"/>`,
  teddy: (main) =>
    `<circle cx="30" cy="22" r="11" fill="${main}"/><circle cx="70" cy="22" r="11" fill="${main}"/><circle cx="50" cy="40" r="27" fill="${main}"/><ellipse cx="50" cy="76" rx="24" ry="18" fill="${main}"/><circle cx="41" cy="35" r="3" fill="${PLUM}"/><circle cx="59" cy="35" r="3" fill="${PLUM}"/><ellipse cx="50" cy="48" rx="11" ry="8" fill="${CREAM}"/><path d="M50 62l-12-6v12zM50 62l12-6v12z" fill="${PLUM}"/>`,
  basket: (main) =>
    `<path d="M28 48c0-40 44-40 44 0" fill="none" stroke="${PLUM}" stroke-width="5"/><path d="M14 46h72L76 88H24z" fill="${main}"/><circle cx="36" cy="46" r="10" fill="${CORAL}"/><circle cx="60" cy="44" r="12" fill="${MINT}"/><path d="M20 62h60M24 76h52" stroke="${CREAM}" stroke-width="4"/>`,
  blocks: () =>
    `<rect x="16" y="54" width="32" height="32" rx="5" fill="${CORAL}"/><rect x="52" y="54" width="32" height="32" rx="5" fill="${GRAPE}"/><rect x="34" y="20" width="32" height="32" rx="5" fill="${MINT}"/><circle cx="50" cy="36" r="8" fill="${CREAM}"/>`,
  kite: (main) =>
    `<path d="M50 8l28 30-28 36-28-36z" fill="${main}"/><path d="M50 8v66M22 38h56" stroke="${CREAM}" stroke-width="3"/><path d="M50 74c-10 8 12 10 0 20" fill="none" stroke="${PLUM}" stroke-width="3"/>`,
  palette: () =>
    `<path d="M50 14c52 0 52 70 6 60-12-3-4 14-16 14C2 84 2 14 50 14z" fill="#FFFFFF"/><circle cx="32" cy="36" r="8" fill="${CORAL}"/><circle cx="52" cy="29" r="8" fill="${SUNNY}"/><circle cx="71" cy="40" r="8" fill="${MINT}"/><circle cx="29" cy="60" r="8" fill="${GRAPE}"/>`,
  cards: (main) =>
    `<rect x="22" y="22" width="40" height="58" rx="6" fill="${CORAL}" transform="rotate(-12 42 51)"/><rect x="38" y="20" width="40" height="58" rx="6" fill="${main}" transform="rotate(10 58 49)"/><circle cx="58" cy="49" r="10" fill="${CREAM}"/>`,
  lamp: (main) =>
    `<path d="M30 14h34l14 30H16z" fill="${main}"/><path d="M47 44v36" stroke="${PLUM}" stroke-width="6"/><rect x="28" y="80" width="38" height="10" rx="5" fill="${PLUM}"/><circle cx="47" cy="50" r="6" fill="${SUNNY}"/>`,
  earbuds: (main) =>
    `<rect x="20" y="46" width="60" height="42" rx="18" fill="${main}"/><circle cx="34" cy="26" r="11" fill="${PLUM}"/><rect x="38" y="26" width="7" height="24" rx="3" fill="${PLUM}"/><circle cx="66" cy="26" r="11" fill="${PLUM}"/><rect x="55" y="26" width="7" height="24" rx="3" fill="${PLUM}"/><circle cx="50" cy="68" r="4" fill="${CREAM}"/>`,
  jar: (main) =>
    `<circle cx="36" cy="22" r="10" fill="${main}"/><circle cx="62" cy="18" r="11" fill="${SUNNY}"/><circle cx="50" cy="32" r="9" fill="${CORAL}"/><rect x="28" y="40" width="44" height="50" rx="10" fill="#FFFFFF"/><rect x="28" y="40" width="44" height="9" fill="${PLUM}"/><rect x="38" y="60" width="24" height="16" rx="3" fill="${main}"/>`,
});

// Checked first, so that a mistake does not leave the folder half drawn.
const unknown = sampleProducts.filter((product) => !SHAPES[product.art]);
if (unknown.length > 0) {
  throw new Error(`No illustration shape for: ${unknown.map((product) => product.art).join(', ')}`);
}

mkdirSync(OUTPUT, { recursive: true });
// Removes pictures that are no longer drawn, for example after a variant is renamed.
for (const file of readdirSync(OUTPUT)) {
  if (file.endsWith('.svg')) rmSync(join(fileURLToPath(OUTPUT), file));
}

let count = 0;
for (const [index, product] of sampleProducts.entries()) {
  const draw = /** @type {(main: string) => string} */ (SHAPES[product.art]);
  const several = product.variants.length > 1;
  const ownTint = TINTS[index % TINTS.length];

  for (const variant of product.variants) {
    const main = variant.colorHex ?? (several ? PLUM : GRAPE);
    const matching = variant.colorHex ? TINT_OF[variant.colorHex] : undefined;
    const tint = matching ?? (several ? PLAIN_TINT : ownTint);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="${tint}"/><g transform="translate(10 10)">${draw(main)}</g></svg>\n`;
    writeFileSync(new URL(`${PUBLIC}${sampleImagePath(product, variant)}`), svg);
    count += 1;
  }
}
process.stdout.write(`Wrote ${count} illustrations to ${fileURLToPath(OUTPUT)}\n`);
