import { readFileSync } from "node:fs";
import { additionalArticles } from "./additional-articles.mjs";
import { newArticlesManifest, verifyNewArticles } from "./new-articles.mjs";
import { articleRoute } from "./article-routes.mjs";

const navigation = JSON.parse(readFileSync("src/data/article-groups.json", "utf8"));
const expectedGroupCounts = [10, 29, 45, 22, 14, 13, 13, 20, 32, 3];

/** Articles taken off the site after the restoration, and where their addresses lead (src/data/removed-articles.json). */
export const removedArticles = JSON.parse(readFileSync("src/data/removed-articles.json", "utf8")).items;
/** The 18 October 2026 snapshot had 209 articles; the site serves those not removed since. */
const ORIGINAL_ARTICLES = 209 - removedArticles.filter((article) => article.source === "snapshot").length;

// The approved handoff lists are authoritative; no product classification is inferred.
export const sections = navigation.groups.map((group, index) => {
  const articles = group.subgroups
    ? group.subgroups.flatMap((subgroup) => subgroup.articles)
    : group.articles;
  if (group.count !== expectedGroupCounts[index] || articles.length !== group.count) {
    throw new Error(`Unexpected navigation count for ${group.id}.`);
  }
  return { ...group, directory: group.id, intro: group.blurb, articles };
});
if (sections.length !== expectedGroupCounts.length) throw new Error("Expected ten navigation groups.");

// Keep the approved original groups intact, then add the separately preserved
// historical sources to the appropriate existing task group.
for (const article of additionalArticles) {
  const section = sections.find((group) => group.directory === article.directory);
  if (!section || section.subgroups) throw new Error(`Invalid additional article placement: ${article.title}`);
  if (sections.some((group) => group.articles.some((item) => item.title === article.title || item.route === article.route))) throw new Error(`Duplicate additional article: ${article.title}`);
  section.articles.push({ title: article.title, route: article.route });
  section.count += 1;
}

// Articles written after the recovery (src/data/new-articles.json) follow, at the end of their
// section. They have no source records, so loadIntegration() leaves them out.
const recoveredSlugs = new Set([...JSON.parse(readFileSync("src/data/wiki-articles.json", "utf8")).items, ...additionalArticles].map((article) => article.slug));
export const newArticles = verifyNewArticles(newArticlesManifest.items, { recoveredSlugs, sections });
for (const article of newArticles) {
  const section = sections.find((group) => group.directory === article.directory);
  if (sections.some((group) => group.articles.some((item) => item.title === article.title || item.route === article.route))) throw new Error(`Duplicate new article: ${article.title}`);
  section.articles.push({ title: article.title, route: article.route });
  section.count += 1;
}

const placementByTitle = new Map();
for (const section of sections) {
  const subgroups = section.subgroups || [{ articles: section.articles }];
  let navigationOrder = 0;
  for (const subgroup of subgroups) {
    for (const article of subgroup.articles) {
      if (placementByTitle.has(article.title)) throw new Error(`Duplicate navigation title: ${article.title}`);
      placementByTitle.set(article.title, {
        route: article.route,
        directory: section.directory,
        subgroup: subgroup.label,
        navigationOrder: navigationOrder++,
      });
    }
  }
}
if (placementByTitle.size !== ORIGINAL_ARTICLES + additionalArticles.length + newArticles.length) throw new Error("Expected all original, additional and new navigation titles exactly once.");

/** Load original and separately verified additional article metadata. */
export function loadIntegration() {
  const articles = JSON.parse(readFileSync("src/data/wiki-articles.json", "utf8")).items;
  if (articles.length !== ORIGINAL_ARTICLES || new Set(articles.map((a) => a.slug)).size !== ORIGINAL_ARTICLES) throw new Error(`Expected the ${ORIGINAL_ARTICLES} original wiki articles not removed since.`);
  const served = new Set([...articles, ...additionalArticles].map((article) => article.slug));
  for (const article of removedArticles) if (served.has(article.slug)) throw new Error(`A removed article is still listed: ${article.title}`);
  return [...articles, ...additionalArticles].map((article) => {
    if (article.route !== articleRoute(article.slug)) throw new Error(`Unexpected original route: ${article.title}`);
    const fragment_map = {};
    for (const heading of article.headings || []) {
      for (const id of [heading.legacy_id, heading.anchor, heading.explicit_source_id].filter(Boolean)) fragment_map[id] = heading.anchor;
    }
    const rendered = article.explicit_anchors?.length ? readFileSync(`src/content/docs/wiki/${article.slug}.md`, "utf8") : "";
    const rendered_explicit_anchors = (article.explicit_anchors || []).filter((value) => {
      const id = typeof value === "string" ? value : value.id;
      const escaped = id.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
      return rendered.includes(`id="${escaped}"`);
    });
    return { ...article, source_slug: article.slug, target: article.route, fragment_map, rendered_explicit_anchors };
  });
}

/**
 * Join preserved article metadata to the approved task navigation, then sort by
 * title. Reject missing placements or changed routes instead of silently hiding
 * an article. Navigation order is retained separately for sidebar rendering.
 */
export function collectGuides() {
  const articles = [...loadIntegration(), ...newArticles];
  const guides = articles.map((article) => {
    const placement = placementByTitle.get(article.title);
    if (!placement || placement.route !== article.route) {
      throw new Error(`Navigation title or route differs from source metadata: ${article.title}`);
    }
    return {
      title: article.title,
      route: article.route,
      directory: placement.directory,
      topics: [placement.directory],
      subgroup: placement.subgroup,
      navigationOrder: placement.navigationOrder,
      file: `src/content/docs/wiki/${article.slug}.md`,
      slug: article.slug,
    };
  });
  return guides.sort((a, b) => a.title.localeCompare(b.title, "en", { numeric: true, sensitivity: "base" }));
}
