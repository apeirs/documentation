import { defineRouteMiddleware } from "@astrojs/starlight/route-data";
import articles from "./data/wiki-articles.json";
import additional from "./data/wiki-articles-historical.json";
import { articleDescription } from "../scripts/lib/article-description.mjs";
import { articleSlugOf } from "../scripts/lib/article-routes.mjs";

type TocItem = { depth: number; slug: string; text: string; children: TocItem[] };
const originals = new Map([...articles.items, ...additional.items].map((article) => [article.slug, article]));

export const onRequest = defineRouteMiddleware(({ locals }) => {
  const route = locals.starlightRoute;
  const { entry } = route;
  const id = entry.id.replace(/\.(md|mdx)$/, "");
  const slug = articleSlugOf(entry);
  // All originals remain searchable; directories and provenance would duplicate results.
  if (id.startsWith("browse/") || ["browse", "review", "shared-values", "categories/teams"].includes(id)) {
    entry.data.pagefind = false;
  }
  // Only articles have the topic rail (the design canvas's Other-Pages board, STATES.md §8). Every
  // other page has no sidebar, as with Starlight's splash template, and src/styles/pages.css lays it
  // out: without a contents list full width like the home page (browse pages, Shared values, 404),
  // with one in the article's reading frame (Contribute). The header brings the phone menu.
  if (!slug) route.hasSidebar = false;
  // The header shows the Bisq logo next to the site title "Documentation"; a browser tab or a link
  // preview has no logo, so there every page names Bisq: "<page> | Bisq documentation".
  for (const item of route.head) {
    if (item.tag === "title" && typeof item.content === "string") item.content = item.content.replace(/ \| Documentation$/, " | Bisq documentation");
    if (item.tag === "meta" && item.attrs?.property === "og:site_name") item.attrs.content = "Bisq documentation";
  }
  // The home page's heading (the title in src/content/docs/index.mdx stays as it is).
  // Pending confirmation of the wording by the design review.
  if (id === "" || id === "index") {
    entry.data.title = "What do you need help with?";
    // No sidebar, as with Starlight's splash template: the home page lays out every topic itself, as
    // on the design canvas's Home board (src/components/DocsHome.astro). Set here rather than as
    // `template: splash` in index.mdx, so docs entries keep their short list of front-matter fields
    // (scripts/lib/built-pages.mjs).
    route.hasSidebar = false;
    // Starlight has already built the <title> and Open Graph title from the old one.
    for (const item of route.head) {
      // The site title is just "Documentation", so the home page's tab and link previews name Bisq.
      if (item.tag === "title") item.content = "What do you need help with? | Bisq documentation";
      if (item.tag === "meta" && item.attrs?.property === "og:title") item.attrs.content = "Bisq documentation: What do you need help with?";
    }
  }
  const article = slug ? originals.get(slug) : undefined;
  if (!article) return;
  // A description for search engines and link previews: the article's first sentence, at most
  // 155 characters, taken from the article at build time (scripts/lib/article-description.mjs).
  // Articles that already set one (the additional historical sources) keep theirs.
  if (!entry.data.description) {
    const description = articleDescription(entry.body ?? "");
    if (description) {
      entry.data.description = description;
      route.head.push({ tag: "meta", attrs: { name: "description", content: description } }, { tag: "meta", attrs: { property: "og:description", content: description } });
    }
  }
  // Every article gets a contents list, even without headings, so Starlight always reserves
  // the right rail and the reading column starts at the same place on every article.
  // src/components/TableOfContents.astro and MobileTableOfContents.astro list only headings.
  const items: TocItem[] = [{ depth: 2, slug: "_top", text: locals.t("tableOfContents.overview"), children: [] }];
  const parents: TocItem[] = [];
  for (const heading of article.headings) {
    const item: TocItem = { depth: heading.html_level, slug: heading.anchor, text: heading.text, children: [] };
    while (parents.length && parents[parents.length - 1].depth >= item.depth) parents.pop();
    (parents.at(-1)?.children ?? items).push(item);
    parents.push(item);
  }
  route.headings = article.headings.map((heading) => ({ depth: heading.html_level, slug: heading.anchor, text: heading.text }));
  route.toc = { minHeadingLevel: 2, maxHeadingLevel: 5, items };
});
