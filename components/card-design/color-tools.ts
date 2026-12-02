/**
 * Pure helpers behind the card colour picker: reading a colour typed or copied
 * by the owner, and finding the main colours of their logo so the card can
 * match the brand exactly.
 */

const hex2 = (value: number) => Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, "0");

/**
 * A colour as the card stores it (`#rrggbb`, lowercase), from what an owner might
 * paste: `#1C5AAE`, `1c5aae`, `#15a`, or `rgb(28, 90, 174)` from a design tool.
 * Returns null for anything else.
 */
export function parseColor(input: string): string | null {
  const text = input.trim().toLowerCase();
  const hex = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/.exec(text);
  if (hex) {
    const digits = hex[1].length === 3 ? [...hex[1]].map((digit) => digit + digit).join("") : hex[1];
    return `#${digits}`;
  }
  const rgb = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(?:,\s*[\d.]+\s*)?\)$/.exec(text);
  if (rgb) {
    const channels = rgb.slice(1, 4).map(Number);
    if (channels.every((channel) => channel <= 255)) return `#${channels.map(hex2).join("")}`;
  }
  return null;
}

/**
 * The main colours of a picture, most common first, from its RGBA pixels (as a
 * canvas returns them). Transparent pixels and near-white or near-black
 * background are skipped, and similar shades are grouped so a logo yields its
 * few brand colours rather than every anti-aliased edge.
 */
export function dominantColors(pixels: Uint8ClampedArray | readonly number[], max = 5): string[] {
  const buckets = new Map<number, { count: number; r: number; g: number; b: number }>();
  for (let index = 0; index + 3 < pixels.length; index += 4) {
    const [r, g, b, a] = [pixels[index], pixels[index + 1], pixels[index + 2], pixels[index + 3]];
    if (a < 200) continue;
    const brightest = Math.max(r, g, b);
    const darkest = Math.min(r, g, b);
    if (darkest > 235 || brightest < 20) continue;
    // 4 bits per channel: shades that differ only slightly share a bucket.
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const bucket = buckets.get(key) ?? { count: 0, r: 0, g: 0, b: 0 };
    bucket.count += 1;
    bucket.r += r;
    bucket.g += g;
    bucket.b += b;
    buckets.set(key, bucket);
  }
  const total = [...buckets.values()].reduce((sum, bucket) => sum + bucket.count, 0);
  return [...buckets.values()]
    // Ignore specks: a colour must cover at least 2% of the coloured area.
    .filter((bucket) => bucket.count >= total * 0.02)
    .sort((a, b) => b.count - a.count)
    .slice(0, max)
    .map((bucket) => `#${hex2(bucket.r / bucket.count)}${hex2(bucket.g / bucket.count)}${hex2(bucket.b / bucket.count)}`);
}
