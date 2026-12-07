/// <reference lib="dom" />
// 引用 in a real browser, over the table viewer as the board draws it: the float answers the end of the seller's drag, and quotes
// only words the seller can see.
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { Browser, Page } from "playwright-core";
import { afterAll, beforeAll, expect, it } from "vitest";
import { LAUNCH_MS, launch } from "./browser.js";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");
const CSV = "sku,stock\nB0A1,40\nB0A2,12\nB0A3,7\n";

let browser: Browser;
beforeAll(async () => { browser = await launch(); }, LAUNCH_MS);
afterAll(async () => { await browser?.close(); });

/** The table viewer handed `CSV`, under a board whose chat takes a quote; `window.quoted` lists what 引用 put over the message box. */
async function table(): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 760, height: 600 } });
  const board = "const hearing = []; window.quoted = []; window.cxBoard = { context: { theme: 'light', locale: 'zh', width: 760, quote: true }, on(name, listener) { if (name === 'file') hearing.push(listener); }, quote(given) { window.quoted.push(given); return Promise.resolve(); } }; window.handFile = (text) => { for (const one of hearing) one({ name: 'stock.csv', text }); };";
  const head = `<script>document.documentElement.dataset.locale = "zh"; ${board}</script><style>${read("kit/kit.css")}</style><script>${read("kit/kit.js")}</script>`;
  await page.setContent(read("viewers/table.html").replace(/^<!doctype html>\s*/i, (doctype) => doctype + head));
  await page.evaluate((text) => (window as unknown as { handFile: (text: string) => void }).handFile(text), CSV);
  await page.waitForSelector("tbody tr");
  return page;
}

const shown = (page: Page) => page.evaluate(() => { const pick = document.querySelector<HTMLElement>(".kit-quote-pick"); return pick !== null && !pick.hidden; });

it("floats 引用 once the seller lets the button go, not while the drag goes on", async () => {
  const page = await table();
  try {
    const from = (await page.locator("tbody tr").nth(0).locator("td").nth(0).boundingBox())!;
    const to = (await page.locator("tbody tr").nth(1).locator("td").nth(1).boundingBox())!;
    await page.mouse.move(from.x + 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(to.x + to.width - 2, to.y + to.height / 2, { steps: 8 });
    await page.waitForTimeout(100);
    expect(await page.evaluate(() => getSelection()?.toString().trim() !== "")).toBe(true);
    expect(await shown(page)).toBe(false);
    await page.mouse.up();
    await expect.poll(() => shown(page)).toBe(true);
  } finally { await page.close(); }
});

it("quotes from the table's first row what was selected, and never the page's script", async () => {
  const page = await table();
  try {
    // The drag runs along the head and back over its first words, where a float drawn mid-drag stands: the first row has no room above.
    const from = (await page.locator("thead th").nth(0).boundingBox())!;
    const y = from.y + from.height / 2;
    await page.mouse.move(from.x + 30, y);
    await page.mouse.down();
    await page.mouse.move(from.x + 60, y, { steps: 4 });
    await page.waitForTimeout(120);
    await page.mouse.move(46, 19, { steps: 4 });
    await page.waitForTimeout(80);
    await page.mouse.move(68, 28, { steps: 2 });
    await page.mouse.up();
    await expect.poll(() => shown(page)).toBe(true);
    await page.locator(".kit-quote-pick").click();
    const [given] = await page.evaluate(() => (window as unknown as { quoted: { text: string }[] }).quoted);
    expect(given!.text).toMatch(/sku|stock/);
    expect(given!.text).not.toContain("B0A3");
    expect(given!.text).not.toMatch(/cxBoard|tableOf|edge to edge/);
  } finally { await page.close(); }
});
