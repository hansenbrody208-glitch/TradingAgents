/** Draws the PNG icons from public/icons/icon.svg. Run it after changing the SVG: npx tsx scripts/render-icons.ts */
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "@playwright/test";

const folder = path.join(import.meta.dirname, "../public/icons");
const SIZES = { "icon-192.png": 192, "icon-512.png": 512, "apple-180.png": 180 };

const svg = await readFile(path.join(folder, "icon.svg"), "utf8");
const executablePath = process.env.CHROMIUM_PATH;
const browser = await chromium.launch(executablePath ? { executablePath } : {});
for (const [name, size] of Object.entries(SIZES)) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>*{margin:0}svg{display:block;width:100vw}</style>${svg}`);
  await writeFile(path.join(folder, name), await page.screenshot());
  await page.close();
}
await browser.close();
