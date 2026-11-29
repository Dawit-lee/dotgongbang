// 기획서 HTML → A4 PDF + 섹션별 캡처
// 사용: node docs/기획서/render.mjs [캡처 폴더]
import { chromium } from "@playwright/test";
import { fileURLToPath } from "node:url";

const dir = fileURLToPath(new URL(".", import.meta.url));
const shots = process.argv[2];

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 794, height: 1123 } });
await page.goto(`file://${dir}dotgongbang-plan.html`, { waitUntil: "networkidle" });
await page.evaluate(() => document.fonts.ready);
await page.pdf({ path: `${dir}도트공방_기획서_초안.pdf`, format: "A4", printBackground: true, preferCSSPageSize: true });

if (shots) {
  await page.emulateMedia({ media: "print" });
  const sections = await page.$$("section");
  for (const [i, s] of sections.entries()) await s.screenshot({ path: `${shots}/s${String(i + 1).padStart(2, "0")}.png` });
  console.log(`캡처 ${sections.length}장`);
}
await browser.close();
