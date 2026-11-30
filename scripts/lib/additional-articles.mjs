import { readFileSync } from "node:fs";

// The three additional historical articles, recovered from other sources than the
// snapshot. Their wording, like every article's, changes through a reviewer-approved
// pull request (output_sha256 records the restored file: scripts/lib/article-edits.mjs).
export const additionalManifest = JSON.parse(readFileSync("migration/additional-articles.json", "utf8"));
export const additionalArticles = additionalManifest.items;
