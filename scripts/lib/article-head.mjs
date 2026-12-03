// The lines around an article's title (src/components/PageTitle.astro), as the design canvas's
// Title-Row board draws them: the kicker above the title names the article's topic and links to the
// topic's page; the meta row below the title row says how many sections the article has and where
// its text comes from. Both are set in mono capitals by CSS; the text itself stays in sentence case,
// so screen readers and copied text read it normally. Only claims the site's data backs: a part the
// article has no data for is left out.

/**
 * The kicker: the article's topic (its sidebar group) linking to the topic's page, or, for an
 * article without a topic, the wiki itself linking to All articles. Returns { text, href }.
 */
export function articleKicker({ topic, topicHref, allHref }) {
  return topic ? { text: topic, href: topicHref } : { text: "The Bisq wiki", href: allHref };
}

/**
 * The meta row. sections: how many sections are numbered (scripts/lib/section-numbers.mjs).
 * A restored article was originally on the Bisq wiki (src/data/wiki-articles.json and the
 * additional historical sources). An article written for this site (src/data/new-articles.json)
 * names the year it was added and that a documentation reviewer approved it: every change to
 * src/content/docs/wiki/ needs a documentation reviewer's approval (the main branch's ruleset,
 * CODEOWNERS and CONTRIBUTING.md). Returns the parts as strings.
 */
export function articleFacts({ sections = 0, original = false, added } = {}) {
  return [
    ...(sections ? [`${sections} section${sections === 1 ? "" : "s"}`] : []),
    ...(original ? ["Originally on the Bisq wiki"] : []),
    ...(added ? [`Written ${added.slice(0, 4)}`, "Reviewed by a documentation reviewer"] : []),
  ];
}
