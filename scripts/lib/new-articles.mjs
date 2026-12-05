import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { parse } from "yaml";
import { articleRoute } from "./article-routes.mjs";

// Articles written for this site after the wiki recovery (src/data/new-articles.json). They are
// listed apart from the recovered articles: they have no source in the old wiki and no old
// address. A documentation reviewer approves each change.
export const newArticlesManifest = JSON.parse(readFileSync("src/data/new-articles.json", "utf8"));

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

/** The title in a Markdown file's front matter, read as YAML (plain, single- or double-quoted; LF or CRLF line ends). */
export function frontmatterTitle(text) {
  const block = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text)?.[1];
  if (block === undefined) return undefined;
  const title = parse(block)?.title;
  return typeof title === "string" ? title : undefined;
}

/** True for a real calendar date written YYYY-MM-DD (not 2026-02-30, which Date would turn into 2 March). */
const isCalendarDate = (value) => typeof value === "string" && datePattern.test(value)
  && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;

/**
 * The text of each Markdown heading (`## Text {#id}`), outside fenced code blocks, as
 * `{ text }` items like the recovered articles' headings, so productEvidence() reads both alike.
 */
export function markdownHeadings(text) {
  const headings = [];
  let fence;
  for (const line of text.split(/\r?\n/)) {
    const marker = /^ {0,3}(`{3,}|~{3,})/.exec(line)?.[1];
    if (marker && (!fence || (marker[0] === fence[0] && marker.length >= fence.length))) {
      fence = fence ? undefined : marker;
      continue;
    }
    const heading = fence ? undefined : /^ {0,3}#{1,6}[ \t]+(.*?)(?:[ \t]+\{#[^}]*\})?(?:[ \t]+#+)?[ \t]*$/.exec(line)?.[1];
    if (heading) headings.push({ text: heading });
  }
  return headings;
}

/**
 * Check the list of new articles and return each with its file, route and headings.
 * recoveredSlugs are the recovered and additional articles; sections the sidebar sections.
 */
export function verifyNewArticles(items, { recoveredSlugs, sections, read = (path) => readFileSync(path, "utf8"), exists = existsSync }) {
  assert(Array.isArray(items), "src/data/new-articles.json needs an items list");
  const seen = new Set();
  return items.map((item) => {
    const { slug, title, directory, added } = item;
    assert.deepEqual(Object.keys(item).sort(), ["added", "directory", "slug", "title"], `new article ${slug}: use exactly slug, title, directory and added`);
    assert(typeof slug === "string" && slugPattern.test(slug), `new article slug ${JSON.stringify(slug)}: use lower-case words joined by hyphens`);
    assert(!seen.has(slug), `new article ${slug} is listed twice`);
    seen.add(slug);
    assert(!recoveredSlugs.has(slug), `new article ${slug} has the slug of a recovered article`);
    assert(typeof title === "string" && title.trim() === title && title.length > 0, `new article ${slug}: the title must be a non-empty string`);
    const section = sections.find((group) => group.directory === directory);
    assert(section, `new article ${slug}: unknown sidebar section ${JSON.stringify(directory)}`);
    assert(!section.subgroups, `new article ${slug}: section ${directory} has subgroups, which new articles do not support yet`);
    assert(isCalendarDate(added), `new article ${slug}: added must be a date (YYYY-MM-DD)`);
    const file = `src/content/docs/wiki/${slug}.md`;
    assert(exists(file), `new article ${slug}: ${file} is missing`);
    const text = read(file);
    assert.equal(frontmatterTitle(text), title, `new article ${slug}: the title differs from the front matter of ${file}`);
    return { slug, title, directory, added, file, route: articleRoute(slug), headings: markdownHeadings(text) };
  });
}
