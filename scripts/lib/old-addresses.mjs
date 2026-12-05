// Every old address the site answers, in one list: the wiki's titles (/Last_resort_restore) with
// their aliases, the Teams category, the articles' earlier addresses (/wiki/<slug>/), and both old
// addresses of removed articles (src/data/removed-articles.json). Each gets a
// page of its own that sends the reader on (src/pages/[...legacy].astro), and the saved-link box
// looks them up (scripts/lib/saved-wiki-links.mjs). The build checks use the same list.
//
// Where an old address differs from a page's address only in letter case (the wiki's /Zelle and the
// article at /zelle/), its page is a file, Zelle.html, instead of a folder, Zelle/index.html: a disk
// that ignores letter case (macOS) cannot hold the folders Zelle/ and zelle/ side by side, and the
// article would lose its page. GitHub Pages serves Zelle.html at /Zelle, the address the wiki used
// (src/pages/[...oldTitle].html.ts); the 404 page sends /Zelle/ there (src/pages/404.astro).
import { readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { docsEntryId } from "./article-routes.mjs";
import { buildEarlierArticleRoutes, buildPublicLegacyRoutes } from "./legacy-routes.mjs";
import { recoveredCategoryRoutes } from "./recovered-categories.mjs";
import { buildRecoveredAliasRoutes } from "./recovered-link-aliases.mjs";
import { removedArticleRoutes } from "./removed-article-routes.mjs";

const trimmed = (route) => route.replace(/^\/+|\/+$/g, "");

/** The addresses of the pages in src/content/docs/ ("/", "/browse/", "/zelle/"…), as the content loader gives them. */
export function docsRoutes(root = "src/content/docs") {
  const files = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? files(join(dir, entry.name)) : [join(dir, entry.name)]));
  return files(root).filter((file) => /\.mdx?$/.test(file)).map((file) => {
    const id = docsEntryId({ entry: relative(root, file) });
    return id === "index" ? "/" : `/${id}/`;
  });
}

/**
 * Mark the old addresses that differ from a page's address only in letter case as files ({ file: true }).
 * Such an address must lead to that page; an old address equal to a page's address is a mistake.
 */
export function placeOldAddresses(routes, pageRoutes) {
  const pages = new Map(pageRoutes.map((route) => [trimmed(route).toLowerCase(), route]));
  return routes.map((route) => {
    const page = pages.get(route.path.toLowerCase());
    if (!page) return route;
    if (trimmed(page) === route.path) throw new Error(`The old address /${route.path}/ is also a page's address`);
    if (route.targetPath !== page) throw new Error(`The old address /${route.path} differs from the page ${page} only in letter case but leads to ${route.targetPath}`);
    return { ...route, file: true };
  });
}

/**
 * Every old address with its destination ({ path, title, target, targetPath, fragments, anchors… },
 * and file: true where its page is a file).
 * - articles: the restored articles (scripts/lib/documentation.mjs loadIntegration());
 * - published: every published article, restored and new ({ slug, title, route }), for /wiki/<slug>/;
 * - headings: Map of a page's address to its headings, to match saved #sections;
 * - pageRoutes: the addresses of the site's pages (docsRoutes()).
 */
export function oldAddresses({ articles, published = articles, headings = new Map(), pageRoutes = docsRoutes() }) {
  const legacy = buildPublicLegacyRoutes(articles, headings);
  const routes = [...legacy, ...buildRecoveredAliasRoutes(articles, legacy), ...recoveredCategoryRoutes(), ...buildEarlierArticleRoutes(published), ...removedArticleRoutes(articles)];
  const paths = new Set();
  for (const route of routes) {
    if (paths.has(route.path)) throw new Error(`Duplicate old address: ${route.path}`);
    paths.add(route.path);
  }
  return placeOldAddresses(routes, pageRoutes);
}
