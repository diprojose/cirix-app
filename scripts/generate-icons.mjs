/**
 * Generates the home screen icons of the Cirix app: the official symbol in red
 * on white, drawn from the vector in public/brand/favicon.svg. Businesses draw
 * their own icons in /api/app/<slug>/icon; browser tabs use generate-favicon.mjs.
 *
 * Every icon is a full, opaque square: iPhone and Android round the corners
 * themselves, and iPhone paints transparent pixels black.
 *
 * After changing the artwork, raise APP_ICON_VERSION in lib/pwa/cirix-icons.ts.
 * Run from the repository root: node scripts/generate-icons.mjs
 */
import { readFileSync } from "node:fs";
import sharp from "sharp";

const RED = "#E5002B";
const WHITE = "#FFFFFF";

const source = readFileSync("public/brand/favicon.svg", "utf8");
const symbolSvg = source.replace(/<rect[^>]*\/>/, "").replaceAll(WHITE, RED);
if (symbolSvg.includes("<rect") || !symbolSvg.includes(RED)) throw new Error("Unexpected artwork in favicon.svg");
const symbol = await sharp(Buffer.from(symbolSvg), { density: 300 }).png().trim().toBuffer();
const { width, height } = await sharp(symbol).metadata();

/**
 * The symbol is a triangle pointing right. Centred by its box it looks pushed to
 * the left, and centred by its three corners, to the right: the point halfway
 * between both looks centred. `radius` reaches the farthest corner from there.
 */
const cornersCentreX = (width ** 2 - (height / 2) ** 2) / (2 * width);
const centreX = (cornersCentreX + width / 2) / 2;
const radius = Math.hypot(centreX, height / 2);

/** `diameter` is the share of the icon that circle takes. */
async function writeIcon(path, size, diameter) {
  const scale = (size * diameter) / 2 / radius;
  const input = await sharp(symbol).resize({ height: Math.round(height * scale) }).toBuffer();
  await sharp({ create: { width: size, height: size, channels: 3, background: WHITE } })
    .composite([{
      input,
      left: Math.round(size / 2 - centreX * scale),
      top: Math.round((size - height * scale) / 2),
    }])
    .removeAlpha()
    .png({ compressionLevel: 9 })
    .toFile(path);
  console.log(`wrote ${path} (${size}x${size})`);
}

// iPhone. Next.js serves app/apple-icon.png by convention; the layout links the other.
await writeIcon("app/apple-icon.png", 180, 0.88);
await writeIcon("public/brand/apple-touch-icon.png", 180, 0.88);
// Android and desktop.
await writeIcon("public/icon-192x192.png", 192, 0.88);
await writeIcon("public/icon-512x512.png", 512, 0.88);
// Android may crop these to a circle 80% wide; the symbol stays inside it.
await writeIcon("public/icon-maskable-192x192.png", 192, 0.8);
await writeIcon("public/icon-maskable-512x512.png", 512, 0.8);
