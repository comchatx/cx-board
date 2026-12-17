/// <reference lib="dom" />
// The film in a real browser, drawn as the platform frames it: under the page policy the platform writes (ComChatX's
// `src/platform/pages-proxy.ts`), the theme's values and the two data attributes on the root, a `cxBoard` that hands the platform's
// words and says whether the film is in sight, and the film frame ahead of it (`test/film-frame/`, the platform's `src/web/film/` as
// it stands, for these tests alone: the platform serves its own). The page is the size of the feature card's box at each of its widths.
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { Browser, Page } from "playwright-core";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { LAUNCH_MS, launch } from "./browser.js";
vi.setConfig({ testTimeout: 30_000 });

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");
const POLICY = "default-src 'none'; script-src 'unsafe-inline' https:; style-src 'unsafe-inline' https:; img-src data: blob: https:; font-src data: https:; media-src data: blob: https:; connect-src https:; frame-src https:; form-action https:; base-uri 'none'";
const VALUES = ":root { --ground: rgb(250, 248, 243); --raised: rgb(255, 255, 255); --wash: rgb(240, 238, 232); --ink: rgb(30, 30, 30); --quiet: rgb(107, 107, 107); --line: rgb(229, 229, 229); --edge: rgb(214, 211, 204);"
  + " --act: rgb(31, 107, 74); --act-ink: rgb(255, 255, 255); --act-hover: rgb(26, 92, 63); --act-wash: rgb(226, 238, 231); --bad: rgb(180, 35, 24); --bad-wash: rgb(251, 234, 232); --warn: rgb(176, 112, 0);"
  + " --float-edge: rgba(0, 0, 0, 0.1); --frame: rgb(245, 243, 238); --frame-line: rgb(229, 226, 219); --scrim: rgba(0, 0, 0, 0.3); --font-ui: Arial, sans-serif; --weight-regular: 400; --weight-strong: 600;"
  + " --leading-tight: 1.25; --radius-large: 12px; --radius-round: 999px; }";
/** The platform's own words, as the feature card hands them in each language. */
const WORDS = {
  zh: { yes: "是", no: "否", install: "安装 {name}？", "@comchatx/cx-board": "灵动看板", "@comchatx/cx-schedule": "定时任务" },
  en: { yes: "Yes", no: "No", install: "Install {name}?", "@comchatx/cx-board": "Flex Board", "@comchatx/cx-schedule": "Scheduled Tasks" },
} as const;
/** The feature card's three boxes, the film frame's 9 by 8 at the card's width. */
const WIDTHS = [454, 340, 270] as const;
/** Where a film is served when it is opened with a query of the frame's, as `?at=`. */
const PLACE = "https://film.test";

type Film = { readonly page: Page; readonly asked: readonly string[] };

let browser: Browser;
beforeAll(async () => { browser = await launch(); }, LAUNCH_MS);
afterAll(async () => { await browser?.close(); });

/** The film at a box's width, in a language, with motion or without, opened with `query` if one is given and with its fonts in
    `late` ms after the page's first drawing, as a font the page fetches comes; `tell` changes what the card says to it. */
async function film(width: number, locale: "zh" | "en", reducedMotion: "reduce" | "no-preference" = "no-preference", query = "", late = 0): Promise<Film> {
  const page = await browser.newPage({ viewport: { width, height: Math.round((width * 8) / 9) }, reducedMotion });
  const asked: string[] = [];
  page.on("request", (request) => { if (request.url() !== "about:blank" && !request.url().startsWith(PLACE)) asked.push(request.url()); });
  const board = `document.documentElement.dataset.theme = "light"; document.documentElement.dataset.locale = ${JSON.stringify(locale)};
    const hearing = []; let context = Object.freeze({ theme: "light", locale: ${JSON.stringify(locale)}, words: Object.freeze(${JSON.stringify(WORDS[locale])}), shown: true });
    Object.defineProperty(window, "cxBoard", { value: Object.freeze({ get context() { return context; }, on(name, listener) { if (name === "context") hearing.push(listener); } }) });
    window.tell = (more) => { context = Object.freeze({ ...context, ...more }); for (const one of hearing) one(context); };
    if (${late} > 0) { const ready = document.fonts.ready; Object.defineProperty(document.fonts, "ready", { value: new Promise((done) => setTimeout(() => ready.then(done), ${late})) }); }`;
  const head = `<meta http-equiv="content-security-policy" content="${POLICY}"><style>${VALUES}</style><script>${board}</script>`
    + `<style>${read("test/film-frame/frame.css")}</style><script>${read("test/film-frame/frame.js")}</script>`;
  const html = read("film/index.html").replace(/^<!doctype html>\s*/i, (doctype) => doctype + head);
  if (query === "") await page.setContent(html);
  else { await page.route(`${PLACE}/**`, (route) => route.fulfill({ contentType: "text/html", body: html })); await page.goto(`${PLACE}/${query}`); }
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => new Promise(requestAnimationFrame));
  return { page, asked };
}

/** Where the film's clock stands, in seconds of its turn. */
const clock = (page: Page): Promise<number> => page.$eval(".film-stage", (stage) => Number.parseFloat((stage as HTMLElement).style.getPropertyValue("--u")));

it("draws nothing of the film on the window's bar at any moment of its turn, at each of the card's widths and in both languages, and loads nothing", async () => {
  for (const width of WIDTHS) for (const locale of ["zh", "en"] as const) {
    const { page, asked } = await film(width, locale);
    // Every card of the stage and the pointer, where it is there at all, by its box, cut by the board's column where it lies in it; one
    // whose box comes more than half a pixel over the bar's line stands on the bar. The film is drawn by its own render every 0.05 s.
    const onBar = await page.evaluate(() => {
      const film = (window as unknown as { FILM: { length: number; render: (u: number) => void } }).FILM;
      const stage = document.querySelector(".film-stage")!, board = document.querySelector(".fb-board")!;
      const bar = document.querySelector(".film-window-bar")!.getBoundingClientRect();
      const there = (element: Element): number => { let o = 1; for (let at: Element | null = element; at !== null && at !== stage; at = at.parentElement) { const c = getComputedStyle(at); if (c.visibility === "hidden" || c.display === "none") return 0; o *= Number(c.opacity); } return o; };
      const drawn = [...stage.querySelectorAll(".fb-card, .fb-pointer")];
      const hits: string[] = [];
      for (let i = 0; i * 0.05 <= film.length; i++) {
        const u = Math.round(i * 5) / 100;
        film.render(u);
        const column = board.getBoundingClientRect();
        for (const element of drawn) {
          if (there(element) <= 0.02) continue;
          const box = element.getBoundingClientRect();
          const top = board.contains(element) ? Math.max(box.top, column.top) : box.top, bottom = board.contains(element) ? Math.min(box.bottom, column.bottom) : box.bottom;
          if (box.width >= 0.5 && bottom - top >= 0.5 && top < bar.bottom - 0.5) hits.push(`${element.className} at ${u} s`);
        }
      }
      return { hits, bar: Math.round(bar.height) };
    });
    expect([width, locale, onBar]).toEqual([width, locale, { hits: [], bar: 41 }]);
    expect(asked).toEqual([]);
    await page.close();
  }
});

it("draws no word under 12 px at any of the card's widths, and asks the platform's question in its own words", async () => {
  for (const width of WIDTHS) for (const locale of ["zh", "en"] as const) {
    const { page } = await film(width, locale);
    const smallest = await page.evaluate(() => {
      const film = (window as unknown as { FILM: { MOMENT: Record<string, number>; render: (u: number) => void } }).FILM;
      let least = Infinity;
      for (const u of [...Object.values(film.MOMENT), 0.5, 6, 13, 20]) {
        film.render(u);
        for (const element of document.querySelectorAll(".film-stage *")) {
          if ([...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent!.trim() !== "")) least = Math.min(least, Number.parseFloat(getComputedStyle(element).fontSize));
        }
      }
      return least;
    });
    expect(smallest, `${width} ${locale}`).toBeGreaterThanOrEqual(12);
    expect(await page.$eval(".fb-q", (element) => element.textContent)).toBe(locale === "zh" ? "安装 定时任务？" : "Install Scheduled Tasks?");
    expect(await page.$$eval(".fb-key", (keys) => keys.map((key) => key.textContent))).toEqual(locale === "zh" ? ["否", "是"] : ["No", "Yes"]);
    await page.close();
  }
});

it("stands on its one still under reduced motion", async () => {
  const { page } = await film(340, "zh", "reduce");
  const still = await page.evaluate(() => (window as unknown as { FILM: { still: number } }).FILM.still);
  const first = await clock(page);
  await page.waitForTimeout(600);
  expect([await page.evaluate(() => document.documentElement.classList.contains("is-still")), first, await clock(page)]).toEqual([true, still, still]);
  await page.close();
});

it("holds a moment with its pointer under the sentence's last line, off its words, where the playing film draws that moment, its fonts coming after its first drawing", async () => {
  // The pointer's box against the sentence's lines in the box, as drawn; the playing film is stopped and drawn at the held second.
  const place = (page: Page) => page.evaluate(() => {
    const pointer = document.querySelector(".fb-pointer")!.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(document.querySelector(".fb-ask")!);
    const lines = [...range.getClientRects()].filter((line) => line.width > 0);
    const onWord = lines.some((line) => pointer.left < line.right && pointer.right > line.left && pointer.top < line.bottom && pointer.bottom > line.top);
    return { at: [Math.round(pointer.left), Math.round(pointer.top)], under: pointer.top >= Math.max(...lines.map((line) => line.bottom)) - 1, onWord };
  });
  const held = await film(270, "en", "no-preference", "?at=3.45", 300);
  const standing = await place(held.page);
  const playing = await film(270, "en", "no-preference", "", 300);
  await playing.page.evaluate(() => (window as unknown as { tell: (more: object) => void }).tell({ shown: false }));
  await playing.page.evaluate(() => { const film = (window as unknown as { FILM: { render: (u: number) => void } }).FILM; film.render(3.45); film.render(3.45); });
  const drawn = await place(playing.page);
  expect([held.page.url(), standing.under, standing.onWord]).toEqual([`${PLACE}/?at=3.45`, true, false]);
  expect(standing).toEqual(drawn);
  await held.page.close();
  await playing.page.close();
});

it("stops while the card says it is out of sight, and goes on from where it stopped", async () => {
  const { page } = await film(454, "en");
  const start = await clock(page);
  await page.waitForTimeout(300);
  const playing = await clock(page);
  expect(playing).toBeGreaterThan(start);
  await page.evaluate(() => (window as unknown as { tell: (more: object) => void }).tell({ shown: false }));
  const stopped = await clock(page);
  await page.waitForTimeout(500);
  expect(await clock(page)).toBe(stopped);
  await page.evaluate(() => (window as unknown as { tell: (more: object) => void }).tell({ shown: true }));
  await page.waitForTimeout(300);
  const again = await clock(page);
  expect([again > stopped, again - stopped < 0.5]).toEqual([true, true]);
  await page.close();
});
