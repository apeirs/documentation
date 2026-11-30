import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { REPOSITORY } from "../../src/scripts/suggest-edit-links.mjs";

// Whether an article still has its restored wording. The restored articles' Markdown is
// recorded by hash in migration/markdown-format.json, the additional historical articles'
// in migration/additional-articles.json: the file as restored, with the recovery's link,
// section, template and image repairs written in (30 November 2026, until then applied
// when the site was built). A file that differs was changed by a pull request
// a documentation reviewer approved, and the file's history on GitHub lists each change.
// Used by the article's title row (src/components/PageTitle.astro) and its "Source and
// history" section (src/components/SourceHistory.astro).

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
let recorded;

/** The restored file hash per article slug. */
function restoredHashes(root) {
  if (recorded) return recorded;
  const read = (path) => JSON.parse(readFileSync(resolve(root, path), "utf8")).items;
  recorded = new Map([
    ...read("migration/markdown-format.json").map((item) => [item.slug, item.markdown_file_sha256]),
    ...read("migration/additional-articles.json").map((item) => [item.slug, item.output_sha256]),
  ]);
  return recorded;
}

/** The article's file in the repository. */
export const articleSourcePath = (slug) => `src/content/docs/wiki/${slug}.md`;

/** True when a restored article's file is no longer the one restored; false for any other page. */
export function editedSinceRestoration(slug, root = process.cwd()) {
  const restored = restoredHashes(root).get(slug);
  return Boolean(restored) && sha256(readFileSync(resolve(root, articleSourcePath(slug)))) !== restored;
}

/** GitHub's list of the changes to an article's file on main. */
export const articleHistoryUrl = (slug) => `${REPOSITORY}/commits/main/${articleSourcePath(slug)}`;
