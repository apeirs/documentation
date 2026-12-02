import { readFileSync } from "node:fs";

// The three additional historical articles, recovered from other sources than the
// snapshot (src/data/wiki-articles-historical.json).
export const additionalManifest = JSON.parse(readFileSync("src/data/wiki-articles-historical.json", "utf8"));
export const additionalArticles = additionalManifest.items;
