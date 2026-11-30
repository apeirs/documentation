// Before you start callouts: src/data/before-you-start.json names, per article, up to three
// sentences from one migration check (src/data/source-code-checks.json). Each must be a whole
// sentence of the check, word for word, so a callout never says more or less than the check did,
// and a check that still needs maintainer review cannot be used; anything else fails the build
// (src/components/SourceHistory.astro loads this).
import { readFileSync } from "node:fs";

export const maxSentences = 3;
const statuses = ["proposed", "accepted"];

/**
 * The sentences of a note's text: split after ".", "!" or "?" followed by a space and a capital
 * letter, a quote or a bracket. A callout sentence must be one of them, whole, so no cut can drop a
 * negation or a qualifier.
 */
export const noteSentences = (body) => body.split(/(?<=[.!?])\s+(?=["“(\p{Lu}])/u).map((sentence) => sentence.trim()).filter(Boolean);

/**
 * Problems with the entries, given the notes ({ items }) and the article slugs.
 * An entry is { article, note, sentences, status }.
 */
export function beforeYouStartProblems(data, notes, slugs) {
  const problems = [];
  if (!data || !Array.isArray(data.entries)) return ["src/data/before-you-start.json must hold an entries list"];
  const byId = new Map(notes.items.map((note) => [note.id, note]));
  const seen = new Set();
  data.entries.forEach((entry, index) => {
    const name = `entry ${index + 1} (${entry?.article ?? "no article"})`;
    const known = new Set(["article", "note", "sentences", "status"]);
    const extra = Object.keys(entry ?? {}).filter((key) => !known.has(key));
    if (extra.length) problems.push(`${name}: unknown fields ${extra.join(", ")}`);
    if (!slugs.has(entry?.article)) problems.push(`${name}: ${JSON.stringify(entry?.article)} is not an article slug`);
    if (seen.has(entry?.article)) problems.push(`${name}: the article already has an entry; one callout per article`);
    seen.add(entry?.article);
    if (!statuses.includes(entry?.status)) problems.push(`${name}: status must be one of ${statuses.join(", ")}`);
    const note = byId.get(entry?.note);
    if (!note) { problems.push(`${name}: ${JSON.stringify(entry?.note)} is not a migration check id`); return; }
    if (!note.source_slugs.includes(entry.article)) problems.push(`${name}: the check ${note.id} does not list this article`);
    if (note.status === "needs-maintainer-review") problems.push(`${name}: the check ${note.id} still needs maintainer review, so it cannot be shown as a Before you start callout`);
    const whole = new Set(noteSentences(note.body));
    const sentences = entry.sentences;
    if (!Array.isArray(sentences) || sentences.length < 1 || sentences.length > maxSentences) {
      problems.push(`${name}: between 1 and ${maxSentences} sentences`);
      return;
    }
    sentences.forEach((sentence, number) => {
      if (typeof sentence !== "string" || !sentence.trim()) problems.push(`${name}: sentence ${number + 1} is empty`);
      else if (!whole.has(sentence)) problems.push(`${name}: sentence ${number + 1} is not a whole sentence of ${note.id}, word for word: ${JSON.stringify(sentence)}`);
    });
    if (new Set(sentences).size !== sentences.length) problems.push(`${name}: a sentence is listed twice`);
  });
  return problems;
}

let cache;
/** The callout for an article slug ({ note, sentences, status }), or undefined. Throws on any problem. */
export function beforeYouStartFor(slug) {
  if (!cache) {
    const data = JSON.parse(readFileSync("src/data/before-you-start.json", "utf8"));
    const notes = JSON.parse(readFileSync("src/data/source-code-checks.json", "utf8"));
    const slugs = new Set([
      ...JSON.parse(readFileSync("src/data/wiki-articles.json", "utf8")).items,
      ...JSON.parse(readFileSync("src/data/wiki-articles-historical.json", "utf8")).items,
    ].map((article) => article.slug));
    const problems = beforeYouStartProblems(data, notes, slugs);
    if (problems.length) throw new Error(`Before you start callouts (src/data/before-you-start.json):\n${problems.map((problem) => `- ${problem}`).join("\n")}`);
    const byId = new Map(notes.items.map((note) => [note.id, note]));
    cache = new Map(data.entries.map((entry) => [entry.article, { note: byId.get(entry.note), sentences: entry.sentences, status: entry.status }]));
  }
  return cache.get(slug);
}
