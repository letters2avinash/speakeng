/* Renders PWA PNG icons from public/brand/logo.svg. Run: node scripts/render-icons.cjs
 * Needs Playwright with Chromium (preinstalled in the cloud sandbox). Re-run after the logo changes. */
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

(async () => {
  const svg = fs.readFileSync(path.join(__dirname, "..", "public", "brand", "logo.svg"), "utf8");
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  const outDir = path.join(__dirname, "..", "public", "icons");
  fs.mkdirSync(outDir, { recursive: true });
  const targets = [
    { file: "icon-192.png", size: 192, pad: 0 },
    { file: "icon-512.png", size: 512, pad: 0 },
    { file: "icon-maskable-512.png", size: 512, pad: 0.2 }, // maskable: keep the mark inside the safe zone
  ];
  for (const t of targets) {
    const page = await browser.newPage({ viewport: { width: t.size, height: t.size } });
    const inner = Math.round(t.size * (1 - t.pad * 2));
    const offset = Math.round(t.size * t.pad);
    const body = svg.replace(/<\?xml[^>]*\?>/, "").replace(/<!--[\s\S]*?-->/g, "")
      .replace("<svg ", `<svg width="${inner}" height="${inner}" `);
    await page.setContent(`<html><body style="margin:0;background:#0B1020;width:${t.size}px;height:${t.size}px;display:flex;align-items:center;justify-content:center"><div style="width:${inner}px;height:${inner}px;margin-left:${offset - offset}px">${body}</div></body></html>`);
    await page.screenshot({ path: path.join(outDir, t.file), omitBackground: false });
    await page.close();
  }
  await browser.close();
  console.log("icons written to", outDir);
})().catch((e) => { console.error(e); process.exit(1); });
