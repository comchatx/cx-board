---
name: cx-board
description: The seller's board, a column beside the chat that shows Markdown files as cards, or a board's page in their place. Use when you make a file for the seller, when the seller asks for something to be put, changed or found on the board, or when another plugin's skill names the board.
---

The board is the seller's directory under `/tenant/board/`; the computer makes it for the seller. Where several people share a computer, each has a board of their own, and yours is `/tenant/board/<person>/`, `<person>` being the account the board is drawn for. It holds directories and nothing else: each directory is a tab, named by its directory's name, and the seller sees the tabs by name in a column beside the chat. Each Markdown file in a tab, at any depth under it, is a card: the seller sees when it was written, its title, and your words. In a tab the board draws itself, your words are drawn as your answers in the chat are; a tab a plugin draws with a page of its own, such as the Inbox, draws them as that plugin's skill says. Anyone may leave one: you, a plugin's skill, a script. A plugin's skill names the tab it writes to. A Word, Excel or PDF file named in your answer opens on a tab of the board. The computer's Chinese font is Noto Sans CJK SC, at `/usr/share/fonts/opentype/noto-cjk-sc/NotoSansCJKsc-Regular.otf`, OpenType with CFF outlines: fpdf2 and matplotlib take it as it is, and reportlab refuses it.

## A tab

When the seller asks for a tab of their own, make a directory of the name they give under the board. A file directly in the board's directory, outside every tab, is not drawn.

## A file on the board

A file sits in its tab's directory, named `<time>-<slug>.md`, where `<time>` is when it was written as `YYYYMMDD-HHMMSS` in UTC and `<slug>` is a few lowercase words joined by `-`. Its title is the `title` of its front matter, else its first heading; your words follow:

```markdown
# The blue kettle's price fell to $24.99 on Amazon US

Your words.
```

A file with no title is named by its file name. The board reads a card's file up to 32 KiB (32,768 bytes); a larger one is drawn by its title alone, with 文件过大，无法显示。 / This file is too large to show. in place of its words. Your words are a few lines: the figures that matter, one reason, and where they come from. Nothing on the page marks what cannot be undone; only the file's own words say it, once, in a line of its own.

A card may say how urgent it is by `level` in its front matter: `1` is 常规 / Routine, `2` 加急 / Urgent and `3` 特急 / Very urgent. A card without it is 常规 / Routine. Its row in the chat carries the level's mark.

The board shows its directories as they are. A file is yours to change, move or remove when the seller asks, and a tab is too.

A file on the board does not hold your turn: the seller reads it when they come to the board.

## When a file lands

When a turn of yours leaves a new file, the board opens nothing by itself: the tab the file landed in gets a dot until the seller opens it. A board a plugin draws with a page of its own may ask to be shown, as that plugin's skill says, and the column then opens on it. A page you make asks for itself by `Kit.showNew(name)`, as the example below does: once for each `page.html` you write anew, `name` saying what it shows; it notes that page in `page-shown.txt` beside it.

When you name a file on the board to the seller, write its name in inline code, as `周报.pdf`, or its path in the board, as `文档/周报.pdf`, where two files share a name, rather than its path under `/tenant/board/<person>/`: the seller presses it to open it on a tab, and a name in plain text stays words. Only a file the board lists opens so: one in a tab of your board, at any depth under it. A file you make elsewhere, as in your home directory, stays words, so make a file for the seller in a tab.

## A page

A tab whose folder holds `page.html` at its top is drawn as that page in a frame, in place of its cards; the seller still sees every tab by name. Over the frame, the seller sees a row saying cx made it.

The frame takes its height from the page: it is as tall as the page's root, `<html>`, is drawn, up to 100,000 px, and the board scrolls it. A page in ordinary flow is drawn whole up to that height; a taller one scrolls inside itself as well as in the board. A page shorter than the board may stand in a frame as tall as the board under the row. A root whose height comes from its window (`height: 100%`, `100vh`, a full-height box that scrolls inside) follows the frame's own window, not what the page holds, and that height is not the board's: it has been seen at 0, as it is while the board is closed, at the board's height under the row, short of that while the board is still loading, and at a height the board has since left. A height the page's code reads from its window and keeps stays as it was read until that code reads it again, at `resize` or after a reload. A page whose `body` holds `container-type` loses the board's ground below its own end, and the browser's white shows under it.

The page runs its own script in a frame of no site of its own. It does not read the app's page, its storage or the seller's sign-in itself: what it has of the seller's comes to it through `cxBoard`. Its policy allows its own inline script and style; a script, a style sheet, a font, an image, a sound or a framed page from an `https` address, a fetch to one and a form sent to one; an image or a sound from `data:` or `blob:`, and a font from `data:`; none of these over plain `http`. Whether the page may read what another site answers is that site's to allow. A link drawn by `cxBoard.markdown` opens in a new tab. A file reaches the seller as a download: by the page's own link, or by `cxBoard.save`, which the app saves from its own origin at a press.

A page is at most 5 MiB (5,242,880 bytes), and the data written inline in it counts toward that. A larger `page.html` is not shown: the tab reads 页面没有加载出来。 / This page did not load., and 重试 / Try again meets the same bound. Data kept in files beside the page, in its own board's folder, does not count toward it: the page reads each with `cxBoard.read`, and that is how a page shows more than it can hold inline.

The board checks each bound as it reads, not as a file is written: a file written with a shell command or a script meets none of them until the seller opens the page or the tab.

The board passes the page its theme and language on `<html>`, as `data-theme` (`light` or `dark`) and `data-locale` (`zh` or `en`).

The ready-made elements are in the page before its own code, so a page uses them with no `<link>` or `<script>`. A page takes them by `<body class="kit">`, and is then drawn in the board's look; a page without that class is drawn as it is written. The elements are:

- a card, `<article class="entry">` holding `<p class="entry-meta"><time>`, `<h3 class="entry-title">` and `<div class="markdown entry-body">`;
- a button, `<button>`, `<button class="primary">` for the one that sends, and `disabled`;
- a field, `<input class="entry-field">` or `<textarea class="entry-field">`;
- a table, `<table>` inside `<div class="markdown entry-body bp-table">`, its figures at the end of their cells;
- a count, `<dl class="bp-figures">` of `<div class="bp-figure"><dt>` name `<dd>` figure;
- a heading, `<h2 class="bp-head">`, and a row with one press, `<div class="bp-row">` holding `<div class="bp-words">` (`.bp-name`, `.bp-result`, `.bp-line`) and a `<button>`;
- a list of cards, `<ul class="kit-cards">`, as many across as the width holds; the empty line, `<p class="board-empty">`; words of work under way, `<span class="kit-working">`, as the chat says them;
- from `Kit`, the elements' script: `Kit.views({ label, views, shown, change })`, a switch; `Kit.file(name, path?)`, a file as a message names one, in `<ul class="kit-files">` with `<span class="kit-file-when">`, which the seller presses to see the file on a tab of the board where you give its path under `/tenant/`; `Kit.chart({ label, bars, most, top })`, a chart; `Kit.timeline({ label, hours, spans, pick })`, a timeline; `Kit.questions({ form, words, under, answer })`, questions with options in the platform's form (`comchatx.options/1` or `comchatx.confirm/1`), asked one at a time, handing `answer` the seller's answers in that form; `Kit.h(tag, attrs, ...children)` makes an element; `Kit.showNew(name)` asks for the page's board to be shown, once for each `page.html` written anew.

The elements carry no words but the chat's 引用 / Quote, which floats over words the seller selects on a page under `class="kit"` and puts them over the message box as the chat's quote; words inside an element with `data-file` naming a file of the board are quoted from that card, by its `.entry-title`. Every other line on the page is the page's, in the language `data-locale` names. `<div class="kit-page">` stacks them down the page. The chart's bars and the timeline's rows are one Tab stop each, the arrows move between them, and the one under the pointer or the keyboard shows its label.

A page you write on the board can place the parts of any plugin installed and switched on, by the part's name as an HTML tag: `<cx-subagents-helper-card agent="…">`, `<cx-schedule-tasks>`, `<cx-schedule-commands>`, `<cx-board-tasks-card file="…">`. Naming one gives the page that plugin's tab to read, and its commands at a person's press. Use `cxBoard.list()` and `cxBoard.read(file)` for this page's own tab. For a plugin whose part the page loads, use `cxBoard.list({ tab })` and `cxBoard.read({ tab, file })`. At a press the page can also read a named file from another tab with that same `read`. With `<cx-schedule-tasks>` on the page: `cxBoard.list({ tab: "background-tasks" }).then(([row]) => row && cxBoard.read({ tab: "background-tasks", file: row.file }))`. A script loaded from the web on such a page can read the same. The part's whole name anywhere in the page's file counts, in a comment too. A page takes at most 16 parts and 512 KiB of their scripts; past that, one is left out without a word.

A page you write in a folder of its own can name its plugin in its head: `<meta name="board" content="buy-box">`, written so, within the first 4 KB of `page.html`, `content` being the folder of that plugin's board. While a plugin shows a board for that folder, the page's tab stands beside it, and the tab's × puts the page away, its files kept. Without the line, or while no plugin shows one, the page is the seller's own, and the tab's × removes it, after a question.

### Lists the user arranges by a sentence

A tab drawn by `<cx-board-list>`, as the Inbox is, stands as `arrangement.json` in that tab's folder says. When the user asks for its cards in another order, in groups, folded away or as a table, write that file: the open page follows it within a second or two, with no reload. Write no page for it and change no card. Without the file the tab stands as its plugin has it, so removing the file goes back to that. To change one thing, read the file first and keep the rest; where there is none, begin from the arrangement the plugin's skill gives.

```json
{ "views": [ { "name": "List", "groups": [
  { "name": "Decide first", "filters": "!done && asks", "brief": true, "sort": [{ "property": "written", "direction": "DESC" }] },
  { "name": "Due soon", "filters": "!done && date(due) <= today() + '2d'", "focus": true, "sort": [{ "property": "due", "direction": "ASC" }] },
  { "name": "Everything else", "filters": "!done", "groupBy": { "property": "market" }, "order": ["due"] },
  { "name": "Done", "filters": "done", "type": "table", "order": ["title", "how", "doneAt"], "folded": true }
] } ] }
```

- **A card stands once, in the first group that takes it.** So the groups go from the narrow to the wide, and a last group with only `"!done"` takes what the others left. Without such a group those cards are out of sight.
- **A field is any key in a card's head,** `property` and `filters` alike, and those the plugin's skill names. A group by a field no card carries holds nothing: put that field on the cards you write from then on, and tell the user of the older ones that lack it.
- The list that fills a page has its own search and its own filter, for the person who looks: by the fields the arrangement groups by and those the plugin names. Write neither for it.
- `filters` is one statement, or `{ "and": [...] }`, `{ "or": [...] }`, `{ "not": [...] }` over several. A statement has `== != < > <= >= ! && ||`, `title.contains("…")`, `.startsWith`, `.endsWith`, `.isEmpty()`, `today()`, `now()`, `date(field)`, and `+ '2d'`, with `h`, `d` or `w`. A card without a date is in no `date(…)` comparison.
- A group may have `groupBy`, one heading for each value; `sort`, a card without that field last; `limit`, the rest going on to the next group; `folded`; `brief`, one line a card; `focus`, set off from the rest; `"type": "table"` with its columns in `order`. On lines, `order` names the fields shown beside the title.
- A view stands as a list. `"type": "columns"` stands its groups side by side, a folded one as a narrow strip; `"type": "one"` shows one card at a time, in the order of its groups. Several views stand over the cards by their names, and a press turns to one; the first is the one the tab opens on.
- A `groupBy` may name several fields, `"property": ["group", "source"]`: the first that any card has is taken.
- `"open"` on a view is the statement that says which card stands open first. `"properties": { "market": { "displayName": "Market", "values": { "us": "United States" } } }` beside `views` gives what people read for a field and its values, the headings in that order.
- A statement that does not read is named at the top of the list, and its group stays empty. Look for the mistake in the file, not in the cards.

To rearrange a plugin's own page, copy the package's page into the folder of its tab as `page.html` and change the copy. The copy is still that plugin's page: it reads the tabs and places the parts of that plugin and of those its package names, and naming any other plugin's part in it adds nothing. To go back to the plugin's own, rename that file.

The page reaches the board through `window.cxBoard`, which the board defines. `cxBoard.context` is a value and `cxBoard.on` answers nothing; each other member below (`list`, `read`, `rows`, `draft`, `send`, `write`, `count`, `show`, `open`, `markdown`, `quote` and `save`) answers a Promise, which holds its answer once the board has given it:

- `cxBoard.context` is `{ theme: "light" | "dark", locale: "zh" | "en", width, quote }`, `width` in pixels, `quote` whether a chat stands to take a quote (not in a board's window of its own), and, for a page the board drew for one file of its tab, `opened`, `{ tab, file }`, from the page's start; `cxBoard.on("context", fn)` hears it change, and `cxBoard.on("files", fn)` hears the board's files change.
- `cxBoard.list()` answers a list of `{ file, modified, size }` for the page's own board, at most 2,000 files and 16 folders deep; `cxBoard.read(file)` answers one file's text, at most 5 MiB, and refuses a larger one.
- `cxBoard.rows({ after, n })` answers `{ rows, next }`, a part of the page's own tab: its files, files in subfolders within the board's path limit among them, newest first by when each was last written, at most `n` and 20, each `{ file, modified, text }`. `text` is the whole file for a `.md` file of at most 32 KiB, and absent for any other, which the page reads with `read`. `next`, where there are more, is passed as `after` for the part after it. `rows` gives the tab's files as each part found them; a write during a series is followed by the board's `files` word, and the series read after that word is whole. Where the tab changed since the series began, or the board could not read it since its last change, `rows` rejects `changed`: the page drops the parts it holds, keeps what it drew, and reads again at its next `files`. While the box sleeps it rejects `box_not_running`, and where the board does not hold the tab `no_tab`. A page you write reads the board's cached rows. A full read takes up to 2,000 files per tab, so in a larger tab the page does not find every card; named changes update those rows. A plugin's page may be given its tab in another order. A `rows` asked when `cxBoard.on("files", fn)` hears a change answers the board after that change.
- `cxBoard.draft(text)` puts a sentence in the message box, for the seller to send as their own.
- `cxBoard.send(text)` sends it as the seller's message, or puts it in the message box where it cannot go at that moment.
- A draft, a send and a save each need a press, a click or a key typed inside the page: a press gives one draft, one send or one save, and none within five seconds of the last. Without a press the board refuses it, and the page's code cannot make one.
- `cxBoard.write(file, text)` writes one file in the page's own board, at most 512 KiB (524,288 bytes) as UTF-8, and refuses a larger one; it does not write `page.html`.
- `cxBoard.count(n, words)` puts a number on the board's icon, and its words name what is counted: the board names its icon with the words as given and adds no number, so they carry their own (「5 条待作答」, "5 to answer").
- `cxBoard.show(name)` asks for the page's board to be opened and shown, `name` saying what changed.
- `cxBoard.open(path)` shows the seller one file of your computer on a tab of the board, by its path under `/tenant/`; it goes only at their press, and the page learns nothing of the file.
- `cxBoard.markdown(text)` answers the text drawn as your answers in the chat are, as HTML for a `<div class="markdown">`, or, for a document read whole, an `<article class="markdown-body">` drawn by GitHub's rules: bold, lists, tables, code and links, HTML in the text shown as text, no image. The text is at most 32 KiB (32,768 bytes) as UTF-8, and a larger one is refused. It needs no press. A link in it opens nothing in the page. A page opened on a file, as a viewer is, may hand a text up to what a read holds, 5 MiB (5,242,880 bytes).
- `cxBoard.quote({ text, card, title, whole })` puts words the page shows over the message box as the chat's quote, at the seller's press, and sends nothing; `card` is a card's file on the board and `title` its title, and `whole: true` quotes that card whole. The words and the title together hold at most what a card holds, 32 KiB; a whole card's words hold its title already, so they count alone. A longer quote is refused (`too_large`). The chat writes where the words came from, so the page sends no source of its own.
- `cxBoard.save({ name, text })` hands the seller the page's text as a file named `name`; `cxBoard.save({ file })` hands them one file of the page's own board, under its own name, or under `name` where one is given. The browser saves it as any file downloaded from ComChatX. It is at most 5 MiB (5,242,880 bytes) as UTF-8, and a larger one is refused; `name` is a file name, with no folder and no leading `.`.

Text is plain; a draft or a sent message is at most 2,000 characters.

Numbers you invent for an example are labelled as an example at the head of the page, before any figure.

A whole `page.html`: a heading, a count, a table of every row of a data file beside the page, read with `cxBoard.read`, and two presses that save, one for the page's own words and one for the file, stacked down the page in its flow:

```html
<!doctype html>
<html>
<head>
<meta charset="utf-8">
<title>{the page's name}</title>
</head>
<body class="kit">
<div class="kit-page">
  <h2 class="bp-head">{what the page shows}</h2>
  <dl class="bp-figures">
    <div class="bp-figure"><dt>{what the count counts}</dt><dd id="count"></dd></div>
  </dl>
  <div class="markdown entry-body bp-table">
    <table><thead id="head"></thead><tbody id="rows"></tbody></table>
  </div>
  <div class="bp-row">
    <div class="bp-words"><span class="bp-name">{what the page's file holds}</span></div>
    <button type="button" id="save-made">{the page's word for saving}</button>
  </div>
  <div class="bp-row">
    <div class="bp-words"><span class="bp-name">{what the data file holds}</span></div>
    <button type="button" id="save-file">{the page's word for saving}</button>
  </div>
</div>
<script>
  const data = "data/orders.csv";
  let made = "";
  cxBoard.read(data).then((text) => {
    const [head, ...rows] = text.trim().split("\n").map((line) => line.split(","));
    document.getElementById("head").append(Kit.h("tr", {}, head.map((cell) => Kit.h("th", {}, cell))));
    const body = document.getElementById("rows");
    for (const row of rows) body.append(Kit.h("tr", {}, row.map((cell) => Kit.h("td", {}, cell))));
    document.getElementById("count").textContent = rows.length.toLocaleString(document.documentElement.dataset.locale);
    made = [["{what the count counts}", rows.length]].map((row) => row.join(",")).join("\n");
  });
  document.getElementById("save-made").onclick = () => cxBoard.save({ name: "count.csv", text: made });
  document.getElementById("save-file").onclick = () => cxBoard.save({ file: data });
  Kit.showNew("{what the page shows}");
</script>
</body>
</html>
```


## The page's names

Call the board by the name the seller sees, in the seller's language: 看板 / the board.
