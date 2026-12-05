// Part of npm run build: the shared values (src/data/shared-values.yaml) and the articles that use
// them.
//
// - Lists each value with the articles that show it, so a change to one value shows its reach.
// - Fails when an article names a value that is not in the list (suggesting the closest names),
//   gives it the wrong number of parameters, or when a value in the list is used by no article.
// - In a pull request (the check job checks out the merge with its parent, fetch-depth 2), or
//   with --base <commit>: a hint, as a GitHub warning on the line, where a changed article line
//   types a figure that equals a shared value; and a summary (GITHUB_STEP_SUMMARY) of every
//   sentence that shows a value the pull request adds or changes. Neither fails the check.
//
//   node scripts/check-shared-values.mjs [--base <commit>]
import { execFileSync } from "node:child_process";
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { invocationsIn, loadSharedValues, normalizeName, renderInvocation } from "../src/markdown/shared-values.mjs";
import { addedLines, changedEntries, hintMessage, reviewSummary, typedValueHints } from "./lib/shared-values-review.mjs";
import { articleRoute } from "./lib/article-routes.mjs";

const wiki = "src/content/docs/wiki";
const git = (...args) => execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });

let values;
try {
  values = loadSharedValues(`${process.cwd()}/src/data/`);
} catch (error) {
  console.error(`Shared values FAILED: ${error.message}`);
  process.exit(1);
}

const articles = readdirSync(wiki).filter((name) => name.endsWith(".md")).sort().map((file) => {
  const text = readFileSync(`${wiki}/${file}`, "utf8");
  const slug = file.replace(/\.md$/, "");
  const title = /^title:\s*"?(.*?)"?\s*$/m.exec(text)?.[1] ?? slug;
  return { path: `${wiki}/${file}`, slug, title, route: articleRoute(slug), text };
});

const uses = new Map([...values.keys()].map((key) => [key, []]));
const problems = [];
for (const article of articles) {
  for (const { name, parameters, line } of invocationsIn(article.text)) {
    try {
      renderInvocation(values, name, parameters);
      uses.get(normalizeName(name)).push(`${article.slug}:${line}`);
    } catch (error) {
      problems.push(`${article.path} line ${line}: ${error.message}`);
    }
  }
}
for (const [key, places] of uses) {
  const entry = values.get(key);
  if (!places.length) problems.push(`src/data/shared-values.yaml line ${entry.line}: "${entry.name}" is not used in any article. Use it in at least one article in the same pull request (write {{${entry.name}}} where the value belongs), or remove the entry.`);
}

// The commit to compare with: --base, or in a pull request the merge commit's first parent.
const baseArg = process.argv.indexOf("--base");
let base = baseArg > 0 ? process.argv[baseArg + 1] : undefined;
if (!base && process.env.GITHUB_EVENT_NAME === "pull_request") {
  try {
    if (git("rev-list", "--parents", "-n", "1", "HEAD").trim().split(" ").length === 3) base = "HEAD^1";
  } catch { /* A shallow checkout without parents gives no hints. */ }
}

if (base) {
  const annotate = process.env.GITHUB_ACTIONS === "true";
  const escape = (text) => text.replaceAll("%", "%25").replaceAll("\r", "%0D").replaceAll("\n", "%0A");
  // Hints only for lines the pull request adds or changes, so text nobody touched never warns.
  const added = addedLines(git("diff", "--unified=0", "--no-color", "--diff-filter=AM", base, "HEAD", "--", wiki));
  for (const article of articles) {
    const lines = added.get(article.path);
    if (!lines) continue;
    for (const { line, entries } of typedValueHints(values, article.text, lines)) {
      const message = hintMessage(entries);
      console.log(annotate ? `::warning file=${article.path},line=${line},title=Shared value::${escape(message)}` : `Hint: ${article.path} line ${line}: ${message}`);
    }
  }
  // The review summary: the values as the base commit had them, from a temporary copy.
  let before = new Map();
  const copy = mkdtempSync(join(tmpdir(), "shared-values-"));
  try {
    const listed = git("ls-tree", "-r", "--name-only", base, "--", "src/data/shared-values.yaml", "src/data/shared-blocks").split("\n").filter(Boolean);
    if (listed.includes("src/data/shared-values.yaml")) {
      mkdirSync(join(copy, "shared-blocks"));
      for (const path of listed) writeFileSync(join(copy, path.replace(/^src\/data\//, "")), git("show", `${base}:${path}`));
      before = loadSharedValues(`${copy}/`);
    }
  } catch (error) {
    console.log(`Shared values: no review summary, the values at ${base} could not be read (${error.message})`);
  } finally {
    rmSync(copy, { recursive: true, force: true });
  }
  const summary = reviewSummary(changedEntries(before, values), values, articles);
  if (summary && process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary}\n`);
  else if (summary) console.log(summary);
}

const lines = [...uses].map(([key, places]) => {
  const entry = values.get(key);
  const used = [...new Set(places.map((place) => place.split(":")[0]))];
  const shown = entry.value !== undefined ? ` (${entry.value})` : "";
  return `- ${entry.name}${shown}: ${places.length} ${places.length === 1 ? "place" : "places"} in ${used.length} ${used.length === 1 ? "article" : "articles"}: ${used.join(", ")}`;
});
if (problems.length) {
  console.error(`Shared values FAILED (${problems.length}):\n${problems.map((problem) => `- ${problem}`).join("\n")}`);
  process.exitCode = 1;
} else {
  console.log(`Shared values: ${values.size} in src/data/shared-values.yaml, each used by the articles listed.\n${lines.join("\n")}`);
}
