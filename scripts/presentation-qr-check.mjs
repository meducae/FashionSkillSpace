// Decodes the QR code on the closing slide (D-021) with the browser's own BarcodeDetector, the way a phone camera
// would read the projected slide. Usage: node scripts/presentation-qr-check.mjs <baseUrl> [out.png]
import { chromium } from "@playwright/test";
const [base, out = "deliverables/qr-slide.png"] = process.argv.slice(2);
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=metal"] });
const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
await page.goto(`${base}/demo/step/start`, { waitUntil: "networkidle" });
await page.goto(`${base}/presentation#8`, { waitUntil: "networkidle" });
await page.reload({ waitUntil: "networkidle" });
await page.waitForTimeout(2500);
await page.screenshot({ path: out });
const result = await page.evaluate(async () => {
  if (!("BarcodeDetector" in window)) return { error: "BarcodeDetector unavailable" };
  // Read the whole rendered slide as an image, not the SVG source: what the audience's cameras see.
  const svg = document.querySelector('[role="img"] svg');
  if (!svg) return { error: "no QR on the slide" };
  const img = new Image();
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(svg));
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 600;
  canvas.getContext("2d").drawImage(img, 0, 0, 600, 600);
  const codes = await new window.BarcodeDetector({ formats: ["qr_code"] }).detect(canvas);
  return { values: codes.map((c) => c.rawValue) };
});
console.log("decoded:", JSON.stringify(result));
await browser.close();
