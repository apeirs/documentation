// Part of npm run build: the shared values (src/data/shared-values.yaml) and the articles that use
// them. Lists each value with the articles that show it, so a change to one value shows its reach,
// and fails when an article names a value that is not in the list, gives it the wrong number of
// parameters, or when a value is in the list that no article uses.
//
//   node scripts/check-shared-values.mjs
import { readFileSync, readdirSync } from "node:fs";
import { invocationsIn, loadSharedValues, normalizeName, renderInvocation } from "../src/markdown/shared-values.mjs";

const values = loadSharedValues();
const uses = new Map([...values.keys()].map((key) => [key, []]));
const problems = [];
for (const file of readdirSync("src/content/docs/wiki").filter((name) => name.endsWith(".md")).sort()) {
  const path = `src/content/docs/wiki/${file}`;
  for (const { name, parameters, line } of invocationsIn(readFileSync(path, "utf8"))) {
    try {
      renderInvocation(values, name, parameters);
      uses.get(normalizeName(name)).push(`${file.replace(/\.md$/, "")}:${line}`);
    } catch (error) {
      problems.push(`${path}:${line}: ${error.message}`);
    }
  }
}
for (const [key, places] of uses) if (!places.length) problems.push(`src/data/shared-values.yaml: "${values.get(key).name}" is used by no article; remove it or use it`);
const lines = [...uses].map(([key, places]) => {
  const entry = values.get(key);
  const articles = [...new Set(places.map((place) => place.split(":")[0]))];
  const shown = entry.value !== undefined ? ` (${entry.value})` : "";
  return `- ${entry.name}${shown}: ${places.length} ${places.length === 1 ? "place" : "places"} in ${articles.length} ${articles.length === 1 ? "article" : "articles"}: ${articles.join(", ")}`;
});
if (problems.length) {
  console.error(`Shared values FAILED (${problems.length}):\n${problems.map((problem) => `- ${problem}`).join("\n")}`);
  process.exitCode = 1;
} else {
  console.log(`Shared values: ${values.size} in src/data/shared-values.yaml, each used by the articles listed.\n${lines.join("\n")}`);
}
