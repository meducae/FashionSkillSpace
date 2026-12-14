import "server-only";
/**
 * The closing slide's QR code, designed but scannable (D-021). Error correction H (up to 30 % recovery), dot modules,
 * rounded finder eyes, a quiet zone of three modules and the ATELIER mark in a cleared centre that covers about 5 % of
 * the symbol. Dark on light only: phone cameras need the contrast. Verified by decoding the rendered slide
 * (scripts/presentation-check.mjs reads it back with the browser's BarcodeDetector).
 */
import { encode } from "uqr";

const INK = "#0b0c0e"; // --a-bg
const PAPER = "#f2efe9"; // --a-surface-inverse
const EMBER = "#ff6b35"; // --a-accent, used once: the mark's dot
const QUIET = 3;

function roundRect(x: number, y: number, w: number, h: number, r: number): string {
  return (
    `M${x + r},${y}H${x + w - r}A${r},${r} 0 0 1 ${x + w},${y + r}V${y + h - r}A${r},${r} 0 0 1 ${x + w - r},${y + h}` +
    `H${x + r}A${r},${r} 0 0 1 ${x},${y + h - r}V${y + r}A${r},${r} 0 0 1 ${x + r},${y}Z`
  );
}

export function designedQrSvg(text: string): string {
  const { data, size: n } = encode(text, { ecc: "H", border: 0 });
  const total = n + QUIET * 2;
  // Centre cut-out: an odd number of modules, about a fifth of the width (≈ 5 % of the area).
  let cut = Math.max(5, Math.round(n * 0.22));
  if (cut % 2 === 0) cut += 1;
  const c0 = Math.floor((n - cut) / 2);
  const c1 = c0 + cut;
  const inCut = (x: number, y: number) => x >= c0 && x < c1 && y >= c0 && y < c1;
  const inEye = (x: number, y: number) => (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);

  const dots: string[] = [];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (!data[y][x] || inEye(x, y) || inCut(x, y)) continue;
      dots.push(`<circle cx="${x + QUIET + 0.5}" cy="${y + QUIET + 0.5}" r="0.45"/>`);
    }
  }
  const eye = (ex: number, ey: number) => {
    const X = ex + QUIET;
    const Y = ey + QUIET;
    return (
      `<path fill-rule="evenodd" d="${roundRect(X, Y, 7, 7, 2.1)}${roundRect(X + 1, Y + 1, 5, 5, 1.3)}"/>` +
      `<rect x="${X + 2}" y="${Y + 2}" width="3" height="3" rx="0.9"/>`
    );
  };
  const eyes = eye(0, 0) + eye(n - 7, 0) + eye(0, n - 7);

  const m = cut - 1; // half a module of clear space on each side of the mark
  const mx = c0 + QUIET + 0.5;
  const mark =
    `<rect x="${mx}" y="${mx}" width="${m}" height="${m}" rx="${(m * 0.3).toFixed(2)}" fill="${INK}"/>` +
    `<text x="${mx + m * 0.47}" y="${mx + m * 0.74}" text-anchor="middle" fill="${PAPER}" font-weight="800" ` +
    `font-size="${(m * 0.7).toFixed(2)}" style="font-family:var(--font-display),sans-serif">A</text>` +
    `<circle cx="${mx + m * 0.8}" cy="${mx + m * 0.72}" r="${(m * 0.09).toFixed(2)}" fill="${EMBER}"/>`;

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" shape-rendering="geometricPrecision">` +
    `<rect width="${total}" height="${total}" rx="${QUIET * 0.8}" fill="${PAPER}"/>` +
    `<g fill="${INK}">${dots.join("")}${eyes}</g>${mark}</svg>`
  );
}
