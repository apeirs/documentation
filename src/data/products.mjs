// The lines under the two products on the home page ("Which Bisq do you use?"). They follow the
// Bisq 2 article at build time, so a reviewer's change to the article updates the home page and
// never needs a change here.
import { readFileSync } from "node:fs";

/** Bisq 2's line, as the documentation reviewer worded it (suddenwhipvapor, 2 Dec 2026). */
export const bisq2Sentence = "Bisq 2 is preparing to succeed Bisq 1, and right now offers Bisq Easy to introduce nocoiners to Bisq.";
export const bisq2Source = "From the article Bisq 2";

/** The Bisq 2 article's Markdown source. */
export const bisq2Article = () => readFileSync("src/content/docs/wiki/bisq-2.md", "utf8");

/** An article's words: no front matter, HTML tags or escapes, link text without its address, spaces collapsed. */
export function plainText(markdown) {
  return markdown
    .replace(/^---\n[\s\S]*?\n---\n/, "")
    .replace(/<[^>]*>/g, " ")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\\(.)/g, "$1")
    .replace(/[*_]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Each product's line, from the Bisq 2 article:
 * - Bisq 2's sentence is quoted, with its source, once the article says it; until then it is the
 *   site's own wording, without quote marks or a source.
 * - Bisq 1's line names the article's "Bisq v1" only while the article calls Bisq 1 that (a version
 *   number such as "Bisq v1.10.12" doesn't count).
 */
export function productLines(article) {
  const text = plainText(article);
  return {
    bisq1: { text: /\bBisq v1(?!\.?\d)/.test(text) ? "The original Bisq desktop application, called “Bisq v1” in the Bisq 2 article." : "The original Bisq desktop application." },
    bisq2: text.includes(bisq2Sentence) ? { text: bisq2Sentence, source: bisq2Source } : { text: bisq2Sentence },
  };
}
