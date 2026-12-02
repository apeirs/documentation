// Lists of articles by topic for the pages people scan (design and motion review, 2 Dec 2026; the
// Other-Pages board): Browse all (src/components/ArticleDirectory.astro) and each topic's page
// (src/components/TopicArticles.astro), which shows the whole topic now that an article's rail lists
// only the articles around it. Both list a topic in its parts, as the navigation data has them
// (src/data/article-groups.json, through scripts/lib/documentation.mjs).
import { collectGuides, loadIntegration, newArticles } from "../../scripts/lib/documentation.mjs";
import { productEvidence } from "../../scripts/lib/product-evidence.mjs";

/** A topic's page gets a filter field when the topic has more articles than this (STATES.md §6). */
export const FILTER_FROM = 20;

/** Every article, by title, with the products it names (scripts/lib/product-evidence.mjs). */
export function articlesWithProducts() {
  // Recovered articles and articles written after the recovery both carry a title and headings.
  const sources = new Map([...loadIntegration(), ...newArticles].map((article) => [article.slug, article]));
  return collectGuides().map((article) => ({ ...article, products: sources.has(article.slug) ? productEvidence(sources.get(article.slug)) : [] }));
}

/**
 * A topic's articles in its parts: [{ label, articles }], each part's articles by title. A topic
 * without parts is one part without a label. `articles` are collectGuides()' (or
 * articlesWithProducts()'): each has its topic (directory) and part (subgroup).
 */
export function topicParts(section, articles) {
  const own = articles.filter((article) => article.directory === section.directory);
  return (section.subgroups ?? [{ label: "" }]).map((subgroup) => ({
    label: subgroup.label ?? "",
    articles: own.filter((article) => !subgroup.label || article.subgroup === subgroup.label),
  }));
}

/** The letter a title starts with, A to Z (accents dropped), or "" for any other first character. */
export function letterOf(title) {
  const letter = title.normalize("NFKD").charAt(0).toUpperCase();
  return /^[A-Z]$/.test(letter) ? letter : "";
}

/** The letters some title starts with, A to Z. */
export const lettersOf = (titles) => [...new Set(titles.map(letterOf).filter(Boolean))].sort();
