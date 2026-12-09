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
  assert.deepEqual(removedArticles.map((item) => item.slug), ["ubiquitous-law-enforcement", "bisqpro", "cbdc", "fiat", "foss", "howto", "templates-as-macros", "emergency-multisig-payout-tool", "teams"]);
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

test("a removed article's old addresses lead to the page that replaces it", async () => {
  const { removedArticleRoutes } = await import("./lib/removed-article-routes.mjs");
  const routes = removedArticleRoutes(loadIntegration());
  assert.equal(routes.length, removedArticles.length * 2, "the wiki's address and the site's article address");
  const of = (path) => routes.find((route) => route.path === path);
  assert.deepEqual([of("Howto").target, of("wiki/howto").target, of("Howto").removed.label], ["/browse/all/", "/browse/all/", "All articles"]);
  assert.deepEqual([of("Templates_as_macros").target, of("wiki/templates-as-macros").removed.label], ["/shared-values/", "Shared values"]);
  assert.deepEqual([of("Emergency_Multisig_payout_tool").target, of("wiki/emergency-multisig-payout-tool").removed.label], ["/manual-payout/", "Manual payout"]);
  assert.throws(() => removedArticleRoutes([], [{ title: "X", slug: "x", wiki_address: "X", to: { article: "gone" } }]), /leads to a missing article/);
  assert.match(readFileSync("scripts/lib/old-addresses.mjs", "utf8"), /\.\.\.removedArticleRoutes\(articles\)\];/, "their old-link pages");
  assert.match(readFileSync("src/lib/legacy-page.mjs", "utf8"), /removed \? "This page was removed from the wiki\."/);
  assert.match(readFileSync("scripts/lib/saved-wiki-links.mjs", "utf8"), /\.\.\.removedArticleRoutes\(articles\)\]\) add\(entry\.path, entry\);/, "the saved-link box knows them too");
});
