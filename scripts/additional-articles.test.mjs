import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { additionalArticles } from "./lib/additional-articles.mjs";
import { existsSync } from "node:fs";
import { collectGuides, loadIntegration, newArticles, removedArticles, sections } from "./lib/documentation.mjs";

test("original articles, additions and new articles appear once in navigation and discovery", () => {
  const original = JSON.parse(readFileSync("src/data/wiki-articles.json", "utf8")).items;
  const all = loadIntegration();
  const removedFromSnapshot = removedArticles.filter((item) => item.source === "snapshot").length;
  assert.equal(original.length + removedFromSnapshot, 209, "the snapshot's 209 articles: served or removed");
  assert.equal(all.length, original.length + additionalArticles.length);
  assert.equal(new Set(all.map((item) => item.route)).size, all.length);
  // New articles have no wiki record: in navigation, not in the recovered articles.
  assert.equal(collectGuides().length, all.length + newArticles.length);
  assert.equal(sections.reduce((sum, group) => sum + group.count, 0), all.length + newArticles.length);
  for (const item of original) assert.equal(all.find((a) => a.title === item.title).route, item.route);
  for (const item of [...additionalArticles, ...newArticles]) assert.equal(collectGuides().filter((guide) => guide.slug === item.slug).length, 1);
  for (const item of newArticles) assert.equal(all.some((article) => article.slug === item.slug), false);
});

test("removed articles (#259): off the site, with a page their addresses lead to", () => {
  assert.deepEqual(removedArticles.map((item) => item.slug), ["ubiquitous-law-enforcement", "bisqpro", "cbdc", "fiat", "foss", "howto", "templates-as-macros", "emergency-multisig-payout-tool"]);
  const served = new Set(collectGuides().map((guide) => guide.slug));
  for (const item of removedArticles) {
    assert.ok(["snapshot", "older copy"].includes(item.source), item.slug);
    assert.equal(served.has(item.slug), false, `${item.slug} is not served`);
    assert.equal(existsSync(`src/content/docs/wiki/${item.slug}.md`), false, `${item.slug} has no article file`);
    const { article, page } = item.to;
    assert.ok(Boolean(article) !== Boolean(page), `${item.slug} leads to one article or one page`);
    if (article) assert.ok(served.has(article), `${item.slug} leads to a served article`);
    if (page) assert.match(page, /^\/[a-z0-9/-]*\/$/, `${item.slug} leads to a page of the site`);
  }
});
