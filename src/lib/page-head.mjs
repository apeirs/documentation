// The title block of a page that is not an article (src/components/PageHead.astro), as the Claude
// Design canvas's Other-Pages board draws it (design and motion review, 2 Dec 2026; STATES.md §8): a
// green kicker in the metadata face above the title, then on topic pages a lede and the topic's line
// drawing beside them. Counts and topics come from the data (scripts/lib/documentation.mjs); the
// kickers are page labels, written as sentences and set in capitals by CSS.

/** The kicker of a page that names no topic or section of its own. */
export const SITE_KICKER = "The Bisq wiki";

/** Kickers of single pages (their ids without the file extension). */
export const PAGE_KICKERS = { review: "Contribute", "shared-values": "Reference", 404: "404" };

/** The topic whose page is the payment methods hub (src/components/PaymentMethodsHub.astro). */
export const HUB_TOPIC = "payments";
/** The payment methods hub's lede: how the page is ordered (it was the page's first line before). */
export const HUB_LEDE = "What applies to every method first, then each method from A to Z.";

/** "1 article", "23 articles". */
export const articles = (count) => `${count} ${count === 1 ? "article" : "articles"}`;

/**
 * The topic a browse page lists: /browse/<topic>/, and the earlier addresses that show the same topic
 * under its name (/browse/payment-methods/, /browse/contributing/). Browse pages match by title, as
 * the site frame does (src/lib/site-frame.mjs).
 */
export function topicOfPage({ id, title, sections }) {
  if (!id.startsWith("browse/")) return undefined;
  return sections.find((section) => section.label === title);
}

/**
 * What the title block shows, or undefined for an article and the home page (they have their own).
 * - id: the page's entry id without its extension ("browse/wallet", "review", "404");
 * - title: its title; sections: the topics; article: whether the page is an article.
 * Returns the kicker, the title (Browse all counts the articles), a lede and a drawing for topic pages
 * (the drawing's name in src/drawings/) with the topic's directory, and whether the block is centred.
 */
export function pageHead({ id, title, sections, article = false }) {
  if (id === "" || id === "index" || article) return undefined;
  const topic = topicOfPage({ id, title, sections });
  if (topic) {
    return {
      kicker: `Topic · ${articles(topic.count)}`,
      title,
      lede: topic.directory === HUB_TOPIC ? HUB_LEDE : `${topic.intro}.`,
      drawing: `topic-${topic.directory}`,
      topic: topic.directory,
    };
  }
  const total = sections.reduce((sum, section) => sum + section.count, 0);
  if (id === "browse/all") return { kicker: SITE_KICKER, title: `All ${articles(total)}` };
  // The 404 page is centred (the Other-Pages board).
  return { kicker: PAGE_KICKERS[id] ?? SITE_KICKER, title, centred: id === "404" };
}
