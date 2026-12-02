import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadSharedValues, renderInvocation, suggestNames } from "../src/markdown/shared-values.mjs";
import { addedLines, changedEntries, checkedLongAgo, hintMessage, overview, readableLines, reviewSummary, topicWords, typedValueHints } from "./lib/shared-values-review.mjs";

/** Shared values from a list written as YAML, with block files, in a temporary folder. */
function load(yaml, blocks = {}) {
  const folder = mkdtempSync(join(tmpdir(), "shared-values-test-"));
  try {
    mkdirSync(join(folder, "shared-blocks"));
    writeFileSync(join(folder, "shared-values.yaml"), yaml);
    for (const [name, html] of Object.entries(blocks)) writeFileSync(join(folder, "shared-blocks", name), html);
    return loadSharedValues(`${folder}/`);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}
const entry = (name, value, extra = "") => `- name: "${name}"\n  value: "${value}"\n  description: "About ${name}."\n${extra}`;
const values = load([
  "# A comment line.\n",
  entry("MaxTradeSizeBisq1", "0.0624 BTC", '  source: "https://github.com/bisq-network/bisq"\n  checked: "2026-11-30"\n'),
  entry("BsqFeeDiscount", "25%"),
  '- name: "Run with Java options"\n  file: "Run.html"\n  parameters: ["The options"]\n  description: "How to start Bisq with Java options."\n',
].join(""), { "Run.html": "<h2 id=\"x\"> Fix </h2>\n<p><code>JAVA_TOOL_OPTIONS=\"{{{1}}}\"</code> starts Bisq.</p>\n" });

test("entries keep their line, source and check date; the fields are checked in plain words", () => {
  const max = values.get("MaxTradeSizeBisq1");
  assert.deepEqual([max.line, max.source, max.checked], [2, "https://github.com/bisq-network/bisq", "2026-11-30"]);
  assert.equal(values.get("Run with Java options").file, "Run.html");
  assert.throws(() => load(entry("A", "1 BTC", '  source: "http://example.com"\n')), /line 1 \("A"\): source must be one link starting with https:\/\//);
  assert.throws(() => load(entry("A", "1 BTC", '  checked: "2026-13-01"\n')), /checked must be the date .* written YYYY-MM-DD/);
  assert.throws(() => load(entry("A", "1 BTC", '  colour: "red"\n')), /"colour" is not a field an entry can have/);
  assert.throws(() => load('- name: "A"\n  value: "1 BTC"\n'), /add a description: one line that says what the value is/);
  assert.throws(() => load(entry("A", "1 BTC") + entry("a", "2 BTC")), /line 4 \("a"\): the name "a" is already used at line 1/);
  assert.throws(() => load('- name: "A"\n  value: "1 BTC\n'), /could not be read at line \d+: .* Check the quotes and the indentation/);
  assert.throws(() => load('- name: "A"\n  file: "Missing.html"\n  description: "x"\n'), /src\/data\/shared-blocks\/Missing\.html does not exist/);
});

test("an unknown name suggests the closest ones", () => {
  assert.deepEqual(suggestNames(values, "MaxTradeSizeBisq"), ["MaxTradeSizeBisq1"]);
  assert.deepEqual(suggestNames(values, "bsqFeeDiscout"), ["BsqFeeDiscount"]);
  assert.throws(() => renderInvocation(values, "MaxTradeSizeBisq", ""), /\{\{MaxTradeSizeBisq\}\} is not a shared value\. Did you mean \{\{MaxTradeSizeBisq1\}\}\?/);
  assert.throws(() => renderInvocation(values, "Completely different", ""), (error) => !/Did you mean/.test(error.message));
});

test("hints read only article text: not front matter, code, tags or {{names}}", () => {
  const text = ["---", 'title: "0.0624 BTC"', "---", "Up to 0.0624 BTC per trade.", "Written `0.0624 BTC` or <code>0.0624 BTC</code>.", '<img alt="0.0624 BTC" src="x.png">', "Shown as {{MaxTradeSizeBisq1}}.", "```", "0.0624 BTC", "```", "Not 10.0624 BTC or 0.06245 BTC."].join("\n");
  assert.deepEqual(readableLines(text)[3], "Up to 0.0624 BTC per trade.");
  assert.deepEqual(typedValueHints(values, text).map((hint) => hint.line), [4]);
  assert.deepEqual(typedValueHints(values, text, new Set([5, 6])), []);
});

test("a value that is only a percentage needs its topic on the line", () => {
  assert.deepEqual(topicWords("BsqFeeDiscount"), ["bsq", "fee", "discount"]);
  const lines = ["A 25% security deposit.", "BSQ gives a 25% discount.", "Fees fall by 25%."].join("\n");
  assert.deepEqual(typedValueHints(values, lines).map((hint) => [hint.line, hint.entries[0].name]), [[2, "BsqFeeDiscount"], [3, "BsqFeeDiscount"]]);
  assert.equal(hintMessage([values.get("MaxTradeSizeBisq1")]), "0.0624 BTC is the shared value MaxTradeSizeBisq1 (About MaxTradeSizeBisq1). If it means that, write {{MaxTradeSizeBisq1}} instead, so it changes when the value does.");
});

test("hints look only at the lines a pull request adds or changes", () => {
  const diff = ["diff --git a/src/content/docs/wiki/a.md b/src/content/docs/wiki/a.md", "--- a/src/content/docs/wiki/a.md", "+++ b/src/content/docs/wiki/a.md", "@@ -3 +3 @@", "-old", "+new", "@@ -10,0 +11,2 @@", "+one", "+two", "+++ /dev/null"].join("\n");
  assert.deepEqual([...addedLines(diff).get("src/content/docs/wiki/a.md")], [3, 11, 12]);
});

test("the review summary shows each sentence with the new value and the old one", () => {
  const before = load(entry("MaxTradeSizeBisq1", "0.0624 BTC") + entry("BsqFeeDiscount", "25%"));
  const after = load(entry("MaxTradeSizeBisq1", "0.07 BTC") + entry("BsqFeeDiscount", "25%") + entry("MinBisqEasyTrade", "6 USD"));
  const changes = changedEntries(before, after);
  assert.deepEqual(changes.map((change) => [change.entry.name, change.before?.value]), [["MaxTradeSizeBisq1", "0.0624 BTC"], ["MinBisqEasyTrade", undefined]]);
  const articles = [{ title: "Account limits", text: "Intro.\n\nSEPA has a maximum trade size of {{MaxTradeSizeBisq1}}, and it requires signing. Other text.\n\n| Day 30 | {{MaxTradeSizeBisq1}} |" }];
  const summary = reviewSummary(changes, after, articles);
  assert.match(summary, /### `\{\{MaxTradeSizeBisq1\}\}`: 0\.0624 BTC → \*\*0\.07 BTC\*\*/);
  assert.match(summary, /- Account limits, line 3: SEPA has a maximum trade size of \*\*0\.07 BTC\*\* \(was 0\.0624 BTC\), and it requires signing\./);
  assert.match(summary, /- Account limits, line 5: Day 30 \| \*\*0\.07 BTC\*\* \(was 0\.0624 BTC\)/);
  assert.match(summary, /### `\{\{MinBisqEasyTrade\}\}` \(new\): \*\*6 USD\*\*\n\nAbout MinBisqEasyTrade\.\n\n- Not used in any article yet\./);
  assert.equal(reviewSummary([], after, articles), "");
  const answer = [{ title: "CelPay", text: "## What is the maximum BTC limit for a CelPay trade? {#limit}\n\n{{MaxTradeSizeBisq1}}." }];
  assert.match(reviewSummary(changes, after, answer), /- CelPay, line 3 \(under “What is the maximum BTC limit for a CelPay trade\?”\): \*\*0\.07 BTC\*\* \(was 0\.0624 BTC\)\./);
});

test("the values page lists each value with its articles, a block's excerpt and old checks", () => {
  const articles = [
    { slug: "b", title: "Bravo", route: "/wiki/b/", text: "{{MaxTradeSizeBisq1}} and {{maxTradeSizeBisq1}}" },
    { slug: "a", title: "Alpha", route: "/wiki/a/", text: "{{Run_with_Java_options|-XX:MaxRAM=4g}}" },
  ];
  const [max, discount, run] = overview(values, articles, new Date("2028-01-01T00:00:00Z"));
  assert.deepEqual([max.places, max.articles.map((article) => [article.title, article.count]), max.longAgo], [2, [["Bravo", 2]], true]);
  assert.deepEqual([discount.places, discount.longAgo], [0, false]);
  assert.equal(run.excerpt, "Fix JAVA_TOOL_OPTIONS=\"…\" starts Bisq.");
  assert.equal(checkedLongAgo("2026-11-30", new Date("2027-11-29T00:00:00Z")), false);
});
