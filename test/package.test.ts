import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { DefaultResourceLoader, SettingsManager } from "@earendil-works/pi-coding-agent";
import { afterEach, expect, it } from "vitest";
import { viewerFiles } from "../scripts/viewers.mjs";
import { githubKit, kitCss } from "../scripts/kit-github.mjs";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const manifest = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as { pi: unknown; files: unknown; devDependencies: Record<string, string>; comchatx: { skills: Record<string, unknown> } };
const scratches: string[] = [];
afterEach(() => { for (const scratch of scratches.splice(0)) rmSync(scratch, { recursive: true, force: true }); });

const walk = (directory: string): string[] => readdirSync(directory, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? walk(join(directory, entry.name)) : [join(directory, entry.name)]));

it("the pinned pi lists the package's skills as its manifest names them, with nothing it could not read", async () => {
  const home = mkdtempSync(join(tmpdir(), "pi-package-"));
  scratches.push(home);
  const agentDir = join(home, "agent");
  const cwd = join(home, "project");
  for (const directory of [agentDir, cwd]) mkdirSync(directory);
  writeFileSync(join(agentDir, "settings.json"), JSON.stringify({ defaultProjectTrust: "always", packages: [ROOT] }));
  const loader = new DefaultResourceLoader({ cwd, agentDir, settingsManager: SettingsManager.create(cwd, agentDir) });
  await loader.reload();
  const { skills, diagnostics } = loader.getSkills();
  expect(diagnostics).toEqual([]);
  expect(manifest.pi).toEqual({ skills: ["./skills"], prompts: ["./prompts"] });
  // The Plugins page names a package's skills from its `comchatx` field alone.
  expect(skills.map((skill) => skill.name).sort()).toEqual(Object.keys(manifest.comchatx.skills).sort());
  for (const skill of skills) expect(skill.description.trim(), skill.name).not.toBe("");
});

it("ships its skills, the page's elements and parts, its viewers, its film, its README in English and in Chinese and its license, and nothing else", () => {
  // npm 12 keys its answer by the package's name; earlier ones answer a list.
  const answer = JSON.parse(execFileSync("npm", ["pack", "--dry-run", "--json", "--ignore-scripts"], { cwd: ROOT, encoding: "utf8" })) as { files: { path: string }[] }[] | Record<string, { files: { path: string }[] }>;
  const packed = Array.isArray(answer) ? answer : Object.values(answer);
  const skills = walk(join(ROOT, "skills")).map((path) => relative(ROOT, path));
  expect(packed[0]!.files.map((file) => file.path).sort()).toEqual(["LICENSE", "README.md", "README.zh-CN.md", "package.json", "prompts/competitor-board.md", "prompts/tab-per-market.md", "prompts/weekly-table.md", "kit/kit.css", "kit/kit.js", "parts/list.js", "kit/theme.json", "kit/licences/github-markdown-css.txt", "viewers/markdown.html", "viewers/picture.html", "viewers/table.html", "viewers/word.html", "viewers/sheet.html", "viewers/pdf.html", "viewers/licences/mammoth.txt", "viewers/licences/sheetjs.txt", "viewers/licences/pdfjs-dist.txt", "viewers/licences/pdfjs-dist-cmaps.txt", "film/index.html", ...skills].sort());
  expect(manifest.files).toEqual(["skills", "kit", "parts", "viewers", "!viewers/src", "film", "prompts", "README.zh-CN.md"]);
});

it("declares its film, the one page the feature card frames, at most 1 MiB, loading nothing", () => {
  const field = (JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as { comchatx: { film?: unknown } }).comchatx;
  expect(field.film).toEqual({ page: "film/index.html" });
  const page = readFileSync(join(ROOT, "film", "index.html"), "utf8");
  expect(Buffer.byteLength(page)).toBeLessThanOrEqual(1024 * 1024);
  // One file: its rules and its script inline, no address it would load from.
  expect([/<(link|script)[^>]+(href|src)=/i.test(page), /url\((?!#)/.test(page.replace(/data:[^"')]+/g, ""))]).toEqual([false, false]);
});

it("draws the film's own words as signed with the film on 2026-12-11, in both languages, and takes the platform's from its frame", () => {
  const page = readFileSync(join(ROOT, "film", "index.html"), "utf8");
  const own = /const OWN = (\{[\s\S]*?\n\s*\});/.exec(page)![1]!;
  const words = new Function(`return ${own};`)() as Record<"zh" | "en", { ask: string; daily: string; cover: string; restock: string; days: (n: number) => string }>;
  expect(Object.fromEntries(Object.entries(words).map(([lang, one]) => [lang, { ...one, days: one.days(3) }]))).toEqual({
    zh: { ask: "做一个看板，每天早上九点更新店铺数据，预警库存提醒我备货", daily: "日销量", cover: "供货天数", restock: "需补货", days: "3 天" },
    en: { ask: "Make a board that updates my store data at 9 every morning and reminds me to restock when stock runs low", daily: "Daily sales", cover: "Days of supply", restock: "To restock", days: "3 days" },
  });
  // The platform's words are not the film's: 是, 否, the install question and the two names come in cxBoard.context.words.
  expect(["是", "否", "安装", "灵动看板", "定时任务", "Flex Board\"", "Scheduled Tasks"].filter((word) => page.slice(page.indexOf("<script>")).includes(word))).toEqual([]);
});

it("the card's name is comchatx.name, the one signed on 2026-11-11", () => {
  const field = (JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as { comchatx: { name?: unknown; nameZh?: unknown } }).comchatx;
  expect(field.name).toBe("Flex Board");
  expect(field.nameZh).toBe("灵动看板");
});

it("holds each assembled viewer page and licence as the script makes it from its source and the pinned library, each page at most 5 MiB", () => {
  const made = viewerFiles();
  expect([...made.keys()].sort()).toEqual(["viewers/licences/mammoth.txt", "viewers/licences/pdfjs-dist-cmaps.txt", "viewers/licences/pdfjs-dist.txt", "viewers/licences/sheetjs.txt", "viewers/pdf.html", "viewers/sheet.html", "viewers/table.html", "viewers/word.html"]);
  for (const [path, text] of made) expect(readFileSync(join(ROOT, path), "utf8") === text, `${path} is not what \`npm run viewers\` makes`).toBe(true);
  for (const path of made.keys()) if (path.endsWith(".html")) expect(Buffer.byteLength(made.get(path)!), path).toBeLessThanOrEqual(5 * 1024 * 1024);
});

it("holds GitHub's Markdown rules in kit/kit.css, and their licence beside it, as the script makes them from the pinned github-markdown-css", () => {
  expect(manifest.devDependencies["github-markdown-css"]).toBe("5.9.0");
  const css = readFileSync(join(ROOT, "kit", "kit.css"), "utf8");
  expect(css === kitCss(css), "kit/kit.css is not what `npm run kit` makes").toBe(true);
  expect(readFileSync(join(ROOT, "kit", "licences", "github-markdown-css.txt"), "utf8")).toBe(githubKit().licence);
  expect(githubKit().licence).toContain("MIT License");
});

it("carries the Excel reader as the one file of SheetJS Community Edition 0.20.3 that DEVELOPING.md names by its sha256", () => {
  const sha = createHash("sha256").update(readFileSync(join(ROOT, "scripts", "sheetjs", "xlsx.mini.min.js"))).digest("hex");
  expect(sha).toBe("0cb353f830d7288385492c83d277b058ddeac664ca51cf1393aa1fd3e2b70939");
  expect(readFileSync(join(ROOT, "DEVELOPING.md"), "utf8")).toContain(sha);
  expect(readdirSync(join(ROOT, "scripts", "sheetjs")).sort()).toEqual(["LICENSE", "xlsx.mini.min.js"]);
});
