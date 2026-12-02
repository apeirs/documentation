import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { codeDepthChange, invocationsIn, loadSharedValues, normalizeName, renderInvocation, replaceInHtml } from "../src/markdown/shared-values.mjs";
import { renderArticle } from "./lib/render-markdown.mjs";

const values = loadSharedValues();

test("names compare as the wiki compared them", () => {
  assert.equal(normalizeName("Wallet_derivation_paths"), "Wallet derivation paths");
  assert.equal(normalizeName("maxTradeSizeBisq1"), "MaxTradeSizeBisq1");
  assert.equal(normalizeName("  Run with   Java_options "), "Run with Java options");
});

test("every entry is complete and its parameters match its file", () => {
  assert.ok(values.size >= 14);
  for (const entry of values.values()) {
    assert.ok(entry.description.trim(), entry.name);
    if (entry.value === undefined) {
      const used = new Set([...entry.html.matchAll(/\{\{\{(\d+)\}\}\}/g)].map((match) => match[1]));
      assert.equal(used.size, entry.parameters.length, entry.name);
    }
  }
});

test("values, inline and block entries and parameters render; mistakes are refused", () => {
  assert.equal(renderInvocation(values, "MaxTradeSizeBisq1", ""), '<span class="wiki-template-expanded">0.0624 BTC</span>');
  assert.match(renderInvocation(values, "Wallet_date_explainer", ""), /^<span class="wiki-template-expanded">The date is not strictly required/);
  const block = renderInvocation(values, "Run_with_command_line_options", "|[OPTIONS]");
  assert.match(block, /^<div class="wiki-template-expanded">/);
  assert.match(block, /<code>\/opt\/bisq\/bin\/Bisq \[OPTIONS\]<\/code>/);
  assert.match(renderInvocation(values, "Run with Java options", "|-XX:<x>|Lower the ceiling"), /JAVA_TOOL_OPTIONS="-XX:&lt;x&gt;"/);
  assert.throws(() => renderInvocation(values, "NoSuchValue", ""), /is not a shared value/);
  assert.throws(() => renderInvocation(values, "MaxTradeSizeBisq1", "|extra"), /takes no parameters/);
  assert.throws(() => renderInvocation(values, "Run with Java options", "|only one"), /needs 2 parameter/);
});

test("double braces inside code stay as they are", () => {
  const replace = (name) => `[${name}]`;
  assert.equal(replaceInHtml("<p>{{A}} <code>{{B}}</code> <pre><code>{{C}}</code></pre> {{D}}</p>", replace), "<p>[A] <code>{{B}}</code> <pre><code>{{C}}</code></pre> [D]</p>");
  assert.equal(replaceInHtml('<img alt="{{A}} to {{B}}" src="x.png"><figcaption>{{A}}</figcaption>', replace), '<img alt="{{A}} to {{B}}" src="x.png"><figcaption>[A]</figcaption>');
  assert.equal(codeDepthChange('<code class="x">'), 1);
  assert.equal(codeDepthChange("</code>"), -1);
  const markdown = "A {{One}}.\n\n`{{Two}}` and <code>{{Three}}</code>\n\n```\n{{Four}}\n```\n\n<pre><code>{{Five}}\n{{Six}}</code></pre>\n\n| {{Seven|x}} |";
  assert.deepEqual(invocationsIn(markdown).map((item) => item.name), ["One", "Seven"]);
  assert.deepEqual(invocationsIn('<img alt="{{Eight}}"> {{Nine}}').map((item) => item.name), ["Nine"]);
});

test("an article shows the value in text, tables and HTML, and code keeps the braces", async () => {
  const path = "src/content/docs/wiki/shared-values-test.md";
  const html = await renderArticle([
    "Up to {{MaxTradeSizeBisq1}} per trade, written `{{MaxTradeSizeBisq1}}` or <code>{{MaxTradeSizeBisq1}}</code>.",
    "",
    "| Limit |",
    "| --- |",
    "| {{MaxTradeSizeUnsigned}} |",
    "",
    "<p>Raw: {{MaxBisqEasyTrade}} <code>{{MaxBisqEasyTrade}}</code></p>",
  ].join("\n"), path);
  assert.match(html, /Up to <span class="wiki-template-expanded">0\.0624 BTC<\/span> per trade/);
  assert.match(html, /<code[^>]*>\{\{MaxTradeSizeBisq1\}\}<\/code> or <code>\{\{MaxTradeSizeBisq1\}\}<\/code>/);
  assert.match(html, /<td><span class="wiki-template-expanded">0\.002 BTC<\/span><\/td>/);
  assert.match(html, /Raw: <span class="wiki-template-expanded">600 USD<\/span> <code>\{\{MaxBisqEasyTrade\}\}<\/code>/);
  await assert.rejects(renderArticle("Unknown {{NoSuchValue}}.", path), /NoSuchValue/);
});

test("block values get heading links like the article's own headings", async () => {
  const html = await renderArticle("<p>Before.</p>\n{{Run_with_Java_options|-XX:MaxRAM=4g|Lower the ceiling}}\n", "src/content/docs/wiki/shared-values-test.md");
  assert.match(html, /<div class="wiki-template-expanded"><div class="sl-heading-wrapper level-h2"><h2 id="tpl-472-1">/);
});

test("every article names only listed values, and every value is used", () => {
  const used = new Set();
  for (const file of readdirSync("src/content/docs/wiki").filter((name) => name.endsWith(".md"))) {
    for (const { name, parameters } of invocationsIn(readFileSync(`src/content/docs/wiki/${file}`, "utf8"))) {
      renderInvocation(values, name, parameters);
      used.add(normalizeName(name));
    }
  }
  assert.deepEqual([...values.keys()].filter((key) => !used.has(key)), []);
});
