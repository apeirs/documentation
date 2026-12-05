// Section numbers on articles: "01", "02"… before each section heading (h2) and before its entry
// in the contents rail, drawn by CSS counters (src/styles/custom.css). When the article opens with
// text before its first heading, that text is section 01, "Overview": the contents list already
// names it so (Starlight's first entry), and src/components/SourceHistory.astro shows an Overview
// heading above it. src/components/TwoColumnContent.astro marks the page when its sections are
// numbered, and src/components/PageTitle.astro counts them in the title's meta row.

import { articleSlugOf } from "./article-routes.mjs";

/**
 * Whether an article's Markdown body has text before its first heading: its opening, which the
 * contents list calls Overview. Only the article container counts (the wiki's own contents box
 * before it does not); tags, comments and empty legacy anchors are not text.
 */
export function hasOverview(body = "") {
  const container = body.indexOf('class="wiki-recovered-article"');
  let opening = container === -1 ? body : body.slice(body.indexOf(">", container) + 1);
  const heading = opening.search(/^#{1,6} |<h[1-6][\s>]/m);
  if (heading !== -1) opening = opening.slice(0, heading);
  return /[\p{L}\p{N}]/u.test(opening.replace(/<!--[\s\S]*?-->/g, "").replace(/<[^>]*>|&#?\w+;/g, ""));
}

/**
 * How an article's sections are numbered. The contents list's top entries are Overview, then the
 * h2 sections; they are numbered when there are two or more of them and no deeper heading comes
 * before the first h2, so a number means the same section in the article and in the list.
 * Overview takes 01 only when the article has an opening to put under it and no section of its own
 * called Overview (two Overview headings would read as a mistake); otherwise the list's Overview
 * entry (the title) has no number and the first h2 is 01.
 * headings: [{ depth, text }] in page order (Starlight's route headings); opening: hasOverview(body).
 * Returns { numbered, overview, count }: count is the number of numbered sections.
 */
export function sectionNumbering(headings, opening) {
  const overview = opening && !headings.some((heading) => heading.depth === 2 && /^overview$/i.test(String(heading.text ?? "").trim()));
  const levels = headings.map((heading) => heading.depth).filter((depth) => depth >= 2);
  const count = (overview ? 1 : 0) + levels.filter((depth) => depth === 2).length;
  const numbered = count >= 2 && levels[0] === 2;
  return numbered ? { numbered, overview, count } : { numbered: false, overview: false, count: 0 };
}

/** The id of the Overview heading above an article's opening; no article heading uses it (a test checks). */
export const OVERVIEW_ID = "article-overview";

/** The numbering of a page from its Starlight route data; only articles are numbered. */
export function routeSectionNumbering({ entry, headings }) {
  if (!articleSlugOf(entry)) return { numbered: false, overview: false, count: 0 };
  return sectionNumbering(headings, hasOverview(entry.body));
}
