// What maintainers see of the shared values (src/data/shared-values.yaml) besides the articles:
// where each value is used (the Shared values page, src/components/SharedValues.astro), hints
// for figures typed by hand that equal a value, and the review summary of a pull request that
// adds or changes a value (scripts/check-shared-values.mjs writes both in the check job).
import { INVOCATION, invocationsIn, normalizeName } from "../../src/markdown/shared-values.mjs";
import { plainText } from "./article-description.mjs";

/** Where each value is used: Map of normalized name -> [{ slug, title, route, line }]. */
export function valueUsage(values, articles) {
  const usage = new Map([...values.keys()].map((key) => [key, []]));
  for (const article of articles) {
    for (const { name, line } of invocationsIn(article.text)) {
      usage.get(normalizeName(name))?.push({ slug: article.slug, title: article.title, route: article.route, line });
    }
  }
  return usage;
}

/** Whether a check date (YYYY-MM-DD) lies more than a year before today. */
export function checkedLongAgo(checked, today = new Date()) {
  if (!checked) return false;
  const limit = new Date(today);
  limit.setUTCFullYear(limit.getUTCFullYear() - 1);
  return new Date(`${checked}T00:00:00Z`) < limit;
}

/** A block's text in one line, for a short excerpt. */
export const blockExcerpt = (html, length = 140) => {
  const text = html.replace(/\{\{\{\d+\}\}\}/g, "…").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
  return text.length > length ? `${text.slice(0, text.lastIndexOf(" ", length) > 80 ? text.lastIndexOf(" ", length) : length)}…` : text;
};

/** Everything the Shared values page shows, entry by entry, in the file's order. */
export function overview(values, articles, today = new Date()) {
  const usage = valueUsage(values, articles);
  return [...values.entries()].map(([key, entry]) => {
    const places = usage.get(key);
    const byArticle = new Map();
    for (const place of places) {
      if (!byArticle.has(place.slug)) byArticle.set(place.slug, { ...place, count: 0 });
      byArticle.get(place.slug).count += 1;
    }
    return {
      ...entry,
      key,
      excerpt: entry.value === undefined ? blockExcerpt(entry.html) : undefined,
      places: places.length,
      articles: [...byArticle.values()].sort((a, b) => a.title.localeCompare(b.title, "en", { sensitivity: "base" })),
      longAgo: checkedLongAgo(entry.checked, today),
    };
  });
}

// --- Hints for figures typed by hand -------------------------------------------------------------

const CODE = /^<(\/?)(code|pre)\b/i;
const blank = (text) => text.replace(/[^\n]/g, " ");

/**
 * The lines of an article with everything a hint must not look at blanked out: front matter,
 * code (blocks, spans, <code> and <pre>), HTML tags with their attributes, and {{…}} names.
 * Lines keep their length, so a match's line is the article's line.
 */
export function readableLines(text) {
  const lines = text.split("\n");
  let fence = null;
  let depth = 0;
  let frontMatter = lines[0] === "---";
  return lines.map((line, index) => {
    if (frontMatter) {
      if (index > 0 && line === "---") frontMatter = false;
      return blank(line);
    }
    const opening = /^ {0,3}(`{3,}|~{3,})/.exec(line);
    if (fence) {
      if (opening && opening[1][0] === fence[0] && opening[1].length >= fence.length) fence = null;
      return blank(line);
    }
    if (opening) { fence = opening[1]; return blank(line); }
    let result = "";
    let last = 0;
    const masked = line.replace(/(`+)[\s\S]*?\1/g, blank);
    for (const match of masked.matchAll(/<[^>]*>/g)) {
      const piece = masked.slice(last, match.index);
      result += depth > 0 ? blank(piece) : piece;
      result += blank(match[0]);
      const code = CODE.exec(match[0]);
      if (code) depth = Math.max(0, depth + (code[1] ? -1 : 1));
      last = match.index + match[0].length;
    }
    const rest = masked.slice(last);
    result += depth > 0 ? blank(rest) : rest;
    return result.replace(INVOCATION, blank);
  });
}

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Words of an entry's name, for values that are only a number or a percentage: BsqFeeDiscount -> bsq, fee, discount. */
export const topicWords = (name) => name.split(/(?<=[a-z])(?=[A-Z])|[^A-Za-z]+/).map((word) => word.toLowerCase()).filter((word) => word.length >= 3);

/**
 * How a hint finds a value: values with a unit or other words ("0.0624 BTC", "600 USD") wherever
 * they are typed; values that are only a number or a percentage ("25%", ".0005") only on a line
 * that also names their topic, a word of the entry's name (BsqFeeDiscount: BSQ, fee, discount).
 */
export function hintMatchers(values) {
  return [...values.values()].filter((entry) => typeof entry.value === "string" && /\d/.test(entry.value)).map((entry) => {
    const value = entry.value.trim();
    const before = /^[\d.]/.test(value) ? "(?<![\\w.])" : "(?<![\\w])";
    const after = /\d$/.test(value) ? "(?![\\w%.]|\\.\\d)" : /[A-Za-z]$/.test(value) ? "(?![A-Za-z])" : "";
    const words = /[A-Za-z]{2,}/.test(value) ? [] : topicWords(entry.name);
    return { entry, pattern: new RegExp(`${before}${escapeRegExp(value)}${after}`), topic: words.length ? new RegExp(`\\b(?:${words.join("|")})`, "i") : null };
  });
}

/** Hints for one article: [{ line, entries }] for lines (all, or the given set) that type a value by hand. */
export function typedValueHints(values, text, onlyLines, matchers = hintMatchers(values)) {
  const original = text.split("\n");
  const hints = [];
  readableLines(text).forEach((line, index) => {
    const number = index + 1;
    if (onlyLines && !onlyLines.has(number)) return;
    const entries = matchers.filter(({ pattern, topic }) => pattern.test(line) && (!topic || topic.test(original[index]))).map(({ entry }) => entry);
    if (entries.length) hints.push({ line: number, entries });
  });
  return hints;
}

/** The words of a hint, for an annotation on the line. */
export const hintMessage = (entries) => {
  const [first] = entries;
  const names = entries.map((entry) => `{{${entry.name}}}`).join(" or ");
  return `${first.value} is the shared value ${entries.map((entry) => entry.name).join(" or ")} (${first.description.replace(/\.$/, "")}). If it means that, write ${names} instead, so it changes when the value does.`;
};

/** The lines a diff (git diff --unified=0) adds or changes: Map of file path -> Set of line numbers. */
export function addedLines(diff) {
  const added = new Map();
  let file;
  for (const line of diff.split("\n")) {
    if (line.startsWith("+++ ")) file = line.startsWith("+++ b/") ? line.slice(6) : undefined;
    const hunk = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/.exec(line);
    if (!hunk || !file) continue;
    if (!added.has(file)) added.set(file, new Set());
    for (let number = Number(hunk[1]); number < Number(hunk[1]) + Number(hunk[2] ?? 1); number += 1) added.get(file).add(number);
  }
  return added;
}

// --- Review summary --------------------------------------------------------------------------------

/** Entries that a pull request adds or whose value or text changes: [{ key, entry, before }]. */
export function changedEntries(before, after) {
  const changes = [];
  for (const [key, entry] of after) {
    const old = before.get(key);
    const shown = (item) => JSON.stringify([item.value, item.html, item.parameters, item.inline]);
    if (!old) changes.push({ key, entry, before: undefined });
    else if (shown(old) !== shown(entry)) changes.push({ key, entry, before: old });
  }
  return changes;
}

const MARK = "";
const shownText = (entry) => (entry.value !== undefined ? entry.value : "[text block]");

/** The sentences of one article line that use the value key, as plain text, with mark where it goes. */
export function sentencesWith(line, key, values) {
  const marked = line.replace(INVOCATION, (all, name) => (normalizeName(name) === key ? MARK : (values.get(normalizeName(name)) ? shownText(values.get(normalizeName(name))) : all)));
  if (!marked.includes(MARK)) return [];
  const text = plainText(marked.replace(/^\s*(?:[-*+]|\d+\.)\s+/, "").replace(/^\|\s*|\s*\|\s*$/g, "").replace(/\s*\|\s*/g, " | "));
  return text.split(/(?<=[.!?])\s+(?=["“(\p{Lu}])/u).filter((sentence) => sentence.includes(MARK)).map((sentence) => {
    if (sentence.length <= 320) return sentence;
    const at = sentence.indexOf(MARK);
    const start = Math.max(0, at - 150);
    return `${start > 0 ? "…" : ""}${sentence.slice(start, at + 150)}${at + 150 < sentence.length ? "…" : ""}`;
  });
}

/** The text of the nearest heading above a line (without its {#id}), or "". */
function headingAbove(lines, line) {
  for (let index = line - 2; index >= 0; index -= 1) {
    const heading = /^#{1,6}\s+(.*?)\s*(?:\{#[^}]*\})?\s*$/.exec(lines[index]);
    if (heading) return plainText(heading[1]);
  }
  return "";
}

/** The review summary, in Markdown, of the entries a pull request adds or changes. */
export function reviewSummary(changes, values, articles) {
  if (!changes.length) return "";
  const lines = ["## Shared values in this pull request", "", "Every place that shows a new or changed value, with the value as it will read. Check that each sentence is still right.", ""];
  for (const { key, entry, before } of changes) {
    const now = shownText(entry);
    const heading = before ? `\`{{${entry.name}}}\`: ${shownText(before)} → **${now}**` : `\`{{${entry.name}}}\` (new): **${now}**`;
    lines.push(`### ${heading}`, "", `${entry.description}`, "");
    const places = [];
    for (const article of articles) {
      const articleLines = article.text.split("\n");
      for (const { name, line } of invocationsIn(article.text)) {
        if (normalizeName(name) !== key) continue;
        for (const sentence of entry.value === undefined ? [] : sentencesWith(articleLines[line - 1], key, values)) {
          const filled = sentence.split(MARK).join(before ? `**${now}** (was ${shownText(before)})` : `**${now}**`);
          // A sentence that is little more than the value ("0.0624 BTC.") answers the heading above it.
          const context = sentence.replace(MARK, "").replace(/[^\p{L}]+/gu, " ").trim().split(" ").filter(Boolean).length < 3 ? headingAbove(articleLines, line) : "";
          places.push(`- ${article.title}, line ${line}${context ? ` (under “${context}”)` : ""}: ${filled}`);
        }
        if (entry.value === undefined) places.push(`- ${article.title}, line ${line} (text block)`);
      }
    }
    lines.push(...(places.length ? [...new Set(places)] : ["- Not used in any article yet."]), "");
  }
  return lines.join("\n");
}
