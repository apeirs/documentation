// What a page shows of a rendered article: src/components/SourceHistory.astro runs
// this on the Markdown processor's HTML (its rendered.html) and puts the result in the
// page. scripts/check-rendered-articles.mjs compares the result with every built
// article page.
//
// The article files hold what readers see: the link, section, template and image repairs
// made during the recovery are written into them. The page only adds a hidden copy of
// each table row for search (scripts/lib/table-search-rows.mjs).
import { addTableRowSummaries } from "./table-search-rows.mjs";

/** The page content for the rendered HTML of a docs page. */
export function articlePageContent(rendered) {
  return addTableRowSummaries(rendered);
}

const count = (html, pattern) => (html.match(pattern) || []).length;

/**
 * What an article's content still shows of the recovery: restored historical templates and
 * the gaps left visible (templates, article links and sections that could not be recovered).
 */
export function recoveryGaps(html) {
  return {
    restoredTemplates: count(html, /<(?:span|div) class="wiki-template-expanded">/g),
    unresolvedTemplates: count(html, /<span class="wiki-template-gap" role="note">/g),
    unresolvedLinks: count(html, /<small>\[unresolved link: /g),
    unresolvedSections: count(html, /<small class="wiki-link-gap">\[section not recovered: /g),
  };
}
