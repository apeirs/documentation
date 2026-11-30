import { readFileSync } from "node:fs";

// The three additional historical articles, recovered from other sources than the
// snapshot.
export const additionalManifest = JSON.parse(readFileSync("migration/additional-articles.json", "utf8"));
export const additionalArticles = additionalManifest.items;
