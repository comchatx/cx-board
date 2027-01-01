/*
 * `<cx-board-list card="…">`: the cards of a tab, arranged by a few lines of data in the words of Obsidian's Bases: views, each with its
 * groups, and for each group which cards, in what order, as lines or as a table, folded or not. The list knows no plugin and none of its fields. It reads
 * the tab's Markdown files, groups, sorts and folds them, keeps them still under a pointer, and shows one whole beside the others.
 *
 * What it is told:
 *   `card`  the element that draws one card, a part of the plugin's (below)
 *   `tab`   the tab it reads; without one, the page's own
 *   `base`  the file of the tab that holds the arrangement, `arrangement.json`; without that file, the lines in the `<script type="application/json">` inside the element
 *   `fill`  the list fills the page, with the card beside it; without it, it stands in the page's flow and a card opens on a tab of its own
 * A view's `type`, where the list fills the page: none, groups one under the other; `columns`, side by side, a folded one a narrow strip, the card
 * over them; `one`, one card at a time, what was just settled under it. A `groupBy` may name several fields: the first that any card has is taken.
 *
 * What the card's element hands over, all of it open to any plugin:
 *   static props({ file, modified, text }, beside)  the fields to group, sort and filter by, over those of the file's head
 *   static beside    the names of other files of the tab those fields stand in; `beside` holds their words by name
 *   static finished  { file, text }: the file of the tab that keeps which cards are finished, and what such a card says at the least, for its place
 *                    until it is read; they are read after the others. Without it every card is read before the list is drawn
 *   static apart     { field, group }: a group for the cards of that field, taken first and standing before those folded at the end, in every view whose own filters do not name it
 *   static picks     the fields a person may filter by, beside those the arrangement groups by
 *   static still     the fields that move no card while the page is open, as whether it was read
 *   static names     { zh, en }, each { field: { displayName, values: { value: words } } }: what people read for a field and its values
 *   static headline(rows)  one sentence over the list; without it, how many cards there are
 *   static empty()   what stands in a tab that never held a card
 *   its attributes `file`, `tab`, `as` ("row", "brief", "whole"), `tight` in a narrow place, `show` the fields a line is asked to show (its group's `order`), `on` where it is the one opened; its property `row`, `own` true on the plugin's own tab
 *   `data-state`     `waits`; `undo`, just settled and to be taken back; `sent`, no more to be taken back and not yet said by its file; `over`, settled with that time gone; `done`; or none; each change is said by `cx-card-change`, with the state it `was`
 *   static calls(row)   true for a card that asks for the board to be shown as it lands, on the plugin's own tab
 *   static count(rows)  [how many, in words], for the tab's icon
 *   `cx-card-back` while a card is being taken back, with `done`, a promise that ends when it is known whether it was: no digit answers a card until then
 *   text             the card's words as they stand, where its file does not say it yet (an answer on its way); the list places it by them
 *   seen(), undo(), rest(), key(name)  the person has it open; took it back; the list has moved it since it was settled; pressed a key while it was the one opened, true where the card took it
 */
(() => {
  "use strict";
  const LISTED = "cx-board-list", { h, icon } = Kit, root = document.documentElement;
  if (window.customElements === undefined || window.customElements.get(LISTED) !== undefined) return;
  const zh = () => Kit.lang === "zh", w = (en, cn) => (zh() ? cn : en), still = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const own = (given) => (given !== null && typeof given === "object" ? given[Kit.lang] ?? given.en ?? given.zh : given);
  const GLYPH = { right: ["M9.5 6l6 6l-6 6"], back: ["M14.5 6l-6 6l6 6"], up: ["M6 14.5l6-6l6 6"], down: ["M6 9.5l6 6l6-6"], fresh: ["M12 19V5.5", "M6.5 11L12 5.5l5.5 5.5"],
    out: ["M6.5 6.5l11 11", "M17.5 6.5l-11 11"], search: ["M10.5 4.5a6 6 0 1 0 0 12a6 6 0 0 0 0-12z", "M15 15l4.5 4.5"], funnel: ["M4.5 5.5h15l-5.75 7v5l-3.5 2v-7z"], tick: ["M5 12.5l4.5 4.5L19 7.5"],
    pin: ["M9 4.5h6", "M10 4.5v5l-2.8 3.4v1.6h9.6v-1.6L14 9.5v-5", "M12 14.5V20"] };

  // ---- What a card says, and the statements that choose by it ----
  const plain = (said) => { try { return JSON.parse(said); } catch { return said.replace(/^'(.*)'$/s, "$1"); } };
  /** A card's head by its keys, any key, and its file's name and time. The words under the head stay in `body`. */
  function propsOf({ file, modified, text }) {
    const found = /^﻿?---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(text), row = { body: text.slice(found?.[0].length ?? 0), file: { name: file.split("/").pop(), path: file, mtime: modified } };
    for (const line of found?.[1].split(/\r?\n/) ?? []) { const one = /^([\p{L}_][\p{L}\p{N}_-]*):[ \t]*(.*)$/su.exec(line); if (one !== null && one[1] !== "file" && one[1] !== "body" && one[2].trim() !== "") row[one[1]] = plain(one[2].trim()); }
    return row;
  }
  const at = (row, path) => path.split(".").reduce((value, key) => (value !== null && typeof value === "object" && Object.hasOwn(value, key) ? value[key] : undefined), row) ?? null;
  /** Every word and number a card's head and words hold, in lists and in JSON kept as one line too; neither the names of fields nor what is known of its file. */
  function saidIn(value) {
    if (typeof value === "string") { if (/^[[{]/.test(value)) { const inner = plain(value); if (typeof inner === "object") return saidIn(inner); } return [value]; }
    if (typeof value === "number") return [String(value)];
    return value !== null && typeof value === "object" ? Object.values(value).flatMap(saidIn) : [];
  }
  const DAY = 86_400_000, SPAN = { h: DAY / 24, d: DAY, w: 7 * DAY };
  const CALLS = {
    contains: (value, one) => (Array.isArray(value) ? value.includes(one) : String(value ?? "").toLowerCase().includes(String(one).toLowerCase())),
    startsWith: (value, one) => String(value ?? "").startsWith(one), endsWith: (value, one) => String(value ?? "").endsWith(one), isEmpty: (value) => value === null || value === "" || value.length === 0,
  };
  const GIVEN = {
    now: () => Date.now(), today: () => new Date().setHours(0, 0, 0, 0),
    /** The time a day or a moment names. A card without one has no time: neither the first of 1970 nor today. */
    date: (one) => { if (typeof one === "number") return one; if (typeof one !== "string" || one.trim() === "") return null; const time = new Date(/^\d{4}-\d\d-\d\d$/.test(one) ? `${one}T00:00` : one).getTime(); return Number.isNaN(time) ? null : time; },
  };
  /** One statement as a test of a card: `!done && level >= 2`, `title.contains("Orders")`, `date(due) <= today() + "2d"`. It is read, never run as code. */
  function statement(words) {
    const marks = [...words.matchAll(/\s*(?:("(?:[^"\\]|\\.)*"|'[^']*')|(\d+(?:\.\d+)?)|([\p{L}_][\p{L}\p{N}_-]*(?:\.[\p{L}_][\p{L}\p{N}_-]*)*)|(&&|\|\||[=!<>]=|[!<>()+,-])|(\S))/gyu)];
    let n = 0;
    const next = () => marks[n]?.[4], wrong = () => new Error(words), take = (mark) => { if (next() !== mark) throw wrong(); n += 1; };
    const within = () => { const all = []; take("("); while (next() !== ")") { all.push(either()); if (next() !== ")") take(","); } n += 1; return all; };
    function one() {
      if (next() === "!") { n += 1; const not = one(); return (row) => !not(row); }
      if (next() === "(") { n += 1; const inner = either(); take(")"); return inner; }
      const [, quoted, number, name] = marks[n] ?? [];
      n += 1;
      if (quoted !== undefined) { const said = quoted[0] === '"' ? JSON.parse(quoted) : quoted.slice(1, -1); return () => said; }
      if (number !== undefined) return () => Number(number);
      if (name === undefined) throw wrong();
      if (["true", "false", "null"].includes(name)) return () => JSON.parse(name);
      if (next() !== "(") return (row) => at(row, name);
      const dot = name.lastIndexOf("."), from = dot < 0 ? GIVEN : CALLS, called = name.slice(dot + 1), given = within();
      if (!Object.hasOwn(from, called)) throw wrong();
      return (row) => from[called](...(dot < 0 ? [] : [at(row, name.slice(0, dot))]), ...given.map((each) => each(row)));
    }
    function sum() {
      let left = one();
      while (next() === "+" || next() === "-") {
        const by = next() === "+" ? 1 : -1, before = left; n += 1; const more = one();
        left = (row) => { const from = before(row), add = more(row), span = /^(\d+) ?([hdw])$/.exec(add); return from === null || add === null ? null : from + by * (span === null ? add : span[1] * SPAN[span[2]]); };
      }
      return left;
    }
    const both = (test) => (a, b) => a !== null && b !== null && test(a, b);
    const TESTS = { "==": (a, b) => a === b, "!=": (a, b) => a !== b, "<": both((a, b) => a < b), ">": both((a, b) => a > b), "<=": both((a, b) => a <= b), ">=": both((a, b) => a >= b) };
    function test() { const left = sum(), by = TESTS[next()]; if (by === undefined) return left; n += 1; const right = sum(); return (row) => by(left(row), right(row)); }
    function all() { let left = test(); while (next() === "&&") { n += 1; const first = left, more = test(); left = (row) => first(row) && more(row); } return left; }
    function either() { let left = all(); while (next() === "||") { n += 1; const first = left, more = all(); left = (row) => first(row) || more(row); } return left; }
    const whole = either();
    if (n !== marks.length) throw wrong();
    return whole;
  }
  /** A `filters` as Bases has it: one statement, or `and`, `or`, `not` over a list of them. None lets every card through. */
  function filterOf(given) {
    if (given === undefined) return () => true;
    if (typeof given === "string") return statement(given);
    const [how, list] = Object.entries(given ?? {})[0] ?? [];
    if (!Array.isArray(list)) throw new Error(JSON.stringify(given));
    const tests = list.map(filterOf);
    if (how === "and") return (row) => tests.every((one) => one(row));
    if (how === "or") return (row) => tests.some((one) => one(row));
    if (how === "not") return (row) => !tests.some((one) => one(row));
    throw new Error(how);
  }
  const less = (x, y) => (typeof x === "string" && typeof y === "string" ? x.localeCompare(y, zh() ? "zh" : "en", { numeric: true }) : x < y ? -1 : 1);
  /** By each property in turn; a card without it stands last, whichever the direction. Never by the file's time: a press on a card writes it, and the card would move. */
  const orderOf = (sort = []) => (a, b) => {
    for (const { property, direction } of sort) {
      const x = at(a.stood, property), y = at(b.stood, property);
      if (x === y) continue;
      if (x === null || y === null) return x === null ? 1 : -1;
      return less(x, y) * (direction === "DESC" ? -1 : 1);
    }
    return a.file < b.file ? 1 : -1;
  };

  // ---- The look ----
  const LOOK = `
  ${LISTED} { display: block; --bl-row: 2rem; --bl-key: 1.75rem; --bl-note: 0.8125rem; --bl-line: #EBE9E2; --bl-ease: cubic-bezier(0.2, 0, 0, 1); color: var(--ink); font-size: var(--size-small); line-height: var(--leading-small); }
  [data-theme="dark"] ${LISTED} { --bl-line: #28302C; }
  ${LISTED} button { cursor: pointer; font: inherit; }
  ${LISTED} [hidden] { display: none !important; }
  ${LISTED}[fill] { position: fixed; inset: 0; container: board-list / inline-size; background: var(--ground); }
  ${LISTED}[fill] > .bl-frame { height: 100%; display: grid; grid-template-columns: minmax(26rem, var(--bl-split, 41%)) minmax(0, 1fr); grid-template-rows: auto auto minmax(0, 1fr); position: relative; overflow: hidden; }
  .bl-top { grid-area: 1 / 1; min-width: 0; padding: var(--space-6) var(--space-6) var(--space-4) var(--space-7); }
  ${LISTED}:not([fill]) .bl-top { padding: 0 0 var(--space-4); }
  .bl-headline { min-height: var(--space-8); margin: 0; font-size: var(--size-title); font-weight: var(--weight-strong); line-height: var(--leading-tight); font-variant-numeric: tabular-nums; }
  .bl-crown { display: flex; align-items: center; gap: var(--space-4); min-height: var(--space-8); }
  .bl-crown > :first-child { flex: 1; min-width: 0; }
  .bl-tools { flex: none; display: flex; gap: var(--space-1); }
  .bl-key[aria-pressed="true"] { background: var(--act-wash); color: var(--ink); }
  .bl-find { box-sizing: border-box; height: calc(var(--space-8) - var(--space-2)); margin-bottom: var(--space-2); padding: 0 var(--space-4); border: 1px solid var(--line); border-radius: var(--radius); background: var(--ground); color: var(--ink); font: inherit; }
  .bl-find:focus { outline: 2px solid var(--act); outline-offset: -1px; }
  .bl-picked { display: flex; flex-wrap: wrap; gap: var(--space-3); margin-top: var(--space-4); }
  .bl-picked > button { display: inline-flex; align-items: center; gap: var(--space-2); height: var(--bl-key); padding: 0 var(--space-3) 0 var(--space-4); border: none; border-radius: var(--radius); background: var(--act-wash); color: var(--ink); }
  .bl-picked .icon { width: 0.875rem; height: 0.875rem; }
  .bl-menu { position: fixed; inset: auto; box-sizing: border-box; min-width: 12rem; max-width: 20rem; max-height: min(26rem, 70vh); margin: 0; overflow-y: auto; padding: var(--space-2); border: 1px solid var(--line); border-radius: var(--radius-large); background: var(--raised); color: var(--ink); font-size: var(--size-small); }
  .bl-menu > p { margin: var(--space-3) var(--space-4) var(--space-1); color: var(--quiet); font-size: var(--size-caption); }
  .bl-menu > button { display: flex; align-items: center; gap: var(--space-4); width: 100%; min-height: var(--space-8); padding: 0 var(--space-4); border: none; border-radius: var(--radius); background: none; color: inherit; font: inherit; text-align: start; }
  .bl-menu > button:hover { background: var(--float-hover); }
  .bl-menu .icon { flex: none; width: 1rem; height: 1rem; visibility: hidden; }
  .bl-menu [aria-checked="true"] .icon { visibility: visible; }
  .bl-menu .bl-n { margin-inline-start: auto; padding-inline-start: var(--space-6); }
  .bl-ways { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-4) var(--space-6); }
  .bl-nav { display: flex; flex-wrap: wrap; gap: var(--space-1); min-width: 0; margin-inline-start: calc(-1 * var(--space-4)); }
  .bl-nav > button { display: inline-flex; align-items: center; gap: var(--space-3); height: var(--bl-key); padding: 0 var(--space-4); border: none; border-radius: var(--radius); background: none; color: var(--quiet); white-space: nowrap; }
  .bl-nav > button:hover { background: var(--float-hover); color: var(--ink); }
  .bl-nav > button[aria-current] { color: var(--ink); font-weight: var(--weight-strong); }
  .bl-n { color: var(--quiet); font-weight: var(--weight-regular); font-variant-numeric: tabular-nums; }
  .bl-wrong { margin: 0 var(--space-6) var(--space-4) var(--space-7); color: var(--quiet); overflow-wrap: anywhere; }
  .bl-fresh { grid-area: 2 / 1; padding: 0 var(--space-5) var(--space-4); }
  .bl-fresh > button { display: flex; align-items: center; justify-content: center; gap: var(--space-3); width: 100%; height: var(--space-8); border: none; border-radius: var(--radius); background: var(--act-wash); color: var(--ink); font-weight: var(--weight-strong); }
  .bl-fresh > button:hover { background: var(--act); color: var(--act-ink); }
  .bl-fresh .icon { width: 1rem; height: 1rem; }
  ${LISTED}[fill] .bl-list { grid-area: 3 / 1; min-width: 0; overflow: hidden auto; overflow-anchor: none; overscroll-behavior: contain; padding-bottom: 3rem; outline: none; scrollbar-width: thin; scrollbar-color: var(--line) transparent; }
  .bl-group { margin-bottom: var(--space-5); }
  .bl-rests [data-key]:not(:has([data-state="undo"])) { pointer-events: none; }
  /* What just came is marked by a ground, for a moment, so the eye finds it; over the card, since a card may have a ground of its own. */
  .bl-list [data-new] { position: relative; }
  .bl-list [data-new]::before { content: ""; position: absolute; z-index: 1; inset: 0 var(--space-5); border-radius: var(--radius-large); background: color-mix(in srgb, var(--act) 14%, transparent); pointer-events: none; animation: bl-came 2.6s var(--bl-ease) both; }
  @keyframes bl-came { 0%, 60% { opacity: 1; } 100% { opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .bl-list [data-new]::before { animation: none; } }
  .bl-group > h2 { margin: 0; font-size: var(--bl-note); line-height: inherit; }
  .bl-head { display: flex; align-items: center; gap: var(--space-3); width: 100%; height: var(--bl-row); margin: 0; padding: 0 var(--space-6) 0 var(--space-7); border: none; background: none; color: var(--ink); font-weight: var(--weight-strong) !important; text-align: start; }
  .bl-head:hover { background: none !important; }
  .bl-head > .icon { width: .875rem; height: .875rem; margin-inline-start: calc(-1 * (.875rem + var(--space-2))); color: var(--quiet); opacity: 0; }
  .bl-head:hover > .icon, .bl-head:focus-visible > .icon, .bl-head[aria-expanded="false"] > .icon { opacity: 1; }
  .bl-head[aria-expanded="true"] > .icon { rotate: 90deg; }
  /* The name lit on the way to the groups is the first group's heading while that way stands. */
  [data-led] > .bl-list > .bl-group:first-child:not([data-focus]):has(.bl-head[aria-expanded="true"]) > h2 { display: none; }
  .bl-group ul { margin: 0; padding: 0; list-style: none; }
  .bl-group[data-focus] { margin: 0 var(--space-5) var(--space-6); padding: var(--space-2) 0 var(--space-3); background: var(--wash); border-radius: var(--radius-large); }
  .bl-group[data-focus] .bl-head { padding-inline-start: var(--space-6); font-size: var(--size-body); }
  .bl-table { margin: 0 var(--space-5) 0 var(--space-6); display: grid; grid-template-columns: minmax(0, 1fr) repeat(var(--bl-columns), auto); }
  .bl-tr { position: relative; display: grid; grid-column: 1 / -1; grid-template-columns: subgrid; column-gap: var(--space-7); align-items: center; min-height: var(--bl-row); padding: 0 var(--space-4); border-bottom: 1px solid var(--bl-line); }
  .bl-tr[data-head] { min-height: 1.75rem; color: var(--quiet); font-size: var(--size-caption); }
  .bl-tr[data-by] { min-height: 2.25rem; align-items: end; padding-bottom: var(--space-2); font-weight: var(--weight-strong); border-bottom-color: var(--line); }
  .bl-tr[data-by] > span, .bl-tr > .bl-settled { grid-column: 1 / -1; }
  .bl-tr[data-file]:hover { background: var(--hover); }
  .bl-tr[data-on] { background: var(--wash); }
  .bl-tr > .bl-cell { min-width: 0; color: var(--quiet); font-size: var(--bl-note); }
  .bl-title { min-width: 0; padding: 0; border: none; background: none !important; color: var(--ink); text-align: start; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .bl-title::after { content: ""; position: absolute; inset: 0; }
  .bl-pane { grid-area: 1 / 2 / 4 / 3; min-width: 0; display: grid; grid-template-rows: auto minmax(0, 1fr) auto; background: var(--raised); border-inline-start: 1px solid var(--line); }
  .bl-bar { display: flex; align-items: center; gap: var(--space-1); height: 3rem; padding: 0 var(--space-5) 0 var(--space-4); }
  .bl-bar > span { padding: 0 var(--space-4); color: var(--quiet); font-size: var(--bl-note); font-variant-numeric: tabular-nums; }
  .bl-key { flex: none; display: inline-flex; align-items: center; justify-content: center; width: var(--bl-key); height: var(--bl-key); padding: 0; border: none; border-radius: var(--radius); background: none; color: var(--quiet); }
  .bl-key:hover:not(:disabled) { background: var(--float-hover); color: var(--ink); }
  .bl-key:disabled { opacity: .35; cursor: default; background: none !important; }
  .bl-key .icon { width: 1.125rem; height: 1.125rem; }
  .bl-key[data-back] { display: none; }
  .bl-body { min-height: 0; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: var(--line) transparent; }
  .bl-sheet { max-width: 44rem; margin: 0 auto; padding: var(--space-6) var(--space-8) 3rem; }
  .bl-nothing { display: grid; place-content: center; min-height: 40%; padding: var(--space-6); color: var(--quiet); font-size: var(--size-lead); }
  .bl-divider { position: absolute; z-index: 3; top: 0; bottom: 0; left: max(26rem, var(--bl-split, 41%)); width: 9px; margin-left: -4px; cursor: col-resize; touch-action: none; }
  .bl-divider::after { content: ""; position: absolute; inset: 0 3px; background: var(--act); opacity: 0; }
  .bl-divider:hover::after, .bl-divider[data-held]::after { opacity: 1; }
  .bl-foot { box-sizing: border-box; width: min(44rem, 100% - 2 * var(--space-5)); max-height: 9rem; margin: var(--space-3) auto var(--space-5); display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-2); overflow-y: auto; scrollbar-width: thin; scrollbar-color: var(--line) transparent; }
  .bl-foot:empty { display: none; }
  .bl-foot > * { min-width: 0; padding: var(--space-1) 0; background: var(--raised); border: 1px solid var(--line); border-radius: var(--radius-large); }
  .bl-gap { flex: 1; }
  .bl-tabs { display: flex; min-width: 0; gap: var(--space-1); padding: 0 !important; overflow: hidden; }
  .bl-tab { display: inline-flex; align-items: center; min-width: 0; max-width: 11rem; border-radius: var(--radius); }
  .bl-tab[data-on] { background: var(--wash); }
  .bl-tab > button:first-child { min-width: 0; height: var(--bl-key); padding: 0 var(--space-4); border: none; background: none; color: inherit; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .bl-tab[data-on] > button:first-child { color: var(--ink); font-weight: var(--weight-strong); }
  .bl-tab > .bl-key { width: 1.5rem; } .bl-tab .icon { width: .75rem; height: .75rem; }
  .bl-key[aria-pressed="true"] { background: var(--wash); color: var(--ink); }
  .bl-frame[data-look] { grid-template-columns: minmax(0, 1fr) !important; }
  .bl-frame[data-look] > .bl-divider { display: none; }
  /* Side by side: a group is a column that scrolls by itself, a folded one a strip with its name along it. */
  .bl-frame[data-look="columns"] > .bl-list { display: grid; grid-template-rows: minmax(0, 1fr); overflow: auto hidden; padding: 0; border-top: 1px solid var(--bl-line); scroll-snap-type: x proximity; }
  [data-look="columns"] > .bl-list > .bl-group { min-width: 0; margin: 0; padding: 0 0 var(--space-7); overflow: hidden auto; overflow-anchor: none; border-inline-start: 1px solid var(--bl-line); border-radius: 0; background: none; scroll-snap-align: start; scrollbar-width: none; }
  [data-look="columns"] > .bl-list > .bl-group:first-child { border-inline-start: none; }
  [data-look="columns"] .bl-group > h2 { position: sticky; top: 0; z-index: 2; background: var(--ground); font-size: var(--size-small); }
  [data-look="columns"] .bl-head { height: 2.75rem; padding-inline: var(--space-6); font-size: inherit; }
  [data-look="columns"] .bl-head > .icon { order: 9; margin-inline-start: auto; }
  [data-look="columns"] .bl-head[aria-expanded="true"] > .icon { rotate: 180deg; }
  [data-look="columns"] .bl-group[data-shut] { padding: 0; overflow: hidden; }
  [data-look="columns"] .bl-group[data-shut] > h2 { height: 100%; }
  [data-look="columns"] .bl-group[data-shut] .bl-head { height: 100%; padding: var(--space-5) 0; writing-mode: vertical-rl; letter-spacing: .1em; color: var(--quiet); }
  [data-look="columns"] .bl-group[data-shut] .bl-head:hover { background: var(--hover) !important; color: var(--ink); }
  [data-look="columns"] .bl-group[data-shut] .bl-head > .icon { display: none; }
  [data-look="columns"] .bl-group[data-shut] .bl-n { writing-mode: horizontal-tb; letter-spacing: 0; }
  /* The card comes from the side away from the column it was pressed in, under the head, so both stay in sight. */
  .bl-frame[data-look="columns"] > .bl-pane { grid-area: 3 / 1; position: relative; z-index: 5; justify-self: end; box-sizing: border-box; width: min(47rem, 100%); translate: 100% 0; visibility: hidden; border: solid var(--line); border-width: 1px 0 0 1px; transition: translate 300ms var(--bl-ease), visibility 0s 300ms; }
  .bl-frame[data-look="columns"][data-side="start"] > .bl-pane { justify-self: start; translate: -100% 0; border-width: 1px 1px 0 0; }
  .bl-frame[data-look="columns"][data-open] > .bl-pane { translate: none; visibility: visible; transition: translate 300ms var(--bl-ease); }
  [data-look="columns"] .bl-key[data-back] { display: inline-flex; }
  /* One card at a time, on top of its pile. */
  .bl-frame[data-look="one"] > .bl-list { display: none; }
  .bl-frame[data-look="one"] > .bl-pane { grid-area: 3 / 1; background: none; border: none; }
  [data-look="one"] .bl-bar { box-sizing: border-box; width: min(48rem, 100% - 2 * var(--space-6)); margin: 0 auto; padding: 0; }
  [data-look="one"] .bl-bar > .bl-far { flex: 1; height: 3px; margin: 0 var(--space-5); padding: 0; border-radius: 2px; background: var(--line); overflow: hidden; }
  .bl-far > i { display: block; height: 100%; background: var(--ink); transition: width 300ms var(--bl-ease); }
  [data-look="one"] .bl-body { padding: 0 var(--space-6); scrollbar-gutter: stable both-edges; }
  [data-look="one"] .bl-sheet { box-sizing: border-box; max-width: 48rem; margin-bottom: var(--space-8); padding: var(--space-7) 2.5rem; background: var(--raised); border: 1px solid var(--line); border-radius: var(--radius-large); }
  [data-look="one"] .bl-sheet[data-pile="1"] { box-shadow: 0 7px 0 -3px var(--raised), 0 7px 0 -2px var(--line); }
  [data-look="one"] .bl-sheet[data-pile="2"] { box-shadow: 0 7px 0 -3px var(--raised), 0 7px 0 -2px var(--line), 0 14px 0 -6px var(--raised), 0 14px 0 -5px var(--line); }
  ${LISTED}[data-alone] > .bl-frame { display: block; height: 100%; overflow-y: auto; background: var(--raised); }
  @container board-list (max-width: 47.49rem) {
    .bl-frame { grid-template-columns: minmax(0, 1fr) !important; }
    .bl-frame > .bl-divider { display: none; }
    .bl-top { padding: var(--space-5) var(--space-4) var(--space-4) var(--space-6); }
    .bl-headline { font-size: var(--size-lead); }
    .bl-nav { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; width: calc(100% + var(--space-4)); }
    .bl-nav > button { flex: none; padding-inline: var(--space-3); }
    .bl-head { padding-inline: var(--space-6); }
    .bl-head > .icon { order: 9; margin-inline-start: 0; opacity: 1; }
    .bl-frame:not([data-look="one"]) > .bl-pane { grid-area: auto; position: absolute; z-index: 5; inset: 0; width: auto; border: none; translate: 100% 0; visibility: hidden; transition: translate 300ms var(--bl-ease), visibility 0s 300ms; }
    .bl-frame[data-open]:not([data-look="one"]) > .bl-pane { translate: none; visibility: visible; transition: translate 300ms var(--bl-ease); }
    .bl-key[data-back] { display: inline-flex; }
    .bl-sheet { padding: var(--space-4) var(--space-6) var(--space-8); }
    .bl-bar > .bl-tabs, .bl-key[data-pin] { display: none; }
    .bl-frame[data-look="columns"] > .bl-list { grid-template-columns: none !important; grid-auto-flow: column; grid-auto-columns: 86%; scroll-snap-type: x mandatory; }
    [data-look="one"] .bl-body { padding-inline: var(--space-4); scrollbar-gutter: auto; }
    [data-look="one"] .bl-sheet { padding: var(--space-6); }
    .bl-table { grid-template-columns: minmax(0, 1fr) auto; }
    .bl-tr > .bl-cell:not(:last-child) { display: none; }
  }
  @media (prefers-reduced-motion: reduce) { ${LISTED} * { transition: none !important; } }`;
  const styled = () => { if (document.getElementById(`${LISTED}-style`) !== null) return; const style = document.createElement("style"); style.id = `${LISTED}-style`; style.textContent = LOOK; document.head.append(style); };

  /** The children of a place made to be these nodes, those already there never moved, so a card typed in keeps its keyboard. */
  function put(parent, nodes) {
    const keep = new Set(nodes);
    for (const one of [...parent.childNodes]) if (!keep.has(one)) one.remove();
    nodes.forEach((node, n) => { if (parent.childNodes[n] !== node) parent.insertBefore(node, parent.childNodes[n] ?? null); });
  }
  const WAVE = 8, NARROW = 760, AGAIN_MS = 3000, FIRST_MS = 8000, LIT_MS = 2600;

  window.customElements.define(LISTED, class extends window.HTMLElement {
    /** For a test, and for a page that wants the same statements. */
    static filterOf = filterOf;
    static propsOf = propsOf;
    connectedCallback() {
      if (this.made) return;
      this.made = true;
      // The board puts a part's script before the page's lines: the arrangement inside the element may not be read yet.
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => this.#start()); else this.#start();
    }

    #start() {
      styled();
      const board = window.cxBoard, tab = this.getAttribute("tab") ?? undefined, name = this.getAttribute("card"), file = this.getAttribute("base") ?? "arrangement.json", fills = this.hasAttribute("fill");
      const Card = window.customElements.get(name), named = (one) => (tab === undefined ? one : { tab, file: one }), inside = this.querySelector("script[type='application/json']")?.textContent ?? '{"views":[]}';
      // The frame is as tall as the page's root: a list that fills the page leaves the root small, and takes the whole of the tab.
      if (fills) root.style.height = "1px";
      /** File → `{ file, modified, text, props, stood }`: what the card says now, and what it said when it was last given its place. */
      const rows = new Map(), coming = new Map(), cells = new Map(), wholes = new Map(), sections = new Map(), unfolded = new Map(), feet = new Map(), lit = new Set(), beside = {}, times = {}, settled = new Set();
      let base, saidAt, broken, first = true, alone, cur, itself = true, since = 0, open = false, narrow = false, view = 0, ever = false, wanted, /** Finished card → the time its file had when it was read so. */ known, pins = [];

      const top = h("header", { class: "bl-top" }), fresh = h("div", { class: "bl-fresh", hidden: true }), list = h("main", { class: "bl-list", tabindex: "-1" });
      const bar = h("div", { class: "bl-bar" }), body = h("div", { class: "bl-body" }), foot = h("div", { class: "bl-foot" }), pane = h("section", { class: "bl-pane", "aria-label": w("Card", "卡片") }, bar, body, foot), divider = h("div", { class: "bl-divider", role: "separator", "aria-orientation": "vertical" });
      const frame = h("div", { class: "bl-frame" }, top, fresh, list, fills && pane, fills && divider);
      this.append(frame);

      // ---- What people read ----
      const names = (property) => ({ ...own(Card?.names)?.[property], ...base.properties?.[property] });
      const nameOf = (property) => own(names(property).displayName) ?? property;
      const dayOf = (time, hour) => {
        const one = new Date(time);
        if (hour && one.toDateString() === new Date().toDateString()) return one.toLocaleTimeString("en", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
        return zh() ? `${one.getMonth() + 1} 月 ${one.getDate()} 日` : one.toLocaleDateString("en", { month: "short", day: "numeric" });
      };
      const print = (property, value) => own(names(property).values?.[value]) ?? (value === null || typeof value === "object" ? "" : typeof value === "number" && value > 1e11 ? dayOf(value, true) : /^\d{4}-\d\d-\d\d$/.test(value) ? dayOf(`${value}T00:00`) : String(value));

      // ---- Which cards stand where ----
      /** An element that draws the card, wherever it stands: each knows the card's state. */
      const drawnOf = (file) => cells.get(file) ?? wholes.get(file), stateOf = (file) => drawnOf(file)?.dataset.state, wrong = [];
      const views = () => base?.views ?? [], now = () => views()[view] ?? { groups: [] };
      const look = () => (fills ? now().type : undefined), /** Whether a card that is open lies over the others. */ over = () => look() === "columns" || (narrow && look() !== "one");
      const reads = (given, none) => { try { return filterOf(given); } catch (error) { wrong.push(error.message); return none; } };
      /** The groups of a view with their cards. A card stands in the first group that takes it; one past a group's `limit` goes on to the next. */
      function placed(all = [...rows.values()]) {
        wrong.length = 0;
        const { filters, groups: given = [] } = now(), apart = Card?.apart, adds = apart !== undefined && !new RegExp(`\\b${apart.field}\\b`).test(JSON.stringify([filters, given.map((one) => one.filters)]).replace(/'[^']*'|\\"[^"]*\\"/g, "")), groups = adds ? [apart.group, ...given] : given, every = [reads(base.filters, () => true), reads(filters, () => true)], left = new Set(all.filter((row) => every.every((test) => test(row.stood)) && matches(row))), out = [];
        groups.forEach((given, n) => {
          const fields = [given.groupBy?.property].flat(), group = given.groupBy === undefined ? given : { ...given, groupBy: { ...given.groupBy, property: fields.find((one) => [...left].some((row) => at(row.stood, one) !== null)) ?? fields[0] } };
          const test = reads(group.filters, () => false), mine = [...left].filter((row) => test(row.stood)).sort(orderOf(group.sort)).slice(0, group.limit);
          for (const row of mine) left.delete(row);
          const count = (some) => some.filter((row) => live(row) && test(row.props)).length;
          if (group.groupBy === undefined || group.type === "table") { out.push({ ...group, key: `${n}`, words: own(group.name) ?? "", rows: mine, count: count(mine) }); return; }
          for (const [value, some] of spread(group, mine)) out.push({ ...group, key: `${n}/${value}`, words: value === null ? own(group.name) ?? w("Other", "其他") : print(group.groupBy.property, value), rows: some, count: count(some) });
        });
        // A finished card whose file is still to be read counts in its group, and is no line of it yet.
        // The group of its own stands as the first of those folded at the end.
        if (adds && out[0]?.key === "0") { const one = out.shift(); let n = out.length; while (n > 0 && out[n - 1].folded === true) n -= 1; out.splice(n, 0, one); }
        // What is looked for is found wherever it is: a card that no group of this view takes, as one finished long ago, stands at the end.
        if (query !== "") {
          const taken = new Set(out.flatMap((one) => one.rows)), rest = all.filter((row) => !taken.has(row) && matches(row)).sort(orderOf([{ property: "file.name", direction: "DESC" }]));
          out.push({ key: "rest", words: w("Found elsewhere", "别处找到的"), rows: rest, count: rest.filter(live).length });
        }
        return out.map((one) => ({ ...one, rows: one.rows.filter((row) => row.later !== true), later: one.rows.filter((row) => row.later === true) })).filter((one) => one.rows.length + one.later.length > 0);
      }
      /** The cards of a group by the values of its `groupBy`, in the order `properties` gives them, else by the value; those without one last. */
      function spread({ groupBy: { property, direction } }, some) {
        const known = Object.keys(names(property).values ?? {}), place = (value) => (known.includes(String(value)) ? known.indexOf(String(value)) : known.length), found = new Map();
        for (const row of some) { const value = at(row.stood, property); found.set(value, [...(found.get(value) ?? []), row]); }
        return [...found].sort(([a], [b]) => (a === null || b === null ? Number(a === null) - Number(b === null) : (place(a) - place(b) || less(a, b)) * (direction === "DESC" ? -1 : 1)));
      }
      // ---- What a person looks for. It lasts while the page is open, and is nobody else's ----
      let finding = false, query = "";
      const only = new Map(), found = new Map(), /** While words are looked for, a group that lies folded would hide what it has: it is open until it is folded by hand. */ folds = () => (query === "" ? unfolded : found);
      const shut = (group) => folds().get(group.words) ?? (query === "" && group.folded === true);
      const picks = () => [...new Set([...(Card?.picks ?? []), ...views().flatMap((one) => one.groups ?? []).flatMap((one) => one.groupBy?.property ?? [])])], filtered = () => [...only.values()].some((some) => some.size > 0);
      /** Every word of the query, in the card's words or in any field of its head. */
      function matches(row) {
        for (const [field, some] of only) if (some.size > 0 && !some.has(at(row.stood, field))) return false;
        if (query === "") return true;
        if (row.said?.of !== row.props) row.said = { of: row.props, words: [...saidIn({ ...propsOf(row), file: undefined }), ...Object.values(row.props).filter((one) => typeof one === "string" && !/^[[{]/.test(one))].join("\n").toLowerCase() };
        return query.split(/\s+/).every((one) => row.said.words.includes(one));
      }
      /** The list as it stands for other words or another filter. A card beside the list stays while one types; one by one, and for a filter, the first that is left takes its place. */
      function sift(change, turns = false) {
        paint(() => { change(); if ((turns || look() === "one") && !over() && !order().includes(cur)) see(opens(), "auto"); }, false);
        list.scrollTop = 0;
      }
      const search = (words) => { if (words !== query) sift(() => { if (words === "") found.clear(); query = words; }); };
      const find = h("input", { class: "bl-find", type: "text", oninput: (event) => { if (!event.isComposing) search(find.value.trim().toLowerCase()); }, oncompositionend: () => search(find.value.trim().toLowerCase()), onkeydown: (event) => {
        event.stopPropagation();
        // While a Chinese word is being composed its keys are the input method's: Escape drops its letters. Safari says so by 229 alone.
        if (event.isComposing || event.keyCode === 229) return;
        if (event.key === "Escape") { event.preventDefault(); closeFind(); } else if (event.key === "Enter") list.focus({ preventScroll: true });
      } });
      function openFind() { finding = true; draw(); find.focus(); }
      function closeFind() { finding = false; find.value = ""; search(""); draw(); list.focus({ preventScroll: true }); }
      const valued = (field, value) => print(field, value) || w("Other", "其他");
      /** The fields by which the open cards differ, each with its values and how many cards have them. */
      const choices = () => { const open = [...rows.values()].filter((row) => live(row) && at(row.props, "done") !== true); return picks().map((field) => [field, spread({ groupBy: { property: field } }, open)]).filter(([field, some]) => some.length > 1 || only.get(field)?.size > 0); };
      const pick = (field, value) => sift(() => { const some = only.get(field) ?? new Set(); only.set(field, some); if (!some.delete(value)) some.add(value); }, true);
      // The browser's own popover: it lies over all, and a press beside it or Escape shuts it.
      const menu = h("div", { class: "bl-menu", popover: "auto", role: "menu", onkeydown: (event) => {
        const all = [...menu.querySelectorAll("button")], by = { ArrowDown: 1, ArrowUp: -1 }[event.key];
        if (by !== undefined) { event.preventDefault(); all[(all.indexOf(document.activeElement) + by + all.length) % all.length]?.focus(); }
      } });
      menu.addEventListener("beforetoggle", (event) => {
        if (event.newState !== "open") return;
        const from = tools.lastChild.getBoundingClientRect();
        menu.setAttribute("aria-label", w("Filter", "筛选"));
        menu.style.top = `${from.bottom + 4}px`; menu.style.right = `${Math.max(8, document.documentElement.clientWidth - from.right)}px`;
        menu.replaceChildren(...choices().flatMap(([field, all]) => [h("p", {}, nameOf(field)), ...all.map(([value, some]) => {
          const one = h("button", { type: "button", role: "menuitemcheckbox", "aria-checked": String(only.get(field)?.has(value) === true), onclick: () => { pick(field, value); one.setAttribute("aria-checked", String(only.get(field).has(value))); } }, icon(...GLYPH.tick), h("span", {}, valued(field, value)), h("span", { class: "bl-n" }, some.length));
          return one;
        })]));
      });
      if (fills) { frame.append(menu); window.addEventListener("blur", () => menu.hidePopover?.()); }
      const live = (row) => !settled.has(row.file);
      /** The cards in the order they stand, those folded away left out: what ↑, ↓ and the next one go by. */
      const inOrder = (group) => (group.type === "table" && group.groupBy !== undefined ? spread(group, group.rows).flatMap(([, some]) => some) : group.rows);
      const order = (groups = placed()) => groups.filter((one) => !shut(one)).flatMap(inOrder).filter(live).map((row) => row.file);

      // ---- The list keeps still ----
      /** Where the pointer last was, and when it last pressed. */
      const hand = { x: 0, y: 0, touch: false, last: 0 };
      /** Something moved by itself: a line of the list, or the card beside it. What counts is the first frame that shows it, on a slow computer later than when it was done. */
      let returning = 0;
      const shown = {}, moves = (what) => { const one = shown[what] = { seen: Infinity }; requestAnimationFrame(() => requestAnimationFrame(() => { one.seen = performance.now(); })); };
      /** Whether the hand made this press before anybody could aim at the new place, by the press's own time. */
      const tooSoon = (event, what) => event.timeStamp - (shown[what]?.seen ?? -Infinity) < 400;
      /** While a finger or a button is down the list stays as it is: a key drawn anew under it would get no press at all. */
      let down = false, lifted = () => {};
      const lift = () => new Promise((then) => { if (!down) then(); else { const before = lifted; lifted = () => { before(); then(); }; } });
      const raise = () => { if (down) setTimeout(() => { down = false; const then = lifted; lifted = () => {}; then(); }, 0); };
      for (const name of ["pointerup", "pointercancel", "blur"]) window.addEventListener(name, raise, true);
      const reading = () => { const held = document.activeElement; return list.contains(held) && held.matches("textarea, input:not([type=radio], [type=checkbox])"); };
      /** No hand on the list: a pointer is away half a second after it left, a finger 2.5 s after its last touch. */
      const rests = () => !down && (hand.touch ? Date.now() - hand.last > 2500 : !list.matches(":hover") && Date.now() - (hand.left ?? 0) >= 500);
      let waiting;
      /**
       * With no hand on the list a settled line leaves when its own time is over, whatever runs elsewhere; under one it stands still. What else would
       * move a card waits for the same, and for whoever writes in the list: a line taken out leaves the field they write in where it is, a card moved may not.
       */
      function settle(ms = 500) {
        clearTimeout(waiting);
        waiting = setTimeout(() => {
          const left = [...settled].filter((one) => stateOf(one) !== "undo"), stale = [...rows.values()].filter((row) => row.stood !== row.place && live(row));
          if (settled.size === 0 && stale.length === 0) return;
          const moved = reading() ? [] : stale;
          if (!rests() || left.length + moved.length === 0) { settle(); return; }
          for (const row of moved) stand(row);
          for (const one of left) { settled.delete(one); const row = rows.get(one); if (row !== undefined) { place(row, propsNow(row)); stand(row); } }
          paint(() => { for (const one of left) { drawnOf(one)?.rest?.(); feet.delete(one); } }, true, undefined, true);
          settle();
        }, ms);
      }
      function stand(row) { row.stood = row.place; }
      /** What a card says now: as its file has it, or as its own element says it stands where that is ahead of the file (`text`). */
      function propsNow(given) { const text = drawnOf(given.file)?.text, row = text === undefined ? given : { ...given, text }; return { ...propsOf(row), ...Card?.props?.(row, beside) }; }
      /** What gives a card its place: what it says now, but for what moves no card while the page is open, unless that is said anew. The same words are the same object. */
      function place(row, props) {
        const kept = Object.fromEntries((Card?.still ?? []).filter((field) => row.stood !== undefined && at(row.stood, field) && !at(props, field) && at(props, "done") !== true).map((field) => [field, row.stood[field]])), next = { ...props, ...kept };
        row.props = props; row.place = JSON.stringify(next) === JSON.stringify(row.stood) ? row.stood : next; row.stood ??= row.place;
      }

      // ---- The page, drawn ----
      const key = (glyph, words, press, more = {}) => h("button", { type: "button", class: "bl-key", title: more.hint === undefined ? words : `${words}  ${more.hint}`, "aria-label": words, disabled: more.disabled === true, "data-back": more.back, onclick: press }, icon(...GLYPH[glyph]));
      /**
       * Every element that draws a card is made here. Out of the page, as in a folded group or once another card took its place beside the list, nobody
       * hears what it says; so it is heard here: an answer not taken after all would stay out of sight as answered.
       */
      function elementOf(file, as) {
        const made = document.createElement(name);
        made.setAttribute("file", file);
        if (as !== undefined) made.setAttribute("as", as);
        if (tab !== undefined) made.setAttribute("tab", tab);
        made.own = tab === undefined;
        made.addEventListener("cx-card-change", ({ detail }) => { if (!made.isConnected) this_.dispatchEvent(new CustomEvent("cx-card-change", { detail })); });
        return made;
      }
      /** One card's element in the list, kept as long as its file is there. */
      function cellOf(row, as, group) {
        let made = cells.get(row.file);
        if (made === undefined) { made = elementOf(row.file); cells.set(row.file, made); made.item = h("li", { "data-key": row.file, "data-file": row.file }); }
        made.row = row;
        const show = group?.type === "table" || group?.order === undefined ? null : group.order.join(" ");
        if (show === null) made.removeAttribute("show"); else if (made.getAttribute("show") !== show) made.setAttribute("show", show);
        for (const [one, on] of [["tight", over()], ["on", row.file === cur && (open || (fills && !over()))]]) if (made.hasAttribute(one) !== on) made.toggleAttribute(one, on);
        if (made.getAttribute("as") !== as) made.setAttribute("as", as);
        return made;
      }
      const itemOf = (row, group) => { const made = cellOf(row, group.brief === true || look() === "columns" ? "brief" : "row", group); if (made.parentNode !== made.item) made.item.replaceChildren(made); made.item.toggleAttribute("data-new", lit.has(row.file)); return made.item; };
      function tableOf(group) {
        const given = group.order ?? ["title"], columns = given.filter((one, n) => n === 0 || group.rows.some((row) => print(one, at(row.stood, one)) !== ""));
        const line = (row) => {
          if (settled.has(row.file)) { const made = cellOf(row, "brief", group), box = h("div", { class: "bl-settled" }, made); return h("div", { class: "bl-tr", "data-key": row.file }, box); }
          cellOf(row, "brief", group);
          return h("div", { class: "bl-tr", role: "row", "data-key": row.file, "data-file": row.file, "data-new": lit.has(row.file), "data-on": row.file === cur && fills && !narrow }, columns.map((one, n) => (n > 0 ? h("span", { class: "bl-cell", role: "cell" }, print(one, at(row.props, one))) : h("button", { type: "button", class: "bl-title", dir: "auto", onclick: () => show(row.file) }, print(one, at(row.props, one)) || row.file))));
        };
        return h("div", { class: "bl-table", role: "table", style: `--bl-columns: ${columns.length - 1}` }, h("div", { class: "bl-tr", role: "row", "data-head": true }, columns.map((one) => h("span", { role: "columnheader" }, nameOf(one)))),
          group.groupBy === undefined ? group.rows.map(line) : spread(group, group.rows).flatMap(([value, some]) => [h("div", { class: "bl-tr", "data-by": true }, h("span", {}, print(group.groupBy.property, value) || w("Other", "其他"), " ", h("span", { class: "bl-n" }, some.filter(live).length))), ...some.map(line)]));
      }
      function sectionOf(group) {
        const id = `${view}:${group.key}`, folded = shut(group);
        let part = sections.get(id);
        if (part === undefined) {
          const fold = h("button", { type: "button", class: "bl-head", onclick: () => { folds().set(part.group.words, !shut(part.group)); paint(); } }, icon(...GLYPH.right), h("span", {}), h("span", { class: "bl-n" }));
          part = h("section", { class: "bl-group" }, h("h2", {}, fold), h("div", {}));
          sections.set(id, part);
        }
        const [head, inner] = part.children, fold = head.firstChild;
        part.group = group;
        part.toggleAttribute("data-focus", group.focus === true); part.toggleAttribute("data-shut", folded);
        fold.dataset.key = id;
        fold.setAttribute("aria-expanded", String(!folded));
        fold.children[1].textContent = group.words; fold.children[2].textContent = String(group.count);
        if (folded) put(inner, []);
        else if (group.type === "table") put(inner, [tableOf(group)]);
        else { part.list ??= h("ul", {}); put(inner, [part.list]); put(part.list, group.rows.map((row) => itemOf(row, group))); }
        return part;
      }
      let ways, nav, counted;
      const headline = h("h1", { class: "bl-headline" }), tools = h("div", { class: "bl-tools" }), crown = h("div", { class: "bl-crown" }), picked = h("div", { class: "bl-picked" });
      const cardsIn = (n) => w(n === 1 ? "1 card" : `${n} cards`, `${n} 条`);
      function drawTop(groups) {
        const all = [...rows.values()], words = Card?.headline?.(all.filter(live).map((row) => row.props)) ?? cardsIn(all.filter(live).length);
        if (headline.textContent !== words) headline.textContent = words;
        const said = JSON.stringify([views().map((one) => own(one.name)), view]);
        if (ways?.said !== said) { ways = h("div", {}, views().length < 2 ? [] : Kit.views({ label: w("Views", "摆法"), views: views().map((one, n) => ({ id: String(n), words: own(one.name) ?? String(n + 1) })), shown: String(view), change: (id) => { if (Number(id) !== view) { turnTo(Number(id)); } } })); ways.said = said; }
        // The way to a group is there while the list is longer than its place.
        nav = groups.length < 2 || look() !== undefined ? undefined : h("nav", { class: "bl-nav", "aria-label": w("Groups", "分组") }, groups.map((one) => h("button", { type: "button", "data-to": `${view}:${one.key}`, onclick: () => goTo(one) }, h("span", {}, one.words), h("span", { class: "bl-n" }, one.count))));
        if (fills && tools.said !== `${Kit.lang} ${finding}`) {
          tools.said = `${Kit.lang} ${finding}`; find.placeholder = w("Search", "搜索"); find.setAttribute("aria-label", w("Search", "搜索"));
          const funnel = key("funnel", w("Filter", "筛选")); funnel.popoverTargetElement = menu; funnel.setAttribute("aria-haspopup", "menu");
          tools.replaceChildren(finding ? key("out", w("Close", "关闭"), closeFind) : key("search", w("Search", "搜索"), openFind, { hint: "/" }), funnel);
        }
        if (fills) { tools.lastChild.disabled = choices().length === 0; tools.lastChild.setAttribute("aria-pressed", String(filtered())); }
        put(crown, [finding ? find : headline, fills && ever && tools].filter(Boolean));
        put(picked, [...only].flatMap(([field, some]) => [...some].map((value) => h("button", { type: "button", title: w("Clear this filter", "清除筛选"), onclick: () => pick(field, value) }, valued(field, value), icon(...GLYPH.out)))));
        put(top, [crown, h("div", { class: "bl-ways" }, views().length > 1 && ways, nav), filtered() && picked].filter(Boolean));
        if (Card?.count !== undefined && tab === undefined) {
          const count = Card.count(all.filter(live).map((row) => row.props)), said = JSON.stringify(count);
          if (counted !== said) { counted = said; void board.count(...count).catch(() => { counted = undefined; }); }
        }
      }
      function where() {
        if (nav === undefined) { frame.removeAttribute("data-led"); return; }
        nav.hidden = !fills || list.scrollHeight <= list.clientHeight + 40;
        frame.toggleAttribute("data-led", !nav.hidden);
        const all = [...list.querySelectorAll(".bl-group")], end = list.scrollTop > 0 && list.scrollTop + list.clientHeight >= list.scrollHeight - 2, one = end ? all.at(-1) : all.filter((each) => each.offsetTop - list.offsetTop <= list.scrollTop + 48).at(-1);
        for (const each of nav.children) { if (each.dataset.to === one?.querySelector(".bl-head").dataset.key) each.setAttribute("aria-current", "true"); else each.removeAttribute("aria-current"); };
      }
      function goTo(group) {
        if (shut(group)) { folds().set(group.words, false); paint(); }
        const to = sections.get(`${view}:${group.key}`);
        if (to !== undefined) list.scrollTo({ top: to.offsetTop - list.offsetTop, behavior: still?.matches ? "auto" : "smooth" });
      }
      function draw() {
        const how = look(), groups = placed(), parts = how === "one" ? [] : groups.map(sectionOf), said = [broken, ...new Set(wrong)].filter((one) => one !== undefined);
        if (groups.length === 0) parts.push(!ever && Card?.empty !== undefined ? Card.empty() : h("p", { class: "bl-nothing" }, query !== "" || filtered() ? w("Nothing found", "没有找到") : w("Nothing here", "这里没有卡片")));
        if (how === undefined) delete frame.dataset.look; else frame.dataset.look = how;
        list.style.gridTemplateColumns = how === "columns" ? groups.map((one) => (shut(one) ? "2.75rem" : "minmax(17rem, 1fr)")).join(" ") : "";
        if (how === "one") put(list, []); else put(list, [...said.map((one) => h("p", { class: "bl-wrong", role: "alert" }, w(`The arrangement has a line that does not read: ${one}`, `摆法里有一条看不懂：${one}`))), ...parts]);
        drawTop(groups); drawFresh(); where(); showCard(groups); drawFoot();
      }
      /** The lines that can still be taken back and that nobody sees in the list: one card at a time, under the card that lies over them, folded or scrolled away. */
      function drawFoot() {
        if (!fills) return;
        const room = list.getBoundingClientRect(), card = over() && open ? pane.getBoundingClientRect() : undefined;
        const seen = (file) => { const made = cells.get(file); if (look() === "one" || made?.isConnected !== true) return false; const to = made.getBoundingClientRect(); return to.top > room.top - 8 && to.bottom < room.bottom + 8 && to.left > room.left - 8 && to.right < room.right + 8 && !(card !== undefined && to.left < card.right && to.right > card.left); };
        put(foot, [...settled].filter((file) => stateOf(file) === "undo" && rows.has(file) && !seen(file)).map((file) => {
          let made = feet.get(file);
          if (made === undefined) { made = elementOf(file, "brief"); feet.set(file, made); }
          made.row = rows.get(file);
          return made;
        }));
      }
      /** Goes to another view. What can still be taken back keeps its time there. */
      function turnTo(to) {
        view = to;
        for (const row of rows.values()) if (live(row)) stand(row);
        open = false; see(opens(), "auto"); paint(undefined, false);
      }
      const spots = () => new Map([...list.querySelectorAll("[data-key]")].map((one) => [one.dataset.key, one.getBoundingClientRect()]));
      /** Every change of the list: what stood before and stands after glides from its old place to its new one. */
      function paint(change, glide = true, held, itself = false) {
        // The card drew itself short before it said so: where all stood is known from the press.
        const was = held !== undefined && Date.now() - (hand.at ?? 0) < 1500 ? hand.was : spots();
        const all = [...was.keys()], next = held !== undefined && was.has(held) && (hand.touch || list.matches(":hover")) && hand.y >= was.get(held).top ? all.slice(all.indexOf(held) + 1) : [];
        change?.();
        draw();
        hold(next, was, held);
        // What moved by itself takes no press until it was seen. Where nothing did, as when only a card's file says more, every press counts.
        if (itself && [...spots()].some(([key, to]) => { const from = was.get(key); return from !== undefined && Math.hypot(to.left - from.left, to.top - from.top) > 0.5; })) moves("moved");
        // What slid under a pointer that rests is not lit and takes no press until the pointer moves; the line just settled can be taken back at once.
        list.classList.toggle("bl-rests", held !== undefined && !hand.touch && Date.now() - (hand.at ?? 0) < 1500 && list.matches(":hover"));
        if (!glide || still?.matches) return;
        const room = list.getBoundingClientRect();
        for (const one of list.querySelectorAll("[data-key]")) {
          const to = one.getBoundingClientRect(), from = was.get(one.dataset.key);
          if (one.animate === undefined || to.bottom < room.top - 200 || to.top > room.bottom + 200) continue;
          if (from === undefined) { one.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: "ease-out" }); continue; }
          const y = Math.max(-room.height, Math.min(room.height, from.top - to.top));
          if (Math.abs(y) > 1) one.animate([{ translate: `0 ${y}px` }, { translate: "0 0" }], { duration: 300, easing: "cubic-bezier(0.2, 0, 0, 1)" });
        }
      }

      /**
       * What follows a card keeps its place on the screen when the card grows short, so a press meant for the next question finds that question: the
       * rows before it come down. At the head of the list there is nothing to come down; what follows comes up, and for a moment no press on it counts.
       */
      function hold(next, was, held) {
        const columns = look() === "columns", roomOf = (each) => (columns ? each?.closest(".bl-group") : list), one = next.map((key) => list.querySelector(`[data-key="${CSS.escape(key)}"]`)).find((each) => each !== null && roomOf(each) === roomOf(cells.get(held)));
        if (one === undefined) return;
        const room = roomOf(one);
        const top = was.get(one.dataset.key).top, off = one.getBoundingClientRect().top - top;
        if (off < -0.5 && room.scrollTop >= -off) room.scrollTop += off;
        if (Math.abs(one.getBoundingClientRect().top - top) > 0.5) moves("moved");
      }

      // ---- What is new while the page is read waits behind a key ----
      let looking;
      function drawFresh() {
        // The key counts what the view will show; a card that no group takes joins without one.
        const takes = new Set(placed([...rows.values(), ...coming.values()]).flatMap((one) => one.rows));
        for (const row of coming.values()) if (!takes.has(row)) { rows.set(row.file, row); coming.delete(row.file); }
        const n = coming.size, was = !fresh.hidden;
        fresh.hidden = n === 0 || (!was && !rests());
        if (n > 0 && fresh.hidden) { clearTimeout(looking); looking = setTimeout(drawFresh, 700); }
        if (!fresh.hidden) put(fresh, [h("button", { type: "button", onclick: showFresh }, icon(...GLYPH.fresh), w(`Show ${n} new`, `显示 ${n} 条新的`))]);
      }

      /**
       * Brings a line whole into sight, in the middle or by the least way; where it is in sight, nothing scrolls. Only the list's own places are scrolled:
       * the browser's own way would push the page around them too, since the card that lies shut stands outside its edge.
       */
      function bringTo(line, middle = false) {
        if (line === null) return;
        const way = (from, to, start, end) => (from >= start - 0.5 && to <= end + 0.5 ? 0 : to - from > end - start ? from - start : middle ? (from + to - start - end) / 2 : from < start ? from - start : to - end);
        const columns = look() === "columns", tall = columns ? line.closest(".bl-group") : list, at = line.getBoundingClientRect(), room = tall.getBoundingClientRect(), wide = list.getBoundingClientRect(), head = columns ? tall.firstElementChild.offsetHeight : 0, behavior = still?.matches ? "auto" : "smooth";
        const top = way(at.top, at.bottom, room.top + head, room.bottom), left = columns ? way(at.left, at.right, wide.left, wide.right) : 0;
        if (top !== 0) tall.scrollBy({ top, behavior });
        if (left !== 0) list.scrollBy({ left, behavior });
      }

      /** Lets in what is new, every group it stands in unfolded and its lines lit for a moment, and goes to the first of it in the view's order. Where that stands in sight already, nothing is scrolled. */
      function showFresh() {
        const some = new Set(coming.values());
        for (const row of some) rows.set(row.file, row);
        coming.clear();
        const groups = placed().filter((one) => one.rows.some((row) => some.has(row))), first = groups[0] && inOrder(groups[0]).find((row) => some.has(row));
        // The key is gone with the press, so nothing new stays behind a heading.
        for (const one of groups) if (shut(one)) folds().set(one.words, false);
        for (const row of some) lit.add(row.file);
        setTimeout(() => { for (const row of some) { lit.delete(row.file); for (const one of list.querySelectorAll(`[data-key="${CSS.escape(row.file)}"]`)) one.removeAttribute("data-new"); } }, LIT_MS);
        // One card at a time: the first new one is the card to show.
        if (first && look() === "one") see(first.file, "press");
        paint();
        if (first) bringTo(list.querySelector(`[data-key="${CSS.escape(first.file)}"]`), true);
      }

      // ---- The card beside the list ----
      function wholeOf(file, row) {
        let made = wholes.get(file);
        if (made === undefined) { made = elementOf(file, "whole"); wholes.set(file, made); }
        made.row = row;
        return made;
      }
      /** Goes to a card. One the person opened is read at once; one that came by itself, once it was looked at for a while and left. */
      function see(file, by) {
        if (cur !== file) { if (itself && cur !== undefined && Date.now() - since > 2000) wholes.get(cur)?.seen?.(); since = Date.now(); itself = by !== "press"; }
        cur = file;
        if (by === "press") { open = true; if (file !== undefined) { wholeOf(file, rows.get(file)); wholes.get(file).seen?.(); } }
      }
      function show(file) {
        if (!fills) { cells.get(file)?.seen?.(); void (tab === undefined ? board.open({ file }) : board.show(tab, { file })).catch(() => {}); return; }
        // In columns the card comes from the side away from the column it was pressed in.
        if (look() === "columns" && !open) { const at = cells.get(file)?.getBoundingClientRect(), room = list.getBoundingClientRect(); if (at !== undefined) { pane.style.transition = "none"; frame.dataset.side = at.left + at.width / 2 > room.left + room.width / 2 ? "start" : "end"; pane.getBoundingClientRect(); pane.style.transition = ""; } }
        see(file, "press"); draw(); if (over()) pane.querySelector("[data-back]")?.focus({ preventScroll: true });
      }
      const opens = () => { if (look() === "columns") return undefined; const all = order(), test = reads(now().open, () => true); return all.find((one) => test(rows.get(one).stood)) ?? all[0]; };
      function showCard(groups) {
        if (!fills) return;
        frame.toggleAttribute("data-open", open);
        // One by one, an empty page takes the card that came or came back: nothing else there leads to it.
        if (look() === "one" && cur === undefined) see(opens(), "auto");
        const row = rows.get(cur), all = order(groups), n = all.indexOf(cur);
        const up = (glyph) => key(glyph, w("Previous", "上一条"), () => step(-1), { hint: "K", disabled: n <= 0 }), down = (glyph) => key(glyph, w("Next", "下一条"), () => step(1), { hint: "J", disabled: n >= all.length - 1 }), where = n !== -1 && h("span", {}, `${n + 1}/${all.length}`);
        const made = row === undefined ? undefined : wholeOf(cur, row), sheet = body.firstChild;
        if (look() === "one") {
          // The line says what the number beside it says.
          far.style.width = `${all.length === 0 ? 100 : Math.round((n + 1) / all.length * 100)}%`;
          put(bar, [up("back"), farther, where, down("right")].filter(Boolean));
        } else {
          pins = pins.filter((one) => rows.has(one));
          const out = (one) => { pins = pins.filter((each) => each !== one); draw(); }, tabs = pins.length > 0 && h("span", { class: "bl-tabs" }, [...new Set([...pins, ...(row === undefined ? [] : [cur])])].map((one) => h("span", { class: "bl-tab", "data-on": one === cur }, h("button", { type: "button", onclick: () => show(one) }, String(at(rows.get(one).props, "title") ?? one)), pins.includes(one) && key("out", w("Close", "关闭"), () => out(one)))));
          const pin = key("pin", pins.includes(cur) ? w("Unpin", "取消固定") : w("Pin", "固定"), () => { if (pins.includes(cur)) out(cur); else { pins.push(cur); draw(); } }); pin.dataset.pin = ""; pin.setAttribute("aria-pressed", String(pins.includes(cur)));
          put(bar, [key("back", w("Back", "返回"), shutCard, { back: true }), up("up"), down("down"), where, tabs, h("span", { class: "bl-gap" }), row !== undefined && pin].filter(Boolean));
        }
        if (made === undefined) { put(body, [h("div", { class: "bl-nothing" }, rows.size === 0 ? "" : query !== "" || filtered() ? w("Nothing found", "没有找到") : look() === "one" ? w("All done", "都看完了") : w("Nothing open", "没有打开的卡片"))]); return; }
        if (sheet?.firstChild !== made) {
          const next = h("div", { class: "bl-sheet" }, made);
          put(body, [next]); body.scrollTop = 0;
          if (look() === "one" && !still?.matches) next.animate?.([{ opacity: 0, translate: "28px 0" }, { opacity: 1, translate: "0 0" }], { duration: 220, easing: "cubic-bezier(0.2, 0, 0, 1)" });
        }
        if (look() === "one") body.firstChild.dataset.pile = String(Math.max(0, Math.min(2, all.length - n - 1)));
      }
      const far = h("i", {}), farther = h("span", { class: "bl-far" }, far);
      /** Shuts the card that lies over the others. */
      function shutCard() { open = false; const from = cur; if (look() === "columns") cur = undefined; draw(); list.querySelector(`[data-file="${CSS.escape(from ?? "")}"] button`)?.focus({ preventScroll: true }); }
      function step(by) {
        const all = order(), n = all.indexOf(cur), to = all[n === -1 ? 0 : Math.max(0, Math.min(all.length - 1, n + by))];
        if (to === undefined || to === cur) return;
        see(to, "press"); draw();
        bringTo(list.querySelector(`[data-key="${CSS.escape(to)}"]`));
      }

      // ---- A card settled, or taken back ----
      this.addEventListener("cx-card-change", (event) => {
        const { file, state, was: from } = event.detail ?? {}, was = settled.has(file);
        if (!rows.has(file) || alone !== undefined || first) return;
        if (state === "undo" || state === "sent" || (state === "over" && was) || (state === "done" && was)) {
          if (!was) {
            // The next one is found before this one leaves the order.
            const all = order(), n = all.indexOf(file), next = all.slice(n + 1)[0] ?? all.slice(0, Math.max(0, n)).at(-1);
            settled.add(file);
            if (cur === file) { see(next, over() ? "auto" : "next"); moves("turned"); }
            pins = pins.filter((one) => one !== file);
            if (over() && cur !== file) open = open && next !== undefined;
            paint(undefined, true, file);
          }
          // Its time is over: with no hand on the list it goes now.
          settle(state === "undo" ? 500 : 0);
        } else if (state === "waits" && was) {
          const row = rows.get(file); settled.delete(file); row.props = row.place = row.stood;
          // Taken back, it is the card beside the list again, so the next key answers the one that is seen.
          if (from === "undo" && fills) { see(file, "back"); moves("turned"); }
          paint(); settle();
        } else if (from === "sent" && !was) {
          // It has left the list already. Marked, it is as any settled card; not taken after all, it asks again in its group.
          const row = rows.get(file);
          if (state === "over") setTimeout(() => drawnOf(file)?.rest?.(), 0);
          else { place(row, propsNow(row)); settle(0); }
        }
      });
      // From the press that takes a card back until it stands beside the list again, a digit is meant for it and answers no other.
      this.addEventListener("cx-card-back", ({ detail }) => { returning++; void detail.done.catch(() => undefined).finally(() => { returning--; }); });
      this.addEventListener("cx-card-open", (event) => { const { file, then } = event.detail ?? {}; if (!rows.has(file)) return; event.preventDefault(); show(file); if (then === "answer") setTimeout(() => body.querySelector("textarea, input")?.focus(), 60); });

      // ---- A press lands on what the person saw ----
      list.addEventListener("pointermove", (event) => { hand.touch = event.pointerType === "touch"; if (event.clientX === hand.x && event.clientY === hand.y) return; hand.x = event.clientX; hand.y = event.clientY; list.classList.remove("bl-rests"); }, { passive: true, capture: true });
      list.addEventListener("pointerdown", (event) => { hand.touch = event.pointerType === "touch"; hand.x = event.clientX; hand.y = event.clientY; hand.last = hand.at = Date.now(); hand.was = spots(); down = true; }, { passive: true, capture: true });
      for (const [place, what] of [[list, "moved"], [pane, "turned"]]) place.addEventListener("click", (event) => { if (event.detail > 0 && event.target.closest("button, label, input") !== null && tooSoon(event, what)) { event.stopPropagation(); event.preventDefault(); } }, true);
      list.addEventListener("pointerleave", () => { hand.left = Date.now(); settle(); });
      list.addEventListener("scroll", () => { where(); if (settled.size > 0) drawFoot(); }, { passive: true, capture: true });

      // ---- The keyboard ----
      if (fills) document.addEventListener("keydown", (event) => {
        if (alone !== undefined || event.defaultPrevented || event.isComposing || event.keyCode === 229 || event.metaKey || event.ctrlKey || event.altKey || event.target.closest?.("input, textarea, select, [contenteditable], [role=menu], [role=dialog]")) return;
        const by = { j: 1, ArrowDown: 1, k: -1, ArrowUp: -1, ...(look() === "one" ? { ArrowRight: 1, ArrowLeft: -1 } : {}) }[event.key];
        if (by !== undefined && !(event.key.startsWith("Arrow") && event.target.closest?.("[role=tablist], [role=radiogroup]"))) { event.preventDefault(); step(by); return; }
        if (event.repeat) return;
        if (event.key === "z") { const last = [...settled].filter((one) => stateOf(one) === "undo").at(-1); if (last !== undefined) { event.preventDefault(); drawnOf(last).undo?.(); } return; }
        if (event.key === "Escape" && open && over()) { event.preventDefault(); shutCard(); return; }
        if (event.key === "Escape" && finding) { event.preventDefault(); closeFind(); return; }
        if (event.key === "/") { event.preventDefault(); openFind(); return; }
        // A card that lies shut behind the others takes no key: nobody sees what it would answer.
        if (over() && !open) return;
        if (cur !== undefined && !settled.has(cur) && !(/^[1-9e]$/.test(event.key) && (tooSoon(event, "turned") || returning > 0)) && wholes.get(cur)?.key?.(event.key) === true) event.preventDefault();
      });

      // ---- Reading the tab ----
      async function load() {
        let anew = false;
        const finished = Card?.finished, early = first && finished !== undefined && known === undefined ? board.read(named(finished.file)).then((text) => { known = JSON.parse(text); }).catch(() => {}) : undefined;
        const listed = await board.list(...(tab === undefined ? [] : [{ tab }])), had = listed.find((one) => one.file === file);
        const arrange = async () => {
          if (base !== undefined && had?.modified === saidAt) return;
          // A file that does not read leaves the arrangement in force, and is said over it: no card is out of sight for a comma.
          const inner = () => JSON.parse(inside);
          broken = undefined;
          if (had === undefined) base = inner();
          else { const text = await board.read(named(file)); try { const next = JSON.parse(text); if (!Array.isArray(next?.views)) throw new Error("views"); base = next; } catch (error) { broken = `${file}: ${error.message}`; base ??= inner(); } }
          anew = !first; saidAt = had?.modified; sections.clear(); view = Math.min(view, Math.max(0, base.views.length - 1));
        };
        const aside = listed.filter((one) => Card?.beside?.includes(one.file) && times[one.file] !== one.modified), files = listed.filter((one) => one.file.endsWith(".md") && !one.file.split("/").some((part) => part.startsWith(".")));
        await Promise.all([arrange(), early, ...aside.map(async (one) => { beside[one.file] = await board.read(named(one.file)); times[one.file] = one.modified; })]);
        for (const [file, row] of [...rows, ...coming]) if (!files.some((one) => one.file === file)) { rows.delete(file); coming.delete(file); settled.delete(file); for (const made of [cells, wholes, feet]) made.delete(file); if (cur === row.file) cur = undefined; }
        const quiet = first || rows.size === 0;
        // A card its list says finished, at the time its file has, is read once the others are drawn; but where its group stands open, with them.
        if (first) {
          for (const { file, modified } of files) if (file !== wanted && !rows.has(file) && known?.[file] === modified) { const row = { file, modified, text: finished.text, later: true }; place(row, propsNow(row)); rows.set(file, row); }
          for (const row of placed().filter((one) => !shut(one)).flatMap((one) => one.later)) rows.delete(row.file);
        }
        const held = (one) => rows.get(one.file) ?? coming.get(one.file), changed = files.filter((one) => held(one)?.modified !== one.modified);
        ever ||= files.length > 0;
        let late;
        const landed = [];
        const readOne = async ({ file, modified }) => {
          let text;
          // One file that does not come is asked for again; the others are drawn meanwhile.
          try { text = await board.read(named(file)); } catch (error) { late = error; return; }
          const had = rows.get(file) ?? coming.get(file), row = { file, modified, text, stood: had?.later === true ? undefined : had?.stood };
          place(row, propsNow(row));
          if (had === undefined && !first) landed.push(row);
          (rows.has(file) || quiet || file === wanted ? rows : coming).set(file, row);
        };
        // `WAVE` are out at once: as one comes the next is asked for.
        const readAll = async (some) => { const left = [...some]; await Promise.all(Array.from({ length: WAVE }, async () => { while (left.length > 0) await readOne(left.shift()); })); };
        await readAll(changed);
        if (aside.length > 0) for (const row of [...rows.values(), ...coming.values()]) place(row, propsNow(row));
        const calls = tab === undefined ? landed.find((row) => Card?.calls?.(row.props)) : undefined;
        if (calls !== undefined) void board.show(calls.file).catch(() => {});
        // The list is drawn once all of it is read; a file that does not come is waited for a while, not for ever.
        if (first && late !== undefined && Date.now() - began < FIRST_MS) throw late;
        await lift();
        if (first) { first = false; measure(); if (fills && cur === undefined) see(opens(), "auto"); }
        // Arranged anew, the list may no longer show the card that stands open.
        if (anew && fills && !order().includes(cur)) see(opens(), "auto");
        if (quiet) { for (const row of rows.values()) stand(row); paint(undefined, false); } else draw();
        // An answer of an earlier page's that still waits stands settled from the start, in the group it is in.
        for (const row of rows.values()) if (["undo", "sent"].includes(stateOf(row.file)) && !settled.has(row.file)) { settled.add(row.file); if (cur === row.file) see(opens(), "auto"); draw(); }
        settle();
        bring();
        const rest = files.filter((one) => held(one)?.later === true);
        if (rest.length > 0) { await readAll(rest); await lift(); draw(); bring(); }
        if (late !== undefined) throw late;
        // Which cards are finished is kept for the next time the page opens: without it, or where it does not read, every file is read first.
        if (finished !== undefined && tab === undefined) {
          const now = Object.fromEntries(files.filter((one) => { const row = rows.get(one.file); return row !== undefined && at({ ...propsOf(row), ...Card.props?.(row, beside) }, "done") === true; }).map((one) => [one.file, one.modified]).sort());
          if (JSON.stringify(now) !== JSON.stringify(Object.fromEntries(Object.entries(known ?? {}).sort()))) { known = now; void board.write(finished.file, `${JSON.stringify(now)}\n`).catch(() => {}); }
        }
      }
      let busy = false, again = false, retry;
      const began = Date.now();
      const read = async () => {
        if (alone !== undefined || board.context?.opened !== undefined) return;
        if (busy) { again = true; return; }
        busy = true;
        do { again = false; await load().catch((error) => { if (error?.message === "box_not_running") return; clearTimeout(retry); retry = setTimeout(() => void read(), first ? 150 : AGAIN_MS); }); } while (again);
        busy = false;
      };
      /** The board asks for a card, maybe before it is read. */
      function bring() {
        if (wanted === undefined) return;
        const row = rows.get(wanted) ?? coming.get(wanted);
        if (row === undefined || row.later === true) return;
        wanted = undefined; coming.delete(row.file); rows.set(row.file, row);
        // A card the board asks for stands in the list, whatever was looked for before.
        if (!matches(row)) { only.clear(); found.clear(); query = find.value = ""; finding = false; }
        const group = placed().find((one) => one.rows.includes(row));
        if (group !== undefined && shut(group)) folds().set(group.words, false);
        if (fills) { see(row.file, "press"); paint(); } else paint();
        bringTo(list.querySelector(`[data-key="${CSS.escape(row.file)}"]`), true);
      }
      function measure() { const was = narrow; narrow = fills && this_.clientWidth > 0 && this_.clientWidth < NARROW; return was !== narrow; }
      const this_ = this;

      if (tab === undefined) {
        // One card on a tab of its own is drawn by its tab's page, which the board hands the file: the list gives way to that card, whole.
        board.on("file", (given) => {
          if (typeof given?.file !== "string") return;
          const row = { file: given.file, modified: given.modified, text: given.text };
          this.dataset.alone = "";
          if (alone?.getAttribute("file") === given.file) { alone.row = row; return; }
          alone = wholeOf(given.file, row);
          put(frame, [h("div", { class: "bl-sheet" }, alone)]);
          alone.seen?.();
        });
        board.on("focus", (one) => { wanted = one; bring(); });
      }
      board.on("files", () => void read());
      board.on("context", () => { if (!first && alone === undefined) void lift().then(draw); });
      if (typeof ResizeObserver !== "undefined") new ResizeObserver(() => { if (!first && alone === undefined && measure()) draw(); }).observe(this);
      divider.addEventListener("pointerdown", (event) => {
        divider.setPointerCapture(event.pointerId); divider.dataset.held = "";
        const move = (one) => this.style.setProperty("--bl-split", `${Math.max(28, Math.min(68, (one.clientX - this.getBoundingClientRect().left) / this.clientWidth * 100)).toFixed(1)}%`);
        divider.addEventListener("pointermove", move);
        divider.addEventListener("pointerup", () => { delete divider.dataset.held; divider.removeEventListener("pointermove", move); }, { once: true });
      });
      // A day that begins while the page is open moves what goes by it, as a card put off until then.
      let date = new Date().toDateString();
      setInterval(() => {
        if (first || alone !== undefined || date === (date = new Date().toDateString())) return;
        for (const row of rows.values()) place(row, propsNow(row));
        settle(0); void lift().then(draw);
      }, 30_000);
      void read();
    }
  });
})();
