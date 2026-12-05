import { earlierArticlePath } from "./article-routes.mjs";
import { removedArticles } from "./documentation.mjs";

/**
 * The old addresses of the articles taken off the site (src/data/removed-articles.json): the wiki's own
 * title address (bisq.wiki/<wiki_address>) and the address the site published it at (/wiki/<slug>/). Each leads
 * to the article or page that replaces it, without a section: the removed page's sections are gone.
 * Entries have the shape of the other old-address routes (scripts/lib/legacy-routes.mjs), plus
 * `removed` with the destination's name for the page's button (src/lib/legacy-page.mjs).
 */
export function removedArticleRoutes(articles, records = removedArticles) {
  return records.flatMap((item) => {
    const article = item.to.article ? articles.find((other) => other.slug === item.to.article) : undefined;
    if (item.to.article && !article) throw new Error(`Removed article "${item.title}" leads to a missing article: ${item.to.article}`);
    const target = article ? article.route : item.to.page;
    const entry = { title: item.title, sourceSlug: item.slug, target, targetPath: target, targetFragment: "", fragments: {}, anchors: [], mappings: [], removed: { label: article ? article.title : item.to.label } };
    return [{ ...entry, path: item.wiki_address }, { ...entry, path: earlierArticlePath(item.slug) }];
  });
}
