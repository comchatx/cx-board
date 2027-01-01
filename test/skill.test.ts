import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const skill = readFileSync(join(ROOT, "skills", "cx-board", "SKILL.md"), "utf8");

it("is used on the three occasions alone: cx makes a file for the seller, the seller asks for something on the board, or another plugin's skill names it", () => {
  expect(skill).toContain("\ndescription: The seller's board, a column beside the chat that shows Markdown files as cards, or a board's page in their place. Use when you make a file for the seller, when the seller asks for something to be put, changed or found on the board, or when another plugin's skill names the board.\n");
  for (const unasked of ["something to read later", "Say in your reply", "Put a file", "When you leave"]) expect(skill, unasked).not.toContain(unasked);
});

it("tells cx of the base alone: where the board is, that a file with a title is a card, and that a new file opens nothing by itself, with none of the module's places, marks, kinds or answers", () => {
  for (const said of ["/tenant/board/", "`title` of its front matter, else its first heading", "the board opens nothing by itself: the tab the file landed in gets a dot until the seller opens it", "A board a plugin draws with a page of its own may ask to be shown", "at any depth under it", "看板 / the board", "each directory is a tab", "make a directory of the name they give"]) expect(skill, said).toContain(said);
  for (const gone of ["todo/", "done/", "已读", "Mark as read", "kind:", "proposal", "choice", "交给 cx", "忽略", "deleted"]) expect(skill, gone).not.toContain(gone);
});

it("tells cx how a page is written: page.html at the board's top, drawn in a frame under a row saying cx made it, what its policy lets it load, built from the elements, and reaching the board through cxBoard", () => {
  for (const said of [
    "`page.html` at its top is drawn as that page in a frame",
    "a row saying cx made it",
    "It does not read the app's page, its storage or the seller's sign-in itself: what it has of the seller's comes to it through `cxBoard`.",
    "a script, a style sheet, a font, an image, a sound or a framed page from an `https` address, a fetch to one and a form sent to one", "none of these over plain `http`",
    "Whether the page may read what another site answers is that site's to allow.", "A link drawn by `cxBoard.markdown` opens in a new tab.", "Its policy allows its own inline script and style;",
    "A file reaches the seller as a download: by the page's own link, or by `cxBoard.save`, which the app saves from its own origin at a press.",
    "A page is at most 5 MiB (5,242,880 bytes), and the data written inline in it counts toward that. A larger `page.html` is not shown: the tab reads 页面没有加载出来。 / This page did not load.",
    "the page reads each with `cxBoard.read`, and that is how a page shows more than it can hold inline",
    "a file written with a shell command or a script meets none of them until the seller opens the page or the tab",
    "no `<link>` or `<script>`",
    "A page takes them by `<body class=\"kit\">`", "a page without that class is drawn as it is written",
    "`<article class=\"entry\">`", "`<button class=\"primary\">`", "`<input class=\"entry-field\">`", "`<dl class=\"bp-figures\">`", "`<ul class=\"kit-files\">`", "`<p class=\"board-empty\">`", "`Kit.views(", "`Kit.chart(", "`Kit.timeline(",
    "The elements carry no words",
    "A page you write on the board can place the parts of any plugin installed and switched on, by the part's name as an HTML tag: `<cx-subagents-helper-card agent=\"…\">`, `<cx-schedule-tasks>`, `<cx-schedule-commands>`, `<cx-board-tasks-card file=\"…\">`. Naming one gives the page that plugin's tab to read, and its commands at a person's press. Use `cxBoard.list()` and `cxBoard.read(file)` for this page's own tab. For a plugin whose part the page loads, use `cxBoard.list({ tab })` and `cxBoard.read({ tab, file })`. At a press the page can also read a named file from another tab with that same `read`. With `<cx-schedule-tasks>` on the page: `cxBoard.list({ tab: \"background-tasks\" }).then(([row]) => row && cxBoard.read({ tab: \"background-tasks\", file: row.file }))`. A script loaded from the web on such a page can read the same. The part's whole name anywhere in the page's file counts, in a comment too. A page takes at most 16 parts and 512 KiB of their scripts; past that, one is left out without a word.",
    "To rearrange a plugin's own page, copy the package's page into the folder of its tab as `page.html` and change the copy. The copy is still that plugin's page: it reads the tabs and places the parts of that plugin and of those its package names, and naming any other plugin's part in it adds nothing. To go back to the plugin's own, rename that file.",
    "`window.cxBoard`, which the board defines",
    "The board passes the page its theme and language on `<html>`, as `data-theme` (`light` or `dark`) and `data-locale` (`zh` or `en`).",
    "`cxBoard.context` is `{ theme: \"light\" | \"dark\", locale: \"zh\" | \"en\", width, quote }`",
    "for a page the board drew for one file of its tab, `opened`, `{ tab, file }`, from the page's start",
    "`cxBoard.rows({ after, n })` answers `{ rows, next }`, a part of the page's own tab: its files, files in subfolders within the board's path limit among them, newest first by when each was last written, at most `n` and 20, each `{ file, modified, text }`. `text` is the whole file for a `.md` file of at most 32 KiB, and absent for any other, which the page reads with `read`. `next`, where there are more, is passed as `after` for the part after it. `rows` gives the tab's files as each part found them; a write during a series is followed by the board's `files` word, and the series read after that word is whole. Where the tab changed since the series began, or the board could not read it since its last change, `rows` rejects `changed`: the page drops the parts it holds, keeps what it drew, and reads again at its next `files`. While the box sleeps it rejects `box_not_running`, and where the board does not hold the tab `no_tab`. A page you write reads the board's cached rows. A full read takes up to 2,000 files per tab, so in a larger tab the page does not find every card; named changes update those rows. A plugin's page may be given its tab in another order. A `rows` asked when `cxBoard.on(\"files\", fn)` hears a change answers the board after that change.",
    "`cxBoard.quote({ text, card, title, whole })` puts words the page shows over the message box as the chat's quote, at the seller's press, and sends nothing",
    "The elements carry no words but the chat's 引用 / Quote",
    "`cxBoard.on(\"context\", fn)`", "`cxBoard.on(\"files\", fn)`",
    "`cxBoard.list()` answers a list of `{ file, modified, size }` for the page's own board",
    "at most 2,000 files and 16 folders deep", "`cxBoard.read(file)` answers one file's text, at most 5 MiB, and refuses a larger one",
    "`cxBoard.draft(text)` puts a sentence in the message box",
    "`cxBoard.send(text)` sends it as the seller's message, or puts it in the message box where it cannot go at that moment",
    "A draft, a send and a save each need a press, a click or a key typed inside the page: a press gives one draft, one send or one save, and none within five seconds of the last. Without a press the board refuses it",
    "`cxBoard.markdown(text)` answers the text drawn as your answers in the chat are, as HTML for a `<div class=\"markdown\">`", "The text is at most 32 KiB (32,768 bytes) as UTF-8, and a larger one is refused. It needs no press. A link in it opens nothing in the page.",
    "`cxBoard.save({ name, text })` hands the seller the page's text as a file named `name`; `cxBoard.save({ file })` hands them one file of the page's own board", "It is at most 5 MiB (5,242,880 bytes) as UTF-8, and a larger one is refused; `name` is a file name, with no folder and no leading `.`.",
    "`cxBoard.write(file, text)` writes one file in the page's own board, at most 512 KiB (524,288 bytes) as UTF-8, and refuses a larger one; it does not write `page.html`",
    "`cxBoard.count(n, words)` puts a number on the board's icon, and its words name what is counted: the board names its icon with the words as given and adds no number, so they carry their own",
    "`cxBoard.show(name)` asks for the page's board to be opened and shown",
    "Text is plain; a draft or a sent message is at most 2,000 characters.",
  ]) expect(skill, said).toContain(said);
});

it("says how a page names the plugin it belongs to, and what the board does with one that does and one that does not", () => {
  expect(skill.split("\n")).toContain("A page you write in a folder of its own can name its plugin in its head: `<meta name=\"board\" content=\"buy-box\">`, written so, within the first 4 KB of `page.html`, `content` being the folder of that plugin's board. While a plugin shows a board for that folder, the page's tab stands beside it, and the tab's × puts the page away, its files kept. Without the line, or while no plugin shows one, the page is the seller's own, and the tab's × removes it, after a question.");
});

it("tells cx, one sentence each, that a board file does not hold its turn, and which board is its own on a shared computer", () => {
  expect(skill).toContain("A file on the board does not hold your turn: the seller reads it when they come to the board.");
  expect(skill).toContain("When you name a file on the board to the seller, write its name in inline code, as `周报.pdf`, or its path in the board, as `文档/周报.pdf`, where two files share a name, rather than its path under `/tenant/board/<person>/`: the seller presses it to open it on a tab, and a name in plain text stays words.");
  expect(skill).toContain("Only a file the board lists opens so: one in a tab of your board, at any depth under it. A file you make elsewhere, as in your home directory, stays words, so make a file for the seller in a tab.");
  expect(skill).toContain("The computer's Chinese font is Noto Sans CJK SC, at `/usr/share/fonts/opentype/noto-cjk-sc/NotoSansCJKsc-Regular.otf`, OpenType with CFF outlines: fpdf2 and matplotlib take it as it is, and reportlab refuses it.");
  expect(skill).not.toContain("question box");
  expect(skill).toContain("Where several people share a computer, each has a board of their own, and yours is `/tenant/board/<person>/`, `<person>` being the account the board is drawn for.");
  for (const rule of ["must not", "never ", "do not", "don't"]) expect(skill.toLowerCase(), rule).not.toContain(rule);
});

it("tells cx which tabs draw a card's words as the chat does, and how to open a large Markdown file", () => {
  expect(skill).toContain("In a tab the board draws itself, your words are drawn as your answers in the chat are; a tab a plugin draws with a page of its own, such as the Inbox, draws them as that plugin's skill says.");
  expect(skill).toContain("In a tab the board draws itself, a `.md` file over 32 KiB (32,768 bytes) appears as a file row; the seller can open it by pressing its name.");
});

it("says how a page gets its height: the frame takes the root's drawn height up to its cap, the board's height may stand under a short page, a root sized to its window reads that window, and a kept height stays until it is read again", () => {
  for (const said of [
    "The frame takes its height from the page: it is as tall as the page's root, `<html>`, is drawn, up to 100,000 px, and the board scrolls it.",
    "A page in ordinary flow is drawn whole up to that height; a taller one scrolls inside itself as well as in the board.",
    "A page shorter than the board may stand in a frame as tall as the board under the row.",
    "A root whose height comes from its window (`height: 100%`, `100vh`, a full-height box that scrolls inside) follows the frame's own window, not what the page holds, and that height is not the board's: it has been seen at 0, as it is while the board is closed, at the board's height under the row, short of that while the board is still loading, and at a height the board has since left.",
    "A height the page's code reads from its window and keeps stays as it was read until that code reads it again, at `resize` or after a reload.",
  ]) expect(skill, said).toContain(said);
  expect(skill).not.toContain("at any length");
});

/** The whole page of the skill's example, drawn in happy-dom with the kit's own script, `cxBoard.read` answering `csv`. */
async function drawExample(csv: string) {
  const { Window } = await import("happy-dom");
  const example = /A whole `page.html`[^\n]*\n\n```html\n([\s\S]*?)\n```/.exec(skill)?.[1];
  expect(example).toBeDefined();
  const window = new Window({ settings: { enableJavaScriptEvaluation: true } });
  const read: string[] = [], saved: unknown[] = [], errors: unknown[] = [];
  let ready!: () => void;
  const drawn = new Promise<void>((done) => { ready = done; });
  Object.assign(window, { cxBoard: { read: (file: string) => { read.push(file); return Promise.resolve(csv).finally(() => setTimeout(ready)); }, save: (given: unknown) => { saved.push(given); return Promise.resolve("saved"); } } });
  window.addEventListener("unhandledrejection", (event) => errors.push((event as unknown as { reason: unknown }).reason));
  // The most nodes any one append is handed: a row each, never every row as arguments of one call.
  let most = 0;
  const append = window.Element.prototype.append;
  window.Element.prototype.append = function (this: unknown, ...nodes: unknown[]) { most = Math.max(most, nodes.length); return append.apply(this, nodes as never); };
  window.eval(readFileSync(join(ROOT, "kit", "kit.js"), "utf8"));
  window.document.documentElement.dataset["locale"] = "en";
  window.document.body.className = "kit";
  window.document.body.innerHTML = /<body class="kit">([\s\S]*?)<script>/.exec(example!)![1]!;
  window.eval(/<script>([\s\S]*)<\/script>/.exec(example!)![1]!);
  await drawn;
  return { example: example!, window, document: window.document, read, saved, errors, most };
}

it("gives one whole page to start from, in the kit's elements and its flow: every row of a file beside it read with cxBoard.read, a count, and a press that saves the page's words and one that saves the file, each row appended on its own", async () => {
  const csv = ["SKU,Units", ...Array.from({ length: 3000 }, (_, n) => `B0${n},${n * 3}`)].join("\n");
  const { example, window, document, read, saved, errors, most } = await drawExample(csv);
  expect([errors, most]).toEqual([[], 1]);
  expect(example).toMatch(/^<!doctype html>\n<html>[\s\S]*<\/html>$/);
  expect(example).not.toMatch(/100vh|height:\s*100%|innerHeight|<link|<script src/);
  expect(read).toEqual(["data/orders.csv"]);
  expect(document.querySelectorAll(".kit-page > .bp-head, .kit-page > .bp-figures, .kit-page > .bp-table, .kit-page > .bp-row").length).toBe(5);
  expect([...document.querySelectorAll(".bp-row")].map((row) => [row.querySelector(".bp-words .bp-name") !== null, row.querySelector("button")?.getAttribute("type")])).toEqual([[true, "button"], [true, "button"]]);
  const rows = document.querySelectorAll(".bp-table tbody tr");
  expect(rows.length).toBe(3000);
  expect([0, 1500, 2999].map((at) => [...rows[at]!.querySelectorAll("td")].map((cell) => cell.textContent))).toEqual([["B00", "0"], ["B01500", "4500"], ["B02999", "8997"]]);
  expect([...document.querySelectorAll(".bp-table thead th")].map((cell) => cell.textContent)).toEqual(["SKU", "Units"]);
  expect(document.getElementById("count")?.textContent).toBe("3,000");
  for (const button of document.querySelectorAll(".bp-row button")) (button as unknown as { click: () => void }).click();
  expect(saved).toEqual([{ name: "count.csv", text: "{what the count counts},3000" }, { file: "data/orders.csv" }]);
  await window.happyDOM.close();
});

it("states a card's urgency as one fact of its front matter, three levels, and none that makes a thing urgent", () => {
  expect(skill).toContain("A card may say how urgent it is by `level` in its front matter: `1` is 常规 / Routine, `2` 加急 / Urgent and `3` 特急 / Very urgent. A card without it is 常规 / Routine.");
  expect(skill).toContain("`Kit.questions({ form, words, under, answer })`, questions with options in the platform's form (`comchatx.options/1` or `comchatx.confirm/1`)");
  for (const rule of ["when something is urgent", "use level", "should be urgent"]) expect(skill, rule).not.toContain(rule);
});

it("tells cx that a page it makes asks for itself once by Kit.showNew, as the example's last line does, and that invented numbers are said to be an example at the page's head", () => {
  expect(skill).toContain("A page you make asks for itself by `Kit.showNew(name)`, as the example below does: once for each `page.html` you write anew");
  expect(skill).toContain('cxBoard.save({ file: data });\n  Kit.showNew("{what the page shows}");\n</script>');
  expect(skill).toContain("Numbers you invent for an example are labelled as an example at the head of the page, before any figure.");
});

it("says how a file is named to the seller under When a file lands, on a line of its own, and not in the opening paragraph", () => {
  const [opening] = skill.split("\n## ")[0]!.split("\n").filter((line) => line.startsWith("The board is the seller's directory"));
  const landing = skill.slice(skill.indexOf("## When a file lands"), skill.indexOf("## A page"));
  expect(opening).not.toContain("inline code");
  expect(landing.split("\n")).toContain("When you name a file on the board to the seller, write its name in inline code, as `周报.pdf`, or its path in the board, as `文档/周报.pdf`, where two files share a name, rather than its path under `/tenant/board/<person>/`: the seller presses it to open it on a tab, and a name in plain text stays words. Only a file the board lists opens so: one in a tab of your board, at any depth under it. A file you make elsewhere, as in your home directory, stays words, so make a file for the seller in a tab.");
});

it("calls the folder a page stands in a tab, and says every tab still shows", () => {
  expect(skill).toContain("A tab whose folder holds `page.html` at its top is drawn as that page in a frame, in place of its cards; the seller still sees every tab by name.");
  expect(skill).not.toContain("A board whose folder holds `page.html`");
});

it("says which of cxBoard's members answer a Promise, as the board defines them, and that a body holding container-type loses the board's ground below it", () => {
  expect(skill).toContain("`cxBoard.context` is a value and `cxBoard.on` answers nothing; each other member below (`list`, `read`, `rows`, `draft`, `send`, `write`, `count`, `show`, `open`, `markdown`, `quote` and `save`) answers a Promise, which holds its answer once the board has given it:");
  expect(skill).toContain("A page whose `body` holds `container-type` loses the board's ground below its own end, and the browser's white shows under it.");
});
