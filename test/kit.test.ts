import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const css = readFileSync(join(ROOT, "kit", "kit.css"), "utf8");
const js = readFileSync(join(ROOT, "kit", "kit.js"), "utf8");
const theme = JSON.parse(readFileSync(join(ROOT, "kit", "theme.json"), "utf8")) as Record<string, string>;
const names = Object.keys(theme).filter((name) => name.startsWith("--"));

/** The string literals of a script, template literals' text between their `${}` included, with its comments left out. */
function literals(source: string): string[] {
  const found: string[] = [];
  let at = 0;
  while (at < source.length) {
    const one = source[at]!;
    const next = source[at + 1];
    if (one === "/" && next === "/") { at = source.indexOf("\n", at); if (at === -1) break; continue; }
    if (one === "/" && next === "*") { at = source.indexOf("*/", at + 2) + 2; continue; }
    if (one === '"' || one === "'") {
      let end = at + 1;
      while (source[end] !== one) end += source[end] === "\\" ? 2 : 1;
      found.push(source.slice(at + 1, end));
      at = end + 1;
      continue;
    }
    if (one === "`") {
      let end = at + 1;
      let text = "";
      while (source[end] !== "`") {
        if (source[end] === "\\") { text += source.slice(end, end + 2); end += 2; continue; }
        if (source[end] === "$" && source[end + 1] === "{") {
          let depth = 1;
          end += 2;
          while (depth > 0) { if (source[end] === "{") depth += 1; else if (source[end] === "}") depth -= 1; end += 1; }
          text += " ";
          continue;
        }
        text += source[end];
        end += 1;
      }
      found.push(text);
      at = end + 1;
      continue;
    }
    at += 1;
  }
  return found;
}

it("is a script the browser can compile, and a stylesheet and a list of the theme's names", () => {
  expect(() => new Function(js)).not.toThrow();
  expect(css).toContain(".kit-chart");
  expect(names.length).toBeGreaterThan(0);
});

it("loads nothing and speaks across no frame's edge: the platform inlines both files under a policy that allows no fetch", () => {
  for (const asks of ["@import", "image-set("]) expect(css, asks).not.toContain(asks);
  // GitHub's rules draw a heading's link mark from a picture they carry in the address itself, which the policy lets a page draw.
  expect([...css.matchAll(/url\(\s*["']?([a-z]+:)/g)].map((match) => match[1])).toEqual(["data:", "data:"]);
  for (const asks of ["fetch(", "import(", "import ", "require(", "XMLHttpRequest", "WebSocket", "EventSource", "sendBeacon", "importScripts", "Worker(", "postMessage", "innerHTML", "eval(", "new Function", ".src", "\"src\"", "\"href\"", "location"]) expect(js, asks).not.toContain(asks);
  // An SVG element is made in its namespace, which is a name and not an address.
  const addresses = [...`${css}\n${js}`.matchAll(/[a-z]+:\/\/[^\s"'`)]*/gi)].map((match) => match[0]);
  expect([...new Set(addresses)]).toEqual(["http://www.w3.org/2000/svg"]);
});

it("carries no words of its own: no Chinese, Japanese or Korean, no English phrase in the script's strings, and no generated text in the stylesheet", () => {
  const scripts = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
  expect(css).not.toMatch(scripts);
  // The one exception is the chat's 引用, its word and its name, which the kit floats over a selection where the board gives a quote.
  const QUOTE_WORDS = ["引用", "Quote", "引用选中的文字", "Quote the selected words"];
  const strings = literals(js).filter((text) => !QUOTE_WORDS.includes(text));
  expect(strings.filter((text) => scripts.test(text))).toEqual([]);
  expect(js.replace(/^\s*\/\/.*$/gm, "").replace(/"[^"\n]*"/g, "")).not.toMatch(scripts);
  expect(strings).toContain("kit-bar");
  // A phrase is two words of letters side by side; class names, keys, event names and an icon's path are not, and the script's
  // directive is the language's.
  expect(strings.filter((text) => text !== "use strict" && /\p{L}{2,}\s+\p{L}{2,}/u.test(text))).toEqual([]);
  // GitHub's rules generate a space and the brackets round a footnote's number, and no letter.
  expect([...css.matchAll(/(?<![\w-])content\s*:\s*([^;}]+)/g)].map((match) => match[1]!.trim()).filter((value) => /\p{L}/u.test(value))).toEqual([]);
});

it("reads only the theme's names the platform sets on the page's root, each of them named in kit/theme.json, and sets none of them", () => {
  const set = new Set([...css.matchAll(/(?:^|[;{\s])(--[\w-]+)\s*:/g)].map((match) => match[1]!));
  const read = new Set([...css.matchAll(/var\(\s*(--[\w-]+)/g)].map((match) => match[1]!).filter((name) => !set.has(name)));
  // GitHub's rules read three names of GitHub's own that its published files set nowhere, so each falls back as GitHub's does.
  const github = ["--bgColor-danger-muted", "--borderColor-muted", "--fgColor-danger"];
  for (const name of github) read.delete(name);
  // What the kit sets is its own: GitHub's colours in each theme, and the ring colour GitHub's files name and never set.
  expect([...set].filter((name) => !/^--gh-\d+$/.test(name))).toEqual(["--borderColor-accent-emphasis"]);
  // Three values the platform hands a page that the kit draws nothing in.
  const unread = ["--warn", "--settled", "--size-display"];
  // The chart and the timeline set their own place on each bar, span and hour, and the views their pill's, in the element's style.
  const own = new Set([...js.matchAll(/(--[\w-]+):\$\{/g)].map((match) => match[1]!));
  expect([...own].sort()).toEqual(["--at", "--from", "--kit-w", "--kit-x", "--to", "--v"]);
  expect([...read].filter((name) => !own.has(name)).sort()).toEqual(names.filter((name) => !unread.includes(name)).sort());
  expect(Object.keys(theme).filter((name) => !name.startsWith("--"))).toEqual(["data-theme", "data-locale"]);
  for (const meaning of Object.values(theme)) expect(meaning.trim()).not.toBe("");
  expect(js).not.toContain("getPropertyValue");
  expect(js).not.toContain("var(--");
});

it("names the settled mark beside the warning, in the platform's order, as a mark on a card that the kit draws nothing in", () => {
  expect(names.slice(names.indexOf("--warn"), names.indexOf("--warn") + 2)).toEqual(["--warn", "--settled"]);
  expect(theme["--settled"]).toContain("met and dealt with");
  expect(theme["--settled"]).toContain("The kit draws nothing in it; a page may.");
  expect(css).not.toContain("var(--settled");
});

it("says work under way as the chat does: a light of --ink passing along --live, which a page under an older platform draws as --quiet, still where motion or forced colours are asked", () => {
  expect(css).toContain(":where(.kit) .kit-working { color: var(--live, var(--quiet)); background: linear-gradient(90deg, var(--live, var(--quiet)) 0 35%, var(--ink) 50%, var(--live, var(--quiet)) 65% 100%) 100% 0 / 300% 100%;");
  expect(css).toContain("animation: kit-working 2s linear infinite;");
  expect(css).toContain("@keyframes kit-working { to { background-position: 0 0; } }");
  for (const media of ["prefers-reduced-motion: reduce", "forced-colors: active"]) expect(css).toContain(`@media (${media}) { :where(.kit) .kit-working { background: none; -webkit-text-fill-color: currentColor; animation: none; } }`);
});

it("reads the theme the platform names on the root, and the language for nothing but how a name and its figure are joined", () => {
  expect(css).toContain(':where([data-theme="dark"])');
  expect(js).toContain("root.dataset.locale || root.lang");
  expect(js).not.toContain("dataset.theme");
});

it("gives a page the signed elements: a card, a button in its three looks, a field, a table, a count, a switch, a list of files, an empty line, a chart and a timeline", () => {
  for (const rule of [".entry {", "button {", "button.primary {", "button:disabled", ".entry-field {", ".entry-field:not(:placeholder-shown)", ".markdown table", ".bp-figures", ".board-views", ".kit-files", ".file-ref {", ".board-empty", ".kit-chart", ".kit-timeline", ".kit-cards", ".bp-row", ".bp-head", ".cx-tip"]) expect(css, rule).toContain(rule);
  expect(js).toMatch(/window\.Kit = Object\.freeze\(\{[\s\S]*h, icon, chart, timeline, views, file/);
  // One Tab stop each: the bars move with the left and right arrows, the spans with the up and down arrows.
  expect(js).toContain('rove(list, buttons, "ArrowLeft", "ArrowRight")');
  expect(js).toContain('rove(list, buttons, "ArrowUp", "ArrowDown")');
  expect(js).not.toContain("cxBoard =");
});

/** Each selector of the stylesheet, its comments left out, inside an `@media` or not. */
function selectors(source: string): string[] {
  // A keyframe's steps are not selectors: an animation is named, and its name is the kit's own.
  const plain = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/@keyframes\s+[\w-]+\s*\{(?:[^{}]*\{[^{}]*\})*\s*\}/g, "");
  const found: string[] = [];
  for (const match of plain.matchAll(/([^{}]+)\{/g)) {
    const head = match[1]!.trim();
    if (head.startsWith("@")) continue;
    let depth = 0;
    let part = "";
    for (const one of head) {
      if (one === "(") depth += 1;
      if (one === ")") depth -= 1;
      if (one === "," && depth === 0) { found.push(part.trim()); part = ""; } else part += one;
    }
    found.push(part.trim());
  }
  return found;
}

it("holds every rule under the class a page takes the kit by, so a page that does not take it is drawn as written", () => {
  const all = selectors(css);
  expect(all.length).toBeGreaterThan(100);
  const outside = all.filter((selector) => {
    const scoped = selector.replace(/^:where\(\[data-theme="(dark|light)"\]\)\s+/, "");
    const first = scoped.split(/\s+|>|\+|~/)[0]!;
    return !(scoped.startsWith(":where(.kit)") || /^(body)?\.kit(?![\w-])/.test(first));
  });
  expect(outside).toEqual([]);
  expect([...css.matchAll(/@keyframes\s+([\w-]+)/g)].map((match) => match[1]).filter((name) => !name!.startsWith("kit-"))).toEqual([]);
  expect(css.replace(/\/\*[\s\S]*?\*\//g, "")).not.toMatch(/:root|(^|[\s,}])html[\s.{,:[]/);
});

it("touches nothing at load that it did not make: no write to the page's root or body, no search for the page's own elements, no listener before a label is shown", () => {
  // 引用 over a selection is the one part that hears the page from its load, and only where the board gives a quote: it is set apart here.
  const all = js.replace(/^\s*\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
  expect(all).toMatch(/^ {2}if \(typeof window\.cxBoard\?\.quote === "function"\) quotePick\(window\.cxBoard\);$/m);
  const code = all.replace(/^ {2}function quotePick[\s\S]*?^ {2}}$/m, "").replace(/^ {2}if \(typeof window\.cxBoard.*$/m, "");
  expect(code).not.toMatch(/quotePick|selectionchange/);
  for (const reach of ["document.body.", "document.documentElement.", "root.", "querySelector", "getElementsBy", "getElementById", "MutationObserver", "document.addEventListener", "document.write", "classList", ".dataset.theme"]) {
    const uses = code.split(reach).length - 1;
    // The label is put in the page's body only where no `.kit` holds the element it labels; `root.dataset.locale` and `root.lang` are read, never written.
    const allowed = { "document.body.": 0, "root.": 2 }[reach] ?? 0;
    expect(uses, reach).toBe(allowed);
  }
  expect(code).toMatch(/\(root\.dataset\.locale \|\| root\.lang\)/);
  // The one listener on the window is added on the first label shown, inside showTip.
  expect([...code.matchAll(/^ {2}addEventListener\(/gm)]).toEqual([]);
  expect(code).toMatch(/function showTip[\s\S]*?addEventListener\("scroll"/);
});
