import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { SITE_NAMES, articleRoute, articleSlugOf, docsEntryId, earlierArticlePath, slugOfRoute } from "./lib/article-routes.mjs";
import { collectGuides, loadIntegration, newArticles } from "./lib/documentation.mjs";
import { docsRoutes, oldAddresses, placeOldAddresses } from "./lib/old-addresses.mjs";

// Articles are published at /<slug>/ and their earlier addresses, /wiki/<slug>/, lead to them
// (scripts/lib/article-routes.mjs, scripts/lib/old-addresses.mjs).

test("an article's file gives its address; other pages keep their path", () => {
  assert.equal(docsEntryId({ entry: "wiki/zelle.md", data: { slug: "wiki/zelle" } }), "zelle");
  assert.equal(docsEntryId({ entry: "wiki/zelle.md" }), "zelle", "the slug line is optional");
  assert.throws(() => docsEntryId({ entry: "wiki/zelle.md", data: { slug: "wiki/other" } }), /an article's slug must name its file/);
  assert.throws(() => docsEntryId({ entry: "wiki/Zelle.md" }), /lowercase words joined by hyphens/);
  assert.throws(() => docsEntryId({ entry: "wiki/review.md" }), /the site's own address/);
  assert.equal(docsEntryId({ entry: "index.mdx" }), "index");
  assert.equal(docsEntryId({ entry: "browse/index.md" }), "browse");
  assert.equal(docsEntryId({ entry: "browse/payment-methods.md" }), "browse/payment-methods");
  assert.equal(docsEntryId({ entry: "shared-values.mdx" }), "shared-values");
  assert.throws(() => docsEntryId({ entry: "zz/teams-shadow.md", data: { slug: "wiki/teams/index" } }), /only articles may set a slug/);
  assert.throws(() => docsEntryId({ entry: "browse/Payments.md" }), /lowercase words/);
  assert.equal(articleSlugOf({ filePath: "src/content/docs/wiki/zelle.md" }), "zelle");
  assert.equal(articleSlugOf({ filePath: "src/content/docs/browse/wallet.md" }), undefined);
  assert.equal(articleSlugOf({}), undefined);
  assert.equal(articleRoute("zelle"), "/zelle/");
  assert.equal(earlierArticlePath("zelle"), "wiki/zelle");
  assert.equal(slugOfRoute("/zelle/"), "zelle");
  assert.equal(slugOfRoute("/wiki/zelle/"), undefined);
});

test("every article is published at /<slug>/, and every page's address is its own", () => {
  for (const guide of collectGuides()) assert.equal(guide.route, articleRoute(guide.slug), guide.title);
  const routes = docsRoutes();
  assert.equal(new Set(routes.map((route) => route.toLowerCase())).size, routes.length, "no two pages share an address, whatever the letter case");
  for (const guide of collectGuides()) assert.ok(routes.includes(guide.route), guide.route);
});

test("the site's own names are every top-level page and folder, and no article takes one", () => {
  const names = new Set(["404", "index", "pagefind", "wiki"]);
  for (const entry of readdirSync("src/content/docs", { withFileTypes: true })) {
    if (entry.name !== "wiki") names.add(entry.name.replace(/\.mdx?$/, ""));
  }
  for (const entry of readdirSync("public", { withFileTypes: true })) if (entry.isDirectory()) names.add(entry.name);
  assert.deepEqual([...names].sort(), [...SITE_NAMES].sort());
  for (const guide of collectGuides()) assert.ok(!SITE_NAMES.includes(guide.slug), guide.slug);
});

test("old addresses: one per article's earlier address, and the wiki's titles that differ from an article's only in letter case are files", () => {
  const articles = loadIntegration();
  const published = [...articles, ...newArticles];
  const routes = oldAddresses({ articles, published });
  const earlier = routes.filter((route) => route.moved);
  assert.deepEqual(earlier.map((route) => route.path).sort(), published.map((article) => `wiki/${article.slug}`).sort());
  assert.ok(earlier.every((route) => route.keepHash && route.target === `/${route.path.slice("wiki/".length)}/`));
  const files = routes.filter((route) => route.file);
  // Zelle, Arbitration, BSQ… (51 on 5 Dec 2026): each leads to the article whose address it matches.
  assert.ok(files.length > 40, String(files.length));
  for (const route of files) assert.equal(route.targetPath, `/${route.path.toLowerCase()}/`, route.path);
  assert.ok(files.some((route) => route.path === "Zelle"));
  // No old address that is a folder shares a page's address in any letter case.
  const pages = new Set(docsRoutes().map((route) => route.replace(/^\/|\/$/g, "").toLowerCase()));
  for (const route of routes.filter((item) => !item.file)) assert.ok(!pages.has(route.path.toLowerCase()), route.path);
});

test("an old address may differ from a page's address only in letter case, and only if it leads there", () => {
  const zelle = { path: "Zelle", targetPath: "/zelle/" };
  assert.deepEqual(placeOldAddresses([zelle, { path: "Last_resort_restore", targetPath: "/last-resort-restore/" }], ["/zelle/", "/last-resort-restore/"]), [{ ...zelle, file: true }, { path: "Last_resort_restore", targetPath: "/last-resort-restore/" }]);
  assert.throws(() => placeOldAddresses([{ path: "Review", targetPath: "/arbitration/" }], ["/review/"]), /only in letter case but leads to \/arbitration\//);
  assert.throws(() => placeOldAddresses([{ path: "review", targetPath: "/review/" }], ["/review/"]), /also a page's address/);
});
