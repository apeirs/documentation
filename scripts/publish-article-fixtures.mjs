// Fixtures for the publish tests (publish-article*.test.mjs). Every published article changes the
// list of new articles and the article folder, and the reviewers on CODEOWNERS can change, so the
// tests build those from these fixtures instead of reading them. What does not change with a
// publish is read from the repository: the sidebar sections and the recovered articles.
import { readFileSync } from "node:fs";

const json = (path) => JSON.parse(readFileSync(path, "utf8"));
const quoted = (value) => JSON.stringify(value);

/** The model new article, as src/data/new-articles.json lists it. */
export const MODEL_ENTRY = { slug: "stablecoin-payment-methods", title: "Stablecoin payment methods", directory: "trade", added: "2026-11-18" };
/** An article an earlier issue published. */
export const PUBLISHED_ENTRY = { slug: "trial-article-one", title: "Trial article one", directory: "wallet", added: "2026-12-01" };

/** A list of new articles in the file's own format: one entry per line. */
export function manifestText(items) {
  const lines = items.map(({ slug, title, directory, added }) => `    { "slug": ${quoted(slug)}, "title": ${quoted(title)}, "directory": ${quoted(directory)}, "added": ${quoted(added)} }`);
  return `{\n  "_about": "Articles written for this site after the wiki recovery.",\n  "items": [\n${lines.join(",\n")}${lines.length ? "\n" : ""}  ]\n}\n`;
}

/** The users who may publish, on the articles' line as in .github/CODEOWNERS. */
export const CODEOWNERS = "# Reviewers\n/src/content/docs/wiki/ @Reviewer-One @reviewer-two @some-org/a-team\n/public/media/ @reviewer-one @someone-else\n";

/** Main as the publish workflow reads it (readMain), with the given new articles and CODEOWNERS. */
export function mainWith({ items = [MODEL_ENTRY], codeowners = CODEOWNERS, manifest = manifestText(items) } = {}) {
  const recovered = json("src/data/wiki-articles.json").items;
  const historical = json("src/data/wiki-articles-historical.json").items;
  return {
    groups: json("src/data/article-groups.json").groups,
    recovered,
    historical,
    manifestText: manifest,
    files: [...recovered, ...historical, ...JSON.parse(manifest).items].map(({ slug }) => `${slug}.md`),
    codeowners,
  };
}
