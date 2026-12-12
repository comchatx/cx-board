# Developing cx-board

## Install

```bash
pi install npm:@comchatx/cx-board
```

## The kit's switch and file mark

`Kit.views` draws the product's choice (`src/web/forms.ts` and `src/web/site/forms.css` in ComChatX): one track on `--wash`, the view shown on one pill on `--held`, with `--raised` where the platform hands no `--held`, sliding in 120 ms and still under reduced motion. A `shown` that none of the views is selects none and draws no pill, as 0.3.12 did, and `change` still hears it. `Kit.file` draws the chat's file mark (`src/web/board-files.ts` in ComChatX): the kind's mark from the path's last part where a path is given, else from the name, giving way to the board's mark under the pointer or the keyboard where a press opens it. `test/kit-dom.test.ts` holds the structure, the selection, the callback and the rules as written; happy-dom draws no layout and resolves no `:hover` or nested `var()` fallback, so where the pill lands and how the marks swap are not witnessed there.

The file mark is two copies of one drawing: `MARKS` and `BOARD` in `kit/kit.js` and the same in ComChatX's `src/web/board-files.ts`. One source would need a change to the platform: the kit reaches a page inlined from the computer's installed package (ComChatX `src/sandbox/steward/board.ts`, `src/platform/pages-proxy.ts`), and the page, in a frame of no origin, has nothing of the product's but `cxBoard`, whose `context` carries no marks. So the two change together, in a pull request on each side.

## The kit's 引用

The kit's 引用 does not check that the seller's own press on it is what asked: a script on the page can ask by it, as it can by `cxBoard.quote` itself, and what that can cause is a quote over the message box, never a message sent, the platform holding the press (`no_press`).

引用 is placed when the pointer's button comes up, and on `selectionchange` only while no button is down, so it never stands under a drag: on a table's first row there is no room above it, and a drag onto it ran the selection to the end of the page's body, past the viewer's own script. A drag that ends outside the page's frame leaves no float until the next press there; nothing more is built for it.

## A page that asks once

`Kit.showNew(name)` asks for the page's board once for each `page.html` written anew, since the page loads again at every visit to the app and the board's door forgets the names it was shown for at a reload. It compares `page.html`'s `modified` from `cxBoard.list` with the one it noted in `page-shown.txt` of the page's own board, and notes it before it asks. The door decides the rest as it does for any page: where another board stands open on an ask the seller has not pressed, the ask is refused and the tab gets a dot.

## A document read whole

A Markdown document read whole (the Markdown viewer, a card on a tab of its own) is drawn under `.markdown-body` by GitHub's rules, `github-markdown-css` at the version `package.json` pins. `npm run kit` writes them into `kit/kit.css` between their two marks once: GitHub publishes a light file and a dark one that differ only in colours, so each colour is a `--gh-<n>` of the kit's and the two sets hang on the page's `data-theme`; its licence is `kit/licences/github-markdown-css.txt`. Below the marks are the board's five changes: the board's ground, the app's faces, links in `--act`, the `--float-hover` shade under the pointer with no underline, and the ring colour GitHub's files read and never set. A card waiting on the board keeps the kit's `.markdown`, which takes two of GitHub's looks: inline code as its grey block, and links with no underline at rest. `test/package.test.ts` holds `kit/kit.css` equal to what the script makes. To take a new release, pin it, run `npm run kit`, and run the tests.

## Viewer pages

The Markdown and picture viewers, `viewers/markdown.html` and `viewers/picture.html`, are written by hand; every other viewer page is assembled from its source under `viewers/src/`: `npm run viewers` writes each page under `viewers/` with a file inline where the source names it, `<script src="lib:<package>/<file>"></script>` a pinned dependency's, `file:<directory>/<file>` one carried under `scripts/`, `part:<file>` one of `viewers/src/` (the table's drawing, which the CSV and the Excel pages share, and the board's line for a file it cannot read, in the board's words, colour and size from the values a page is handed, not its exact look), and each library's licence under `viewers/licences/`. A page is drawn in a frame of no origin and cannot load a file of the package, so the library stands in the page. The assembled pages are committed; `test/package.test.ts` holds each equal to what the script makes and at most 5 MiB. To take a new release of a library, pin it in `package.json`, run `npm run viewers`, and run the tests.

### The Word reader

The Word page draws a file by mammoth's built-in styles alone: `includeEmbeddedStyleMap: false` leaves unread a style map a file carries, which would otherwise name the elements and attributes a paragraph is drawn as.

### The Excel reader

The Excel page reads a file with SheetJS Community Edition 0.20.3, which its publisher offers at `https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz` and not on npm. It is carried as one file, `scripts/sheetjs/xlsx.mini.min.js` from that tarball's `package/dist/`, with the tarball's `LICENSE` beside it. Its sha256 is `0cb353f830d7288385492c83d277b058ddeac664ca51cf1393aa1fd3e2b70939`, and `test/package.test.ts` holds the file to it.

A new version is a new file and its sha256, written here and in the test, and a rebuilt page, in a pull request that is reviewed.

### The PDF reader

The PDF page reads a file with `pdfjs-dist`, pinned exact. Its worker module is carried in the page before the library, which then runs it on the page's own thread: a frame of no origin can start no worker. The character maps for Simplified and Traditional Chinese text in a font the file doesn't embed are carried in the page as well, and pdf.js asks the page for them; the page hands pdf.js no address, so it fetches nothing. Japanese and Korean maps, and the JBIG2 and JPEG 2000 decoders pdf.js loads by address, are not carried. Each page is drawn once at the tab's width, kept as a picture, and its canvas let go.

`test/pdf.browser.test.ts` draws the page in Chrome, in a frame of no origin under the platform's page policy (`test/browser.ts`), through `playwright-core` and the Chrome installed on the machine; the CI's runner carries one. Its Chinese page shows that the carried maps matter: with them taken out, that page draws no ink. That the characters are the right ones is seen on a real Chinese file after a release. A new pdf.js version is a bump of the pin, `npm run viewers`, and these tests.

## The film

`film/index.html` is Flex Board's film, which ComChatX's feature card shows on its last page, declared as `comchatx.film.page`. It is one file, its rules and its script inline, and loads nothing.

The platform reads it from npm's CDN at the version its catalogue holds and frames it on its second site as it frames a board's page, with its own film frame put ahead of it: the window, its bar and one clock (`window.Film`, ComChatX's `src/web/film/`). The page draws only what is in the window. It reads its language and theme from the root's `data-locale` and `data-theme`, and the theme's values the platform hands.

The platform's own words come in `cxBoard.context.words`: `yes`, `no`, `install` with `{name}` left in it, and each package of ours by its npm name. The film's own five words, both languages, are in the page as signed with the film on 2026-12-11: the seller's sentence, 日销量, 供货天数, 需补货 and {n} 天; `test/package.test.ts` holds them.

It stops while `cxBoard.context.shown` is false and holds its still under reduced motion. A frame that stands, the still or a held moment, is drawn again once the fonts are in, with `render(u, again)` told to measure afresh, as its first drawing measured before the sentence was written.

`test/film.browser.test.ts` draws it in a real browser at the card's three widths, 454, 340 and 270 px, in both languages. It checks that nothing of it stands on the bar, that no word is under 12 px, that reduced motion holds the still, that a moment held with `?at=` (3.45 s at 270 px in English) has its pointer under the sentence's last line and off its words, where the playing film draws it, and that it stops out of sight. The frame it draws with is `test/film-frame/`, a copy of the platform's for these tests alone. It changes when the platform's does.
