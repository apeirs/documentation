// Turns a "Publish an article" issue (.github/ISSUE_TEMPLATE/publish-article.yml) into a new
// article file and its entry in src/data/new-articles.json, for .github/workflows/publish-article.yml.
//
// The pasted text goes into the article unchanged. The only additions are the front matter, the
// article container, a {#id} on each heading that has none (the site needs one on every heading,
// src/markdown/wiki-markdown.mjs) and the list entry. Line ends become LF.
//
// No packages, only Node's own modules and ./article-routes.mjs: the workflow runs this file from
// main without `npm ci`.
import { SITE_NAMES } from "./article-routes.mjs";

export const FORM_TITLE_PREFIX = "Publish article: ";
/** The form's field labels, in order. The issue body has a `### <label>` heading for each. */
export const FORM_FIELDS = { title: "Article title", section: "Section", description: "Description", text: "Article text" };
// The bot's branch, publish-patch-issue-<number>. Like GitHub's web-editor branches (<login>-patch-<n>)
// it matches the *-patch-* exclusion of the "All branches" ruleset, which otherwise accepts changes
// only through pull requests and would refuse the bot's commits. No slash: ruleset patterns' * does
// not match one. main's rules are untouched.
export const BRANCH_PREFIX = "publish-patch-issue-";
export const ARTICLE_DIRECTORY = "src/content/docs/wiki/";
export const MANIFEST = "src/data/new-articles.json";
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** A reason not to publish, written for the issue's author. */
export class PublishRefusal extends Error {
  constructor(message) {
    super(message);
    this.name = "PublishRefusal";
  }
}
const refuse = (message) => { throw new PublishRefusal(message); };

/** Lines without the blank lines at the start and the end; everything else stays as it is. */
const trimBlankLines = (text) => text.replace(/^(?:[ \t]*\n)+/, "").replace(/(?:\n[ \t]*)+$/, "").replace(/^[ \t]+$/, "");

/**
 * The fields of an issue made with the form. GitHub writes each as `### <label>`, a blank line and
 * the answer, `_No response_` for an empty one. Each heading is the first one after the previous
 * field's, so `###` headings inside the article (the last field) are part of the article.
 */
export function parseIssueForm(body) {
  const lines = String(body ?? "").replace(/\r\n?/g, "\n").split("\n");
  const labels = Object.values(FORM_FIELDS);
  const at = [];
  for (const label of labels) {
    const index = lines.findIndex((line, i) => i > (at.at(-1) ?? -1) && line.trimEnd() === `### ${label}`);
    if (index < 0) refuse(`The issue has no "${label}" field any more. Open a new issue with the Publish an article form.`);
    at.push(index);
  }
  const answer = (text) => (text.trim() === "_No response_" ? "" : text);
  const line = (index) => answer(lines.slice(at[index] + 1, at[index + 1]).join(" ").replace(/\s+/g, " ").trim());
  return {
    title: line(0),
    section: line(1),
    description: line(2),
    text: answer(trimBlankLines(lines.slice(at[3] + 1).join("\n"))),
  };
}

/** Lower-case ASCII words joined by hyphens. Apostrophes are dropped ("seller's" → "sellers"), accents too. */
export function slugify(text) {
  return String(text).normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/['\u2019\u02bc]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** A heading's text without Markdown and HTML, for its id. */
export function headingText(markdown) {
  return markdown
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]*)\]\[[^\]]*\]/g, "$1")
    .replace(/<[^>]*>/g, "")
    .replace(/\{\{\s*([^{}]*?)\s*\}\}/g, "$1")
    .replace(/&[a-z]+;|&#x?[\da-f]+;/gi, " ")
    .replace(/\\(.)/g, "$1")
    .replace(/[*_`~]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

// The same rule as src/markdown/wiki-markdown.mjs: `{#id}` at the end of a heading, no spaces or braces in the id.
const HEADING_ID = /\{#([^\s{}]+)\}[ \t]*$/;
const RAW_ID = /<[A-Za-z][^<>]*?\sid="([^"]+)"/g;
const QUOTE = /^(?: {0,3}> ?)+/;
const FENCE_OPEN = /^ {0,3}(`{3,}|~{3,})(.*)$/;
const ATX = /^( {0,3}#{1,6})(?=[ \t]|$)(.*)$/;
const ATX_CLOSING = /(?:^|[ \t]+)#+[ \t]*$/;
const SETEXT_UNDERLINE = /^ {0,3}(?:=+|-+)[ \t]*$/;
const THEMATIC_BREAK = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/;
const LIST_ITEM = /^ {0,3}(?:[-+*]|\d{1,9}[.)])(?:[ \t]|$)/;
const TABLE_DELIMITER = /^ {0,3}\|?[ \t]*:?-+:?[ \t]*(?:\|[ \t]*:?-+:?[ \t]*)*\|?[ \t]*$/;
const BLOCK_TAGS = "address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h[1-6]|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|nav|noframes|ol|optgroup|option|p|param|search|section|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul";
// CommonMark's HTML blocks: how each starts, and the line that ends it (undefined: a blank line).
const HTML_BLOCKS = [
  { start: /^ {0,3}<(?:script|pre|style|textarea)(?:\s|>|$)/i, end: /<\/(?:script|pre|style|textarea)>/i },
  { start: /^ {0,3}<!--/, end: /-->/ },
  { start: /^ {0,3}<\?/, end: /\?>/ },
  { start: /^ {0,3}<![A-Za-z]/, end: />/ },
  { start: /^ {0,3}<!\[CDATA\[/, end: /\]\]>/ },
  { start: new RegExp(`^ {0,3}</?(?:${BLOCK_TAGS})(?:\\s|/?>|$)`, "i") },
  { start: /^ {0,3}(?:<[A-Za-z][A-Za-z0-9-]*(?:\s+[A-Za-z_:][\w.:-]*(?:\s*=\s*(?:[^\s"'=<>`]+|'[^']*'|"[^"]*"))?)*\s*\/?>|<\/[A-Za-z][A-Za-z0-9-]*\s*>)[ \t]*$/, interruptsParagraph: false },
];

/** The id of a heading's text, unless the `{#` is escaped (`\{#…}` is text). */
function explicitId(text) {
  const match = HEADING_ID.exec(text);
  return match && text[match.index - 1] !== "\\" ? match[1] : undefined;
}

/**
 * Find the Markdown headings (ATX `## Text` and setext `Text` + `===`/`---`, also in block quotes),
 * outside fenced code and HTML blocks, and the ids already used on the page.
 * Headings inside list items or indented four spaces are not found; `check` names any heading without an id.
 */
export function scanHeadings(lines) {
  const headings = [];
  const htmlIds = [];
  let fence;
  let html;
  let paragraph;
  lines.forEach((line, index) => {
    const prefix = QUOTE.exec(line)?.[0] ?? "";
    const depth = (prefix.match(/>/g) ?? []).length;
    const content = line.slice(prefix.length);
    if (fence) {
      const close = /^ {0,3}(`{3,}|~{3,})[ \t]*$/.exec(content)?.[1];
      if (depth < fence.depth) fence = undefined;
      else {
        if (close && close[0] === fence.marker[0] && close.length >= fence.marker.length) fence = undefined;
        return;
      }
    }
    if (html) {
      for (const match of line.matchAll(RAW_ID)) htmlIds.push(match[1]);
      if (html.end ? html.end.test(content) : content.trim() === "") html = undefined;
      return;
    }
    if (content.trim() === "") {
      paragraph = undefined;
      return;
    }
    const open = FENCE_OPEN.exec(content);
    if (open && !(open[1][0] === "`" && open[2].includes("`"))) {
      fence = { marker: open[1], depth };
      paragraph = undefined;
      return;
    }
    const block = HTML_BLOCKS.find((candidate) => candidate.start.test(content) && (candidate.interruptsParagraph !== false || !paragraph));
    if (block) {
      for (const match of line.matchAll(RAW_ID)) htmlIds.push(match[1]);
      if (!(block.end && block.end.test(content))) html = block;
      paragraph = undefined;
      return;
    }
    for (const match of line.matchAll(RAW_ID)) htmlIds.push(match[1]);
    const atx = ATX.exec(content);
    if (atx) {
      const closing = ATX_CLOSING.exec(atx[2]);
      const text = closing ? atx[2].slice(0, closing.index) : atx[2];
      headings.push({ kind: "atx", line: index, prefix, open: atx[1], text, tail: closing ? atx[2].slice(closing.index) : "", id: explicitId(text.trimEnd()) });
      paragraph = undefined;
      return;
    }
    if (paragraph && paragraph.depth === depth && paragraph.kind === "plain" && SETEXT_UNDERLINE.test(content)) {
      const last = lines[paragraph.last];
      const text = paragraph.lines.join(" ");
      headings.push({ kind: "setext", line: paragraph.last, text, id: explicitId(last.trimEnd()) });
      paragraph = undefined;
      return;
    }
    if (THEMATIC_BREAK.test(content)) {
      paragraph = undefined;
      return;
    }
    if (paragraph && paragraph.depth === depth) {
      if (paragraph.kind === "plain" && TABLE_DELIMITER.test(content) && content.includes("|")) paragraph.kind = "table";
      if (LIST_ITEM.test(content)) paragraph.kind = "other";
      paragraph.last = index;
      paragraph.lines.push(content);
      return;
    }
    const kind = LIST_ITEM.test(content) || /^(?: {4}|\t)/.test(content) || content.trimStart().startsWith("|") ? "other" : "plain";
    paragraph = { kind, depth, last: index, lines: [content] };
  });
  return { headings, htmlIds };
}

/**
 * Give every heading that has no `{#id}` one, made from its text and unique on the page; keep the
 * ids already there. Returns the text and the ids added. Refuses an id used twice in the pasted text.
 */
export function addHeadingIds(text) {
  const lines = text.split("\n");
  const { headings, htmlIds } = scanHeadings(lines);
  const counts = new Map();
  for (const id of [...headings.map((heading) => heading.id).filter(Boolean), ...htmlIds]) counts.set(id, (counts.get(id) ?? 0) + 1);
  const twice = [...counts].filter(([, count]) => count > 1).map(([id]) => `#${id}`);
  if (twice.length) refuse(`The article uses ${twice.length === 1 ? "this id" : "these ids"} more than once: ${twice.join(", ")}. Give each heading its own {#id}, or leave the {#id} out and the bot adds one.`);
  const taken = new Set(counts.keys());
  const added = [];
  for (const heading of headings) {
    if (heading.id) continue;
    const base = slugify(headingText(heading.text.replace(HEADING_ID, ""))) || "section";
    let id = base;
    for (let n = 2; taken.has(id); n += 1) id = `${base}-${n}`;
    taken.add(id);
    added.push({ id, heading: headingText(heading.text) });
    if (heading.kind === "atx") lines[heading.line] = `${heading.prefix}${heading.open}${heading.text.trimEnd()} {#${id}}${heading.tail}`;
    else lines[heading.line] = `${lines[heading.line].trimEnd()} {#${id}}`;
  }
  return { text: lines.join("\n"), added };
}

/** The users on the `/src/content/docs/wiki/` line of CODEOWNERS, lower-case, without `@`. Teams are left out. */
export function publishers(codeowners) {
  const line = String(codeowners).split(/\r?\n/).map((entry) => entry.trim().split(/\s+/)).find(([pattern]) => pattern === `/${ARTICLE_DIRECTORY}`);
  return new Set((line ?? []).slice(1).filter((owner) => /^@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/.test(owner)).map((owner) => owner.slice(1).toLowerCase()));
}

/** Sidebar sections a new article can go in (no subgroups, as scripts/lib/new-articles.mjs requires): label → id. */
export function sectionIds(groups) {
  return new Map(groups.filter((group) => !group.subgroups).map((group) => [group.label, group.id]));
}

const quoted = (value) => JSON.stringify(value);
const formatEntry = ({ slug, title, directory, added }) => `{ "slug": ${quoted(slug)}, "title": ${quoted(title)}, "directory": ${quoted(directory)}, "added": ${quoted(added)} }`;

/** The list with the entry added at the end, one entry per line like the others. */
export function appendManifestEntry(text, entry) {
  const close = text.lastIndexOf("]");
  const before = text.slice(0, close).replace(/\s+$/, "");
  const indent = /\n([ \t]*)\{[^\n]*\}$/.exec(before)?.[1] ?? "    ";
  const closeIndent = /\n([ \t]*)$/.exec(text.slice(0, close))?.[1] ?? "  ";
  const updated = `${before}${before.endsWith("[") ? "" : ","}\n${indent}${formatEntry(entry)}\n${closeIndent}${text.slice(close)}`;
  const expected = JSON.stringify([...JSON.parse(text).items, entry]);
  let actual;
  try { actual = JSON.stringify(JSON.parse(updated).items); } catch { actual = undefined; }
  if (actual !== expected) throw new Error(`${MANIFEST}: could not add the entry in the file's own format`);
  return updated;
}

/** The article file: front matter, the article container and the text. */
export function articleFile({ title, slug, description, text }) {
  return `---\ntitle: ${quoted(title)}\nslug: ${quoted(`wiki/${slug}`)}\ndescription: ${quoted(description)}\n---\n\n<div class="wiki-recovered-article" lang="en">\n\n${text}\n\n</div>\n`;
}

/**
 * Check an issue's fields against main and build the article and the list.
 * main: { groups, recovered, historical (items of src/data/wiki-articles*.json), manifestText, files (names in src/content/docs/wiki/) }.
 * previous: this issue's own article on its branch ({ slug, added }), when the issue was edited.
 */
export function planArticle(fields, { main, today, previous }) {
  for (const [key, label] of Object.entries(FORM_FIELDS)) if (!fields[key]) refuse(`"${label}" is empty.`);
  const { title, description } = fields;
  for (const [label, value] of [[FORM_FIELDS.title, title], [FORM_FIELDS.description, description]]) {
    if (/[\u0000-\u001f\u007f\u2028\u2029]/.test(value)) refuse(`"${label}" contains a control character; type it as plain text on one line.`);
  }
  const sections = sectionIds(main.groups);
  const directory = sections.get(fields.section);
  if (!directory) refuse(`"${fields.section}" is not a section a new article can go in. Choose one of: ${[...sections.keys()].join(", ")}.`);
  const normalized = fields.text.replace(/\r\n?/g, "\n");
  if (/^---[ \t]*(?:\n|$)/.test(normalized)) refuse("The article text starts with front matter (the lines between --- at the top). Paste only the text: the bot adds the title and description from the form.");
  if (/<div\b[^>]*\bwiki-recovered-article\b/.test(normalized)) refuse('The article text contains the <div class="wiki-recovered-article"> container. Paste only the text inside it: the bot adds the container.');
  const slug = slugify(title);
  if (!SLUG.test(slug)) refuse(`The title "${title}" gives no address: it needs at least one letter or digit (A-Z, 0-9).`);
  const manifest = JSON.parse(main.manifestText);
  const articles = [...main.recovered, ...main.historical, ...manifest.items];
  const sameSlug = articles.find((article) => article.slug === slug);
  if (sameSlug || main.files.includes(`${slug}.md`)) refuse(`The address /${slug}/ is already taken${sameSlug ? ` by "${sameSlug.title}"` : ""}. Choose another title.`);
  if (SITE_NAMES.includes(slug)) refuse(`The address /${slug}/ is one of the site's own pages. Choose another title.`);
  const sameTitle = articles.find((article) => article.title === title);
  if (sameTitle) refuse(`An article called "${title}" already exists (/${sameTitle.slug}/). Choose another title.`);
  const { text, added: ids } = addHeadingIds(normalized);
  const entry = { slug, title, directory, added: previous?.added ?? today };
  return {
    slug,
    title,
    directory,
    section: fields.section,
    ids,
    path: `${ARTICLE_DIRECTORY}${slug}.md`,
    contents: articleFile({ title, slug, description, text }),
    manifest: appendManifestEntry(main.manifestText, entry),
    removed: previous && previous.slug !== slug ? `${ARTICLE_DIRECTORY}${previous.slug}.md` : undefined,
  };
}
