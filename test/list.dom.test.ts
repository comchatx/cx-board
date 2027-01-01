import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Window } from "happy-dom";
import { describe, afterEach, expect, it, vi } from "vitest";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const kit = readFileSync(join(ROOT, "kit", "kit.js"), "utf8");
const list = readFileSync(join(ROOT, "parts", "list.js"), "utf8");
const windows: Window[] = [];
afterEach(async () => { vi.useRealTimers(); for (const window of windows.splice(0)) await window.happyDOM.close(); });

// A stand-in for a plugin's card: a line with its title, a press that settles it and one that takes that back.
const CARD = `customElements.define("a-card", class extends HTMLElement {
  static props = ({ text }) => ({ long: text.length > 60 });
  static names = { en: { level: { displayName: "Level", values: { 1: "Low", 2: "High" } } } };
  static headline = (rows) => rows.filter((one) => !one.done).length + " to do";
  static calls = (row) => row.loud === true;
  static count = (rows) => { const n = rows.filter((one) => !one.done).length; return [n, n + " to do"]; };
  // Every element of one card knows its state, as a plugin's do: each says the change for itself.
  kin() { const all = window.kin ??= new Map(), file = this.getAttribute("file"); return all.get(file) ?? all.set(file, new Set()).get(file); }
  set row(row) { if (this.given === row) return; this.given = row; this.textContent = row.props.title; const kin = this.kin(); if (this.dataset.state === undefined) this.dataset.state = [...kin][0]?.dataset.state ?? row.props.start ?? (row.props.done ? "done" : "waits"); kin.add(this); }
  turn(state) { for (const one of this.kin()) { const was = one.dataset.state; if (was === state) continue; one.dataset.state = state; one.dispatchEvent(new CustomEvent("cx-card-change", { bubbles: true, detail: { file: this.getAttribute("file"), state, was } })); } }
  get text() { return this.ahead; }
  seen() { (window.opened ??= []).push(this.getAttribute("file")); }
  undo() { this.turn("waits"); }
  key(name) { (window.keys ??= []).push(this.getAttribute("file") + name); return true; }
});`;
const card = (head: Record<string, unknown>, body = "Words.") => `---\n${Object.entries(head).map(([key, value]) => `${key}: ${JSON.stringify(value)}`).join("\n")}\n---\n${body}\n`;

type Shown = Record<string, string[]>;
async function page(files: Record<string, string>, arrangement: unknown, attributes = "", options: { refuse?: Set<string>; card?: string | undefined; gate?: (file: string) => Promise<void> | undefined; wrote?: unknown[]; window?: Record<string, unknown> } = {}) {
  const window = new Window({ url: "https://pages.invalid/", width: 1280, height: 800 });
  windows.push(window);
  const document = window.document, times: Record<string, number> = {}, heard: Record<string, ((given?: unknown) => void)[]> = {}, counts: unknown[] = [], calls: unknown[] = [];
  let clock = 1000;
  for (const name of Object.keys(files)) times[name] = clock;
  const cxBoard = {
    context: {} as Record<string, unknown>,
    list: async () => Object.keys(files).map((file) => ({ file, modified: times[file] })),
    read: async (one: string | { file: string }) => { const file = typeof one === "string" ? one : one.file; if (options.refuse?.has(file)) throw new Error("busy"); await options.gate?.(file); return files[file]; },
    write: async (file: string, text: string) => { options.wrote?.push([file, JSON.parse(text)]); files[file] = text; times[file] = clock; return { modified: clock }; },
    on: (what: string, then: (given?: unknown) => void) => { (heard[what] ??= []).push(then); },
    count: async (...given: unknown[]) => { counts.push(given); },
    open: async (given: unknown) => { calls.push(given); }, show: async (...given: unknown[]) => { calls.push(given); },
  };
  Object.assign(window, { cxBoard, ...options.window });
  document.write(`<!doctype html><html lang="en"><body><cx-board-list card="a-card" ${attributes}><script type="application/json">${JSON.stringify(arrangement)}</script></cx-board-list></body></html>`);
  new Function("window", `with (window) { ${kit}\n${options.card ?? CARD}\n${list} }`)(window);
  const settle = async () => { for (let n = 0; n < 40; n += 1) await Promise.resolve(); await new Promise((done) => setTimeout(done, 0)); };
  await settle();
  const element = document.querySelector("cx-board-list") as unknown as HTMLElement;
  return {
    window, element, counts, calls, cxBoard,
    /** Each group's words with the titles of its cards, folded ones without. */
    shown: () => Object.fromEntries([...element.querySelectorAll(".bl-group")].map((one) => [one.querySelector(".bl-head > span")!.textContent, [...one.querySelectorAll("a-card, .bl-title")].map((each) => each.textContent!)])) as Shown,
    count: (words: string) => [...element.querySelectorAll(".bl-head")].find((one) => one.children[1]!.textContent === words)?.children[2]!.textContent,
    card: (file: string) => element.querySelector(`.bl-list a-card[file="${file}"]`) as unknown as HTMLElement & { turn(state: string): void; ahead?: string | undefined },
    async write(next: Record<string, string | undefined>) {
      clock += 1000;
      for (const [file, text] of Object.entries(next)) { if (text === undefined) delete files[file]; else { files[file] = text; times[file] = clock; } }
      for (const each of heard.files ?? []) each();
      await settle();
    },
    async say(what: string, given: unknown) { for (const each of heard[what] ?? []) each(given); await settle(); },
    settle,
  };
}
const day = (from: number) => { const one = new Date(); one.setDate(one.getDate() + from); return `${one.getFullYear()}-${String(one.getMonth() + 1).padStart(2, "0")}-${String(one.getDate()).padStart(2, "0")}`; };

it("leaves a card with no date out of what is due soon", async () => {
  const at = await page({
    "a.md": card({ title: "Late", due: day(-3) }), "b.md": card({ title: "Tomorrow", due: day(1) }), "c.md": card({ title: "Next week", due: day(7) }),
    "d.md": card({ title: "Undated" }), "e.md": card({ title: "No day at all", due: "soon" }),
  }, { views: [{ groups: [{ name: "Soon", filters: 'date(due) <= today() + "2d"', sort: [{ property: "due", direction: "ASC" }] }, { name: "Rest", sort: [{ property: "title", direction: "ASC" }] }] }] });
  expect(at.shown()).toEqual({ Soon: ["Late", "Tomorrow"], Rest: ["Next week", "No day at all", "Undated"] });
});

it("puts a card in the first group that takes it, and what a group's limit leaves in the next", async () => {
  const at = await page({ "a.md": card({ title: "A", level: 2 }), "b.md": card({ title: "B", level: 2 }), "c.md": card({ title: "C", level: 1 }), "d.md": card({ title: "D", done: true }) },
    { views: [{ filters: "!done", groups: [{ name: "First", filters: "level >= 2", limit: 1, sort: [{ property: "title", direction: "ASC" }] }, { name: "Others", sort: [{ property: "title", direction: "ASC" }] }] }] });
  expect(at.shown()).toEqual({ First: ["A"], Others: ["B", "C"] });
});

it("groups by any field a card's head has, in the order the card names its values, those without it last", async () => {
  const at = await page({ "a.md": card({ title: "A", group: "Orders" }), "b.md": card({ title: "B", group: "Marketing" }), "c.md": card({ title: "C" }) }, { views: [{ groups: [{ groupBy: { property: "group" } }] }] });
  expect(Object.keys(at.shown())).toEqual(["Marketing", "Orders", "Other"]);
  const by = await page({ "a.md": card({ title: "A", level: 2 }), "b.md": card({ title: "B", level: 1 }) }, { views: [{ groups: [{ groupBy: { property: "level" } }] }] });
  expect(Object.keys(by.shown())).toEqual(["Low", "High"]);
});

it("says a line it cannot read and hides no card for it", async () => {
  const at = await page({ "a.md": card({ title: "A" }) }, { views: [{ groups: [{ name: "Broken", filters: "level >=" }, { name: "All" }] }] });
  expect(at.shown()).toEqual({ All: ["A"] });
  expect(at.element.querySelector(".bl-wrong")!.textContent).toContain("level >=");
  await at.write({ "arrangement.json": "{ not json" });
  expect(at.shown()).toEqual({ All: ["A"] });
  expect(at.element.querySelector(".bl-wrong")!.textContent).toContain("arrangement.json");
  await at.write({ "arrangement.json": JSON.stringify({ views: [{ groups: [{ name: "Now" }] }] }) });
  expect(at.shown()).toEqual({ Now: ["A"] });
  expect(at.element.querySelector(".bl-wrong")).toBeNull();
});

it("runs no code out of an arrangement", async () => {
  const at = await page({ "a.md": card({ title: "A" }) }, { views: [{ groups: [{ name: "X", filters: "constructor.constructor('window.hit = 1')()" }, { name: "All", filters: "!constructor && !__proto__" }] }] });
  expect(at.shown()).toEqual({ All: ["A"] });
  expect((at.window as unknown as { hit?: number }).hit).toBeUndefined();
});

it("holds a card that comes while the list is read behind a key", async () => {
  const at = await page({ "a.md": card({ title: "A" }) }, { views: [{ groups: [{ name: "All" }] }] });
  await at.write({ "b.md": card({ title: "B" }) });
  expect(at.shown()).toEqual({ All: ["A"] });
  const key = at.element.querySelector(".bl-fresh button") as unknown as HTMLElement;
  expect(key.textContent).toBe("Show 1 new");
  key.click();
  expect(at.shown()).toEqual({ All: ["B", "A"] });
  expect((at.element.querySelector(".bl-fresh") as unknown as HTMLElement).hidden).toBe(true);
});

it("asks for the board when a card lands that calls for it, and not for those that stood there", async () => {
  const at = await page({ "a.md": card({ title: "A", loud: true }) }, { views: [{ groups: [{ name: "All" }] }] });
  await at.write({ "b.md": card({ title: "B" }) });
  expect(at.calls).toEqual([]);
  await at.write({ "c.md": card({ title: "C", loud: true }), "a.md": card({ title: "A2", loud: true }) });
  expect(at.calls).toEqual([["c.md"]]);
});

it("shows at once the card the board asks for, unfolding its group", async () => {
  const at = await page({ "a.md": card({ title: "A" }), "b.md": card({ title: "B", done: true }) }, { views: [{ groups: [{ name: "Open", filters: "!done" }, { name: "Done", folded: true }] }] });
  expect(at.shown()).toEqual({ Open: ["A"], Done: [] });
  await at.say("focus", "b.md");
  expect(at.shown()).toEqual({ Open: ["A"], Done: ["B"] });
});

it("keeps a settled card where it stands until its time is over, then moves it", async () => {
  const at = await page({ "a.md": card({ title: "A" }), "b.md": card({ title: "B" }) }, { views: [{ groups: [{ name: "Open", filters: "!done", sort: [{ property: "title", direction: "ASC" }] }, { name: "Done", filters: "done" }] }] });
  at.card("a.md").turn("undo");
  await at.write({ "a.md": card({ title: "A", done: true }) });
  expect(at.shown()).toEqual({ Open: ["A", "B"] });
  expect(at.count("Open")).toBe("1");
  await new Promise((done) => setTimeout(done, 700));
  expect(at.shown()).toEqual({ Open: ["A", "B"] });
  at.card("a.md").turn("over");
  await new Promise((done) => setTimeout(done, 700));
  expect(at.shown()).toEqual({ Open: ["B"], Done: ["A"] });
  expect(at.counts.at(-1)).toEqual([1, "1 to do"]);
});

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const TWO = { views: [{ groups: [{ name: "Open", filters: "!done", sort: [{ property: "title", direction: "ASC" }] }, { name: "Done", filters: "done", sort: [{ property: "title", direction: "ASC" }] }] }] };

it("lets each settled line go when its own time is over, whatever runs elsewhere", async () => {
  const at = await page({ "a.md": card({ title: "A" }), "b.md": card({ title: "B" }), "c.md": card({ title: "C" }) }, TWO);
  for (const one of ["a.md", "b.md"]) at.card(one).turn("undo");
  await at.write({ "a.md": card({ title: "A", done: true }), "b.md": card({ title: "B", done: true }) });
  at.card("a.md").turn("over");
  await wait(50);
  expect(at.shown()).toEqual({ Open: ["B", "C"], Done: ["A"] });
  await wait(700);
  expect(at.shown()).toEqual({ Open: ["B", "C"], Done: ["A"] });
  at.card("b.md").turn("over");
  await wait(50);
  expect(at.shown()).toEqual({ Open: ["C"], Done: ["A", "B"] });
});

it("moves nothing under a hand, and what is over goes half a second after it", async () => {
  const at = await page({ "a.md": card({ title: "A" }), "b.md": card({ title: "B" }) }, TWO);
  const list = at.element.querySelector(".bl-list") as unknown as HTMLElement, matches = list.matches.bind(list);
  let over = true;
  list.matches = ((what: string) => (what === ":hover" ? over : matches(what))) as typeof list.matches;
  at.card("a.md").turn("undo");
  await at.write({ "a.md": card({ title: "A", done: true }) });
  at.card("a.md").turn("over");
  await wait(700);
  expect(at.shown()).toEqual({ Open: ["A", "B"] });
  over = false;
  list.dispatchEvent(new (at.window as unknown as { Event: typeof Event }).Event("pointerleave"));
  await wait(300);
  expect(at.shown()).toEqual({ Open: ["A", "B"] });
  await wait(400);
  expect(at.shown()).toEqual({ Open: ["B"], Done: ["A"] });
});

it("takes a line out beside a field somebody writes in, and leaves the field and every other card", async () => {
  const at = await page({ "a.md": card({ title: "A" }), "b.md": card({ title: "B" }), "c.md": card({ title: "C" }) }, TWO);
  const field = at.window.document.createElement("textarea") as unknown as HTMLTextAreaElement;
  at.card("c.md").append(field); field.focus();
  let left = 0; field.addEventListener("blur", () => { left += 1; });
  at.card("a.md").turn("undo");
  at.card("a.md").ahead = card({ title: "A", done: true });
  at.card("a.md").turn("sent");
  await wait(50);
  expect(at.shown()).toEqual({ Open: ["B", "C"], Done: ["A"] });
  expect(at.window.document.activeElement === (field as unknown)).toBe(true);
  expect(left).toBe(0);
});

it("brings a question back whose answer was not taken, also out of a folded group", async () => {
  const at = await page({ "a.md": card({ title: "A" }), "b.md": card({ title: "B" }) }, { views: [{ groups: [TWO.views[0]!.groups[0]!, { name: "Done", filters: "done", folded: true }] }] });
  const a = at.card("a.md");
  a.turn("undo");
  a.ahead = card({ title: "A", done: true });
  a.turn("sent");
  await wait(50);
  expect(at.shown()).toEqual({ Open: ["B"], Done: [] });
  expect(at.count("Done")).toBe("1");
  a.ahead = undefined;
  a.turn("waits");
  await wait(50);
  expect(at.shown()).toEqual({ Open: ["A", "B"] });
});

it("puts a card taken back where it was", async () => {
  const at = await page({ "a.md": card({ title: "A" }), "b.md": card({ title: "B" }) }, { views: [{ groups: [{ name: "Open", filters: "!done", sort: [{ property: "title", direction: "ASC" }] }] }] });
  at.card("a.md").turn("undo");
  await at.write({ "a.md": card({ title: "A", done: true }) });
  await at.write({ "a.md": card({ title: "A" }) });
  at.card("a.md").turn("waits");
  await new Promise((done) => setTimeout(done, 700));
  expect(at.shown()).toEqual({ Open: ["A", "B"] });
  expect(at.count("Open")).toBe("2");
});

it("draws nothing of the cards, their number or that there are none until all of them are read", async () => {
  const refuse = new Set(["b.md"]);
  const at = await page({ "a.md": card({ title: "A" }), "b.md": card({ title: "B" }) }, { views: [{ groups: [{ name: "All" }] }] }, "", { refuse });
  await at.say("context", undefined);
  expect([at.shown(), at.element.querySelector(".bl-headline"), at.element.querySelector(".bl-nothing"), at.counts]).toEqual([{}, null, null, []]);
  refuse.clear();
  await new Promise((done) => setTimeout(done, 300));
  expect([at.shown(), at.element.querySelector(".bl-headline")!.textContent, at.counts]).toEqual([{ All: ["B", "A"] }, "2 to do", [[2, "2 to do"]]]);
  // One that comes later and is refused holds none of the others back.
  refuse.add("c.md");
  await at.write({ "c.md": card({ title: "C" }), "a.md": card({ title: "A2" }) });
  expect(at.shown()).toEqual({ All: ["B", "A2"] });
});

it("keeps an answer that still waits in its group on a page opened again, not counted, until its mark comes", async () => {
  const at = await page({ "a.md": card({ title: "A", start: "sent" }), "b.md": card({ title: "B" }) }, { views: [{ groups: [{ name: "Open", filters: "!done", sort: [{ property: "title", direction: "ASC" }] }] }] });
  expect([at.shown(), at.count("Open"), at.counts.at(-1)]).toEqual([{ Open: ["A", "B"] }, "1", [1, "1 to do"]]);
  await new Promise((done) => setTimeout(done, 700));
  expect(at.shown()).toEqual({ Open: ["A", "B"] });
});

it("brings the card beside the list back to the one taken back, and not to one that only goes by its file again", async () => {
  const at = await page({ "a.md": card({ title: "A" }), "b.md": card({ title: "B" }) }, { views: [{ groups: [{ name: "All", sort: [{ property: "title", direction: "ASC" }] }] }] }, "fill");
  const whole = () => at.element.querySelector(".bl-pane a-card")?.getAttribute("file");
  at.card("a.md").turn("undo");
  expect(whole()).toBe("b.md");
  at.window.document.dispatchEvent(new at.window.KeyboardEvent("keydown", { key: "z", bubbles: true }) as never);
  expect(whole()).toBe("a.md");
  at.card("a.md").turn("sent"); expect(whole()).toBe("b.md");
  at.card("a.md").turn("waits"); expect(whole()).toBe("b.md");
});

it("answers nothing by a digit from the press that takes a card back until that card is beside the list again, however slow the reply", async () => {
  const slow = CARD.replace('undo() { this.turn("waits"); }', 'undo() { const done = new Promise((back) => { window.reply = () => { this.turn("waits"); back(); }; }); this.dispatchEvent(new CustomEvent("cx-card-back", { bubbles: true, detail: { done } })); }\n  key(name) { (window.keys ??= []).push(this.getAttribute("file") + name); return true; }');
  const at = await page({ "a.md": card({ title: "A" }), "b.md": card({ title: "B" }) }, { views: [{ groups: [{ name: "All", sort: [{ property: "title", direction: "ASC" }] }] }] }, "fill", { card: slow });
  const press = (key: string) => at.window.document.dispatchEvent(new at.window.KeyboardEvent("keydown", { key, bubbles: true }) as never), late = () => new Promise((done) => setTimeout(done, 600));
  const win = at.window as unknown as { keys?: string[]; reply(): void };
  at.card("a.md").turn("undo"); await late();
  press("z"); press("1"); await late(); press("1");
  expect(win.keys).toBeUndefined();
  win.reply(); await at.settle(); press("1");
  expect(win.keys).toBeUndefined();
  await late(); press("1");
  expect(win.keys).toEqual(["a.md1"]);
});

it("draws nothing under a finger that is down, so a press that a change comes into still lands", async () => {
  const at = await page({ "a.md": card({ title: "A" }) }, { views: [{ groups: [{ name: "All" }] }] }), list = at.element.querySelector(".bl-list")!;
  list.dispatchEvent(new at.window.PointerEvent("pointerdown", { bubbles: true }) as never);
  await at.write({ "a.md": card({ title: "Changed" }) });
  expect(at.shown()).toEqual({ All: ["A"] });
  at.window.dispatchEvent(new at.window.PointerEvent("pointerup") as never);
  await new Promise((done) => setTimeout(done, 20));
  expect(at.shown()).toEqual({ All: ["Changed"] });
});

it("draws a table by its columns, a heading for each value of its groupBy, no column that is empty throughout", async () => {
  const at = await page({ "a.md": card({ title: "A", level: 2 }), "b.md": card({ title: "B", level: 1 }) }, { views: [{ groups: [{ name: "T", type: "table", order: ["title", "level", "due"], groupBy: { property: "level" } }] }] });
  expect([...at.element.querySelectorAll("[role=columnheader]")].map((one) => one.textContent)).toEqual(["title", "Level"]);
  expect([...at.element.querySelectorAll("[data-by]")].map((one) => one.textContent)).toEqual(["Low 1", "High 1"]);
  expect(at.shown()).toEqual({ T: ["B", "A"] });
});

it("shows one card beside the list where it fills the page, and goes from one to the next by key", async () => {
  const at = await page({ "a.md": card({ title: "A" }), "b.md": card({ title: "B" }) }, { views: [{ groups: [{ name: "All", sort: [{ property: "title", direction: "ASC" }] }] }] }, "fill");
  const whole = () => at.element.querySelector(".bl-pane a-card")?.getAttribute("file");
  expect(whole()).toBe("a.md");
  expect((at.window as unknown as { opened?: string[] }).opened).toBeUndefined();
  at.window.document.dispatchEvent(new at.window.KeyboardEvent("keydown", { key: "j", bubbles: true }) as never);
  expect(whole()).toBe("b.md");
  expect((at.window as unknown as { opened?: string[] }).opened).toEqual(["b.md"]);
  at.card("b.md").turn("undo");
  expect(whole()).toBe("a.md");
});

it("takes its sentence from the card, and counts the cards where it hands over none", async () => {
  const views = { views: [{ groups: [{ name: "All" }] }] }, plain = CARD.replace(/static headline.*/, "");
  const said = async (files: Record<string, string>, card?: string) => (await page(files, views, "", { card })).element.querySelector(".bl-headline")!.textContent;
  expect(await said({ "a.md": card({ title: "A" }) })).toBe("1 to do");
  expect(await said({ "a.md": card({ title: "A" }) }, plain)).toBe("1 card");
  expect(await said({ "a.md": card({ title: "A" }), "b.md": card({ title: "B" }) }, plain)).toBe("2 cards");
});

it("names no plugin", () => { expect(list).not.toMatch(/inbox|schedul/i); });

const LOOKS = { views: [
  { name: "Columns", type: "columns", groups: [{ groupBy: { property: ["group", "source"] }, filters: "!done" }, { name: "Done", filters: "done", folded: true }] },
  { name: "One", type: "one", groups: [{ name: "All", filters: "!done", sort: [{ property: "title", direction: "ASC" }] }] },
] };
type Page = Awaited<ReturnType<typeof page>>;
const press = (at: Page, key: string) => at.window.document.dispatchEvent(new at.window.KeyboardEvent("keydown", { key, bubbles: true }));
const keys = (at: Page) => (at.window as unknown as { keys?: string[] }).keys ?? [];
const frame = (at: Page) => at.element.querySelector(".bl-frame") as unknown as HTMLElement;
const foot = (at: Page) => [...at.element.querySelectorAll(".bl-foot a-card")].map((one) => one.textContent);
const open = (at: Page) => at.element.querySelector(".bl-sheet a-card")?.getAttribute("file");
const turnTo = async (at: Page, words: string) => { ([...at.element.querySelectorAll(".bl-ways button, .bl-ways input, .bl-ways label")].find((one) => one.textContent === words) as unknown as HTMLElement).click(); await at.settle(); };

it("stands groups side by side by the first field any card has, a folded one as a strip, with no card open until one is pressed", async () => {
  const at = await page({ "a.md": card({ title: "A", source: "x" }), "b.md": card({ title: "B", source: "y" }), "c.md": card({ title: "C", done: true }) }, LOOKS, "fill");
  expect([frame(at).dataset.look, at.shown()]).toEqual(["columns", { x: ["A"], y: ["B"], Done: [] }]);
  expect([...at.element.querySelectorAll(".bl-group")].map((one) => one.hasAttribute("data-shut"))).toEqual([false, false, true]);
  expect([frame(at).hasAttribute("data-open"), open(at)]).toEqual([false, undefined]);
  // Nobody sees what a digit would answer while no card is open.
  press(at, "1"); expect(keys(at)).toEqual([]);
  press(at, "j"); await at.settle(); expect([frame(at).hasAttribute("data-open"), open(at)]).toEqual([true, "a.md"]);
  press(at, "1"); expect(keys(at)).toEqual(["a.md1"]);
  press(at, "Escape"); await at.settle(); press(at, "1");
  expect([frame(at).hasAttribute("data-open"), keys(at)]).toEqual([false, ["a.md1"]]);
  const by = await page({ "a.md": card({ title: "A", source: "x" }), "b.md": card({ title: "B", group: "Orders" }) }, LOOKS, "fill");
  expect(by.shown()).toEqual({ Orders: ["B"], Other: ["A"] });
});

it("shows one card at a time, what was settled under it until its time is over, and takes that back from there", async () => {
  const at = await page({ "a.md": card({ title: "A" }), "b.md": card({ title: "B" }), "c.md": card({ title: "C" }) }, { views: [LOOKS.views[1]] }, "fill");
  const far = () => (at.element.querySelector(".bl-far > i") as unknown as HTMLElement).style.width, whole = () => at.element.querySelector(".bl-sheet a-card") as unknown as HTMLElement & { turn(state: string): void; ahead?: string };
  // The line follows the number: the first of three.
  expect([open(at), far(), at.element.querySelectorAll(".bl-list a-card").length]).toEqual(["a.md", "33%", 0]);
  press(at, "ArrowRight"); await at.settle(); expect([open(at), far()]).toEqual(["b.md", "67%"]); press(at, "ArrowLeft"); await at.settle(); expect(open(at)).toBe("a.md");
  const a = whole(); a.turn("undo"); await at.settle();
  expect([open(at), foot(at), far()]).toEqual(["b.md", ["A"], "50%"]);
  (at.element.querySelector(".bl-foot a-card") as unknown as { undo(): void }).undo(); await at.settle();
  expect([open(at), foot(at), far()]).toEqual(["a.md", [], "33%"]);
  a.turn("undo"); await at.settle(); a.ahead = card({ title: "A", done: true }); a.turn("sent"); await wait(50);
  expect([open(at), foot(at), far()]).toEqual(["b.md", [], "50%"]);
});

it("keeps what can still be taken back through a change of view", async () => {
  const at = await page({ "a.md": card({ title: "A" }), "b.md": card({ title: "B" }) }, LOOKS, "fill");
  at.card("a.md").turn("undo"); await at.settle();
  await turnTo(at, "One"); expect([open(at), foot(at)]).toEqual(["b.md", ["A"]]);
  press(at, "z"); await at.settle(); expect([open(at), foot(at)]).toEqual(["a.md", []]);
});

/** Where each line stands, by its file, in a list 400 high; without one it is in sight at the top. What the list scrolled by is kept: a line in the middle of it. */
function standing(at: Awaited<ReturnType<typeof page>>, tops: Record<string, number>) {
  const scrolled: unknown[] = [], proto = (at.window as unknown as { HTMLElement: typeof HTMLElement }).HTMLElement.prototype;
  proto.getBoundingClientRect = function (this: HTMLElement) { const file = this.getAttribute("data-key"), top = this.matches(".bl-list") ? 0 : tops[file ?? ""] ?? 0, height = this.matches(".bl-list") ? 400 : 40; return { top, bottom: top + height, left: 0, right: 500, width: 500, height, x: 0, y: top } as DOMRect; };
  proto.scrollBy = function (how?: unknown) { scrolled.push((how as { top: number }).top); };
  const fresh = () => at.element.querySelector(".bl-fresh") as unknown as HTMLElement;
  return { scrolled, key: () => (fresh().hidden ? undefined : fresh().textContent), press: async () => { (fresh().querySelector("button") as unknown as HTMLElement).click(); await at.settle(); } };
}
const PARTS = { views: [{ groups: [{ name: "Ask", filters: "!done && asks" }, { name: "Orders", filters: "!done && group == 'Orders'" }, { name: "Later", filters: "!done && group == 'later'", folded: true }, { name: "Done", filters: "done && fresh", folded: true }] }] };

it("goes to the first new card in the view's order, in a lower group too, and keeps the card that stands open", async () => {
  const at = await page({ "a.md": card({ title: "A", asks: true }), "m.md": card({ title: "M", group: "Orders" }) }, PARTS, "fill"), to = standing(at, { "n.md": 900, "l.md": 1200 });
  const open = () => at.element.querySelector(".bl-sheet a-card")?.getAttribute("file");
  expect(open()).toBe("a.md");
  await at.write({ "l.md": card({ title: "L", group: "later" }), "n.md": card({ title: "N", group: "Orders" }) });
  expect(to.key()).toBe("Show 2 new");
  await to.press();
  expect([to.scrolled, open(), to.key()]).toEqual([[720], "a.md", undefined]);
  // The key is gone: a group that holds something new does not stay folded over it. What came is lit, and no more a moment later.
  expect(at.shown()).toEqual({ Ask: ["A"], Orders: ["N", "M"], Later: ["L"] });
  const lit = () => [...at.element.querySelectorAll("[data-new]")].map((one) => one.getAttribute("data-file"));
  expect(lit()).toEqual(["n.md", "l.md"]);
  await wait(2700);
  expect(lit()).toEqual([]);
});

it("opens a folded group for what is new in it, and scrolls nothing where the card is in sight", async () => {
  const at = await page({ "a.md": card({ title: "A", asks: true }), "k.md": card({ title: "K", group: "later" }) }, PARTS, "fill"), to = standing(at, { "l.md": 900, "b.md": 60 });
  await at.write({ "l.md": card({ title: "L", group: "later" }) });
  await to.press();
  expect([at.shown(), to.scrolled]).toEqual([{ Ask: ["A"], Later: ["L", "K"] }, [720]]);
  await at.write({ "b.md": card({ title: "B", asks: true }) });
  await to.press();
  expect([at.shown().Ask, to.scrolled.length]).toEqual([["B", "A"], 1]);
});

it("counts on its key only what the view will show: a card no group takes joins without one", async () => {
  const at = await page({ "a.md": card({ title: "A", asks: true }) }, PARTS, "fill"), to = standing(at, {});
  await at.write({ "x.md": card({ title: "X", done: true }) });
  expect([to.key(), at.counts.at(-1)]).toEqual([undefined, [1, "1 to do"]]);
  await at.write({ "y.md": card({ title: "Y", done: true }), "b.md": card({ title: "B", asks: true }) });
  expect(to.key()).toBe("Show 1 new");
  // It has joined all the same: once it says what a group takes, it stands there.
  await at.write({ "x.md": card({ title: "X", asks: true }) });
  await wait(700);
  expect(at.shown().Ask).toContain("X");
});

it("stops no press where its file alone says more of a card and nothing in the list moved", async () => {
  const at = await page({ "a.md": card({ title: "A" }), "b.md": card({ title: "B" }) }, { views: [{ groups: [{ name: "Open" }] }] });
  standing(at, { "a.md": 40, "b.md": 80 });
  const list = at.element.querySelector(".bl-list")!, press = () => { let got = false; const on = at.window.document.createElement("button"); on.addEventListener("click", () => { got = true; }); list.append(on as never); on.dispatchEvent(new at.window.MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 })); on.remove(); return got; };
  await at.write({ "b.md": card({ title: "B", doneAt: 5 }) });
  for (let n = 0; n < 16; n += 1) { await wait(50); expect(press()).toBe(true); }
});

it("goes to the first new card as a table grouped by a field shows them", async () => {
  const at = await page({ "o.md": card({ title: "Mid", group: "A" }) }, { views: [{ groups: [{ name: "Table", type: "table", groupBy: { property: "group" }, order: ["title"], sort: [{ property: "title", direction: "ASC" }] }] }] }, "fill"), to = standing(at, { "a.md": 900, "z.md": 700 });
  await at.write({ "a.md": card({ title: "Alpha", group: "Z" }), "z.md": card({ title: "Zulu", group: "A" }) });
  await to.press();
  expect(to.scrolled).toEqual([520]);
});

it("one card at a time: a question that came there and whose answer was not taken is one of the cards again, with no file changed", async () => {
  for (const first of [LOOKS, { views: [LOOKS.views[1]] }]) {
    const at = await page({ "b.md": card({ title: "B" }) }, first, "fill"), where = () => at.element.querySelector(".bl-bar span:not(.bl-far)")?.textContent;
    if (first === LOOKS) await turnTo(at, "One");
    await at.write({ "a.md": card({ title: "A" }) });
    await wait(700); (at.element.querySelector(".bl-fresh button") as unknown as HTMLElement).click(); await at.settle();
    expect([open(at), where()]).toEqual(["a.md", "1/2"]);
    const a = at.element.querySelector(".bl-sheet a-card") as unknown as HTMLElement & { turn(state: string): void; ahead?: string | undefined };
    a.turn("undo"); await at.settle(); a.ahead = card({ title: "A", done: true }); a.turn("sent"); await wait(50);
    expect([open(at), where(), foot(at)]).toEqual(["b.md", "1/1", []]);
    a.ahead = undefined; a.turn("waits"); await wait(50);
    expect(where()).toBe("2/2");
    press(at, "ArrowLeft"); await at.settle(); expect(open(at)).toBe("a.md");
  }
});

describe("the cards a file of the tab keeps as finished", () => {
  const KEEPS = CARD.replace("static calls", 'static finished = { file: "done.json", text: "---\\ndone: true\\n---\\n" };\n  static calls');
  const GROUPS = (folded = true) => { const sort = [{ property: "title" }]; return { views: [{ groups: [{ name: "Ask", filters: "!done", sort }, { name: "Done", filters: "done", folded, sort }] }] }; };
  const files = (kept?: string) => ({ "a.md": card({ title: "A" }), "b.md": card({ title: "B" }), "x.md": card({ title: "X", done: true }), "y.md": card({ title: "Y", done: true }), ...(kept === undefined ? {} : { "done.json": kept }) });
  const held = () => { let open!: () => void; const read: string[] = [], shut = new Promise<void>((done) => { open = done; }); return { read, open: () => open(), gate: (file: string) => { read.push(file); return file === "x.md" ? shut : undefined; } }; };

  it("are read after the others are drawn, and count from the start", async () => {
    const one = held(), wrote: unknown[] = [], at = await page(files('{"x.md":1000}'), GROUPS(), "", { card: KEEPS, gate: one.gate, wrote });
    expect([at.shown(), at.count("Done"), at.element.querySelector(".bl-headline")?.textContent]).toEqual([{ Ask: ["A", "B"], Done: [] }, "2", "2 to do"]);
    expect(one.read.at(-1)).toBe("x.md");
    // Unfolded before it is read, the group shows what is read, and the rest as it comes.
    (at.element.querySelectorAll(".bl-head")[1] as unknown as HTMLElement).click(); await at.settle();
    expect([at.shown().Done, at.count("Done")]).toEqual([["Y"], "2"]);
    one.open(); await at.settle();
    expect([at.shown(), at.count("Done")]).toEqual([{ Ask: ["A", "B"], Done: ["X", "Y"] }, "2"]);
    expect(wrote).toEqual([["done.json", { "x.md": 1000, "y.md": 1000 }]]);
    await at.write({ "a.md": card({ title: "A", done: true }) });
    expect(wrote.at(-1)).toEqual(["done.json", { "a.md": 2000, "x.md": 1000, "y.md": 1000 }]);
  });

  it("are read with the others where the list is missing, does not read, is of another time or their group stands open", async () => {
    for (const [kept, folded] of [[undefined, true], ["{", true], ["null", true], ['{"x.md":999}', true], ['{"x.md":1000}', false]] as const) {
      const one = held(), at = await page(files(kept), GROUPS(folded), "", { card: KEEPS, gate: one.gate });
      expect(at.shown()).toEqual({});
      one.open(); await at.settle();
      expect([at.shown(), at.count("Done")]).toEqual([{ Ask: ["A", "B"], Done: folded ? [] : ["X", "Y"] }, "2"]);
    }
  });

  it("go back to their place where the list was wrong", async () => {
    const wrong = await page({ "a.md": card({ title: "A" }), "done.json": '{"a.md":1000}' }, GROUPS(), "", { card: KEEPS });
    expect(wrong.shown()).toEqual({ Ask: ["A"] });
  });
});

const APART = CARD.replace("static props = ({ text }) => ({ long: text.length > 60 });", 'static props = ({ text }) => { const day = /^until: "(.*)"$/m.exec(text)?.[1]; return { off: day !== undefined && new Date(day + "T00:00") > new Date() ? day : null }; };\n  static apart = { field: "off", group: { name: "Put off", filters: "off", folded: true } };');
it("gives the cards a class sets apart a group of their own where the view names none, before those folded at the end, and follows the day", async () => {
  const groups = [{ name: "All", filters: "!done" }, { name: "Done", filters: "done", folded: true }];
  const files = { "a.md": card({ title: "A" }), "b.md": card({ title: "B", until: day(1) }), "d.md": card({ title: "D", done: true }) };
  const at = await page(files, { views: [{ groups }] }, "", { card: APART });
  expect(at.shown()).toEqual({ All: ["A"], "Put off": [], Done: [] });
  expect([Object.keys(at.shown()), at.count("Put off")]).toEqual([["All", "Put off", "Done"], "1"]);
  // A view that names the field arranges them itself.
  const said = await page(files, { views: [{ groups: [{ name: "Said", filters: "title.contains('off')" }, ...groups] }] }, "", { card: APART });
  expect(said.count("Put off")).toBe("1");
  const own = await page(files, { views: [{ groups: [{ name: "Waiting", filters: "!done && off" }, ...groups] }] }, "", { card: APART });
  expect(own.shown()).toEqual({ Waiting: ["B"], All: ["A"], Done: [] });
});

it("shows one by one the card that comes, or comes back on its day, where nothing stood, and leaves one that stands", async () => {
  let ahead = 0; const beats: (() => void)[] = [];
  class Later extends Date { constructor(...given: unknown[]) { super(...(given.length === 0 ? [Date.now() + ahead] : given) as [number]); } }
  const window = { Date: Later, setInterval: (press: () => void) => beats.push(press) }, views = [{ type: "one", groups: [{ name: "All", filters: "!done && !off" }] }];
  const stands = (at: Awaited<ReturnType<typeof page>>) => [at.element.querySelector(".bl-sheet a-card")?.getAttribute("file"), at.element.querySelector(".bl-nothing")?.textContent];
  const nextDay = async () => { ahead = 86_400_000; for (const beat of beats) beat(); await new Promise((done) => setTimeout(done, 700)); };
  const files: Record<string, string> = { "a.md": card({ title: "A", until: day(1) }) };
  const at = await page({ ...files }, { views }, "fill", { card: APART, window });
  expect(stands(at)).toEqual([undefined, "All done"]);
  await nextDay();
  expect(stands(at)).toEqual(["a.md", undefined]);
  ahead = 0; beats.length = 0;
  const other = await page({ ...files, "b.md": card({ title: "B" }) }, { views }, "fill", { card: APART, window });
  expect(stands(other)).toEqual(["b.md", undefined]);
  await nextDay();
  expect(stands(other)).toEqual(["b.md", undefined]);
  ahead = 0;
  const empty = await page({ "d.md": card({ title: "D", done: true }) }, { views }, "fill", { card: APART, window });
  await empty.write({ "n.md": card({ title: "N" }) }); await new Promise((done) => setTimeout(done, 700));
  const fresh = [...empty.element.querySelectorAll("button")].find((one) => one.textContent!.includes("new"));
  expect([fresh?.textContent, fresh?.closest("[hidden]")]).toEqual(["Show 1 new", null]); fresh!.click(); await new Promise((done) => setTimeout(done, 20));
  expect(stands(empty)).toEqual(["n.md", undefined]);
});

describe("looking for cards", () => {
  const PICKS = CARD.replace("static props = ", 'static picks = ["kind"];\n  static props = '), old = new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10);
  const views = [{ groups: [{ name: "Open", filters: "!done", sort: [{ property: "title", direction: "ASC" }] }, { name: "Done", filters: "done && date(on) >= today() - '7d'", folded: true }] }, { type: "columns", groups: [{ groupBy: { property: "market" }, filters: "!done" }] }, { type: "one", groups: [{ name: "Open", filters: "!done", sort: [{ property: "title", direction: "ASC" }] }] }];
  const files = { "a.md": card({ title: "Alpha", kind: "ask", market: "US" }, "Restock the blue mug."), "b.md": card({ title: "Beta", kind: "tell", market: "US" }, "Nothing."), "c.md": card({ title: "Gamma", kind: "ask" }, "A Blue box."), "d.md": card({ title: "Delta", done: true, on: old }, "An old blue mug.") };
  const open = async () => {
    const at = await page({ ...files }, { views }, "fill", { card: PICKS }), one = (words: string) => at.element.querySelector(words) as unknown as HTMLElement & { value: string };
    const press = (key: string, on: EventTarget = at.window.document.body as unknown as EventTarget) => on.dispatchEvent(new at.window.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }) as never);
    return { ...at, one, press, type: (words: string) => { one(".bl-find").value = words; one(".bl-find").dispatchEvent(new at.window.Event("input", { bubbles: true }) as never); },
      menu: () => { const event = new at.window.Event("beforetoggle"); Object.assign(event, { newState: "open" }); one(".bl-menu").dispatchEvent(event as never); return [...one(".bl-menu").children].map((each) => each.textContent); },
      choose: (words: string) => ([...one(".bl-menu").querySelectorAll("button")].find((each) => each.textContent!.startsWith(words)) as HTMLElement).click(),
      stands: () => at.element.querySelector(".bl-sheet a-card")?.getAttribute("file") };
  };

  it("finds every word in a card's words or its head, also in a finished card no group takes, and Escape gives the list back", async () => {
    const at = await open(), before = at.shown();
    expect(before).toEqual({ Open: ["Alpha", "Beta", "Gamma"] });
    at.press("/"); expect(at.window.document.activeElement).toBe(at.one(".bl-find"));
    at.type("BLUE"); expect(at.shown()).toEqual({ Open: ["Alpha", "Gamma"], "Found elsewhere": ["Delta"] });
    at.type("mug us"); expect(at.shown()).toEqual({ Open: ["Alpha"] });
    // The card beside the list stays while one types, and the keys lead on from it into what was found.
    expect(at.stands()).toBe("a.md"); at.type("gamma"); expect(at.stands()).toBe("a.md");
    expect((at.element.querySelector('.bl-key[title^="Next"]') as unknown as HTMLButtonElement).disabled).toBe(false);
    at.press("j"); expect(at.stands()).toBe("c.md");
    at.type("zebra"); expect([at.shown(), at.one(".bl-list .bl-nothing").textContent]).toEqual([{}, "Nothing found"]);
    at.press("Escape", at.one(".bl-find")); expect([at.shown(), at.element.querySelector(".bl-find")]).toEqual([before, null]);
  });

  it("finds a number, a word in a list and one in JSON kept as a line, but neither a field's name nor the file's", async () => {
    const at = await open(), found = (words: string) => { at.type(words); return Object.values(at.shown()).flat(); };
    await at.write({ "n.md": card({ title: "Nu", group: 73125, tags: ["violet", { deep: "amber" }], questions: JSON.stringify({ header: "Ship", options: [{ label: "By sea" }] }) }) });
    (at.one(".bl-fresh > button") as HTMLElement).click(); at.press("/");
    for (const words of ["73125", "violet", "amber", "by SEA"]) expect([words, found(words)]).toEqual([words, ["Nu"]]);
    for (const words of ["options", "questions", "n.md", "mtime"]) expect([words, found(words)]).toEqual([words, []]);
  });

  it("leaves the keys of a word still being composed to the input method", async () => {
    const at = await open(); at.press("/"); at.type("blue"); const was = at.shown();
    for (const key of ["Escape", "Enter"]) for (const more of [{ isComposing: true }, { keyCode: 229 }]) {
      const event = new at.window.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
      for (const [name, value] of Object.entries(more)) Object.defineProperty(event, name, { value });
      at.one(".bl-find").dispatchEvent(event as never);
      expect([event.defaultPrevented, at.one(".bl-find").value, at.shown(), at.window.document.activeElement === (at.one(".bl-find") as unknown)]).toEqual([false, "blue", was, true]);
    }
  });

  it("filters by the fields in which the open cards differ, by several at once, and each can be taken out again", async () => {
    const at = await open();
    expect(at.menu()).toEqual(["kind", "ask2", "tell1", "market", "US2", "Other1"]);
    at.choose("ask"); expect([at.shown(), at.stands()]).toEqual([{ Open: ["Alpha", "Gamma"] }, "a.md"]);
    at.choose("Other"); expect([at.shown(), at.stands()]).toEqual([{ Open: ["Gamma"] }, "c.md"]);
    expect([...at.element.querySelectorAll(".bl-picked > button")].map((each) => each.textContent)).toEqual(["ask", "Other"]);
    (at.one(".bl-picked > button") as HTMLElement).click(); (at.one(".bl-picked > button") as HTMLElement).click();
    expect([at.shown(), at.element.querySelector(".bl-picked")]).toEqual([{ Open: ["Alpha", "Beta", "Gamma"] }, null]);
  });

  it("shows one by one the first that is found, and a card the board asks for whatever was looked for", async () => {
    const at = await open();
    at.window.localStorage.clear(); (at.element.querySelectorAll("[role=tab], [role=radio]")[2] as unknown as HTMLElement).click(); await new Promise((done) => setTimeout(done, 20));
    at.press("/"); at.type("gamma"); expect(at.stands()).toBe("c.md");
    at.type("zebra"); expect([at.stands(), at.one(".bl-pane .bl-nothing").textContent]).toEqual([undefined, "Nothing found"]);
    at.type(""); expect(at.stands()).toBe("a.md");
  });
});
