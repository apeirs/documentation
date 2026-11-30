// What a page shows of a rendered article: src/components/SourceHistory.astro runs
// this on the Markdown processor's HTML (its rendered.html) and puts the result in the
// page. scripts/check-rendered-articles.mjs compares the result with every built
// article page.
//
// The article files hold what readers see. The page only adds a hidden copy of each table
// row for search (scripts/lib/table-search-rows.mjs).
import { addTableRowSummaries } from "./table-search-rows.mjs";

/** The page content for the rendered HTML of a docs page. */
export function articlePageContent(rendered) {
  return addTableRowSummaries(rendered);
}
