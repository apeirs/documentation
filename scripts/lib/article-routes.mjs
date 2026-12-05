// Where articles are published. Every article's file is src/content/docs/wiki/<slug>.md, and the
// article is published at /<slug>/, at the top of the site like the old wiki's pages
// (bisq.wiki/Zelle). From 18 November to December 2026 articles were published at /wiki/<slug>/;
// those addresses still lead to the article, with any #section (src/pages/[...legacy].astro).
//
// The articles' front matter still says `slug: "wiki/<slug>"` (and the issue form's bot writes it
// that way): the content loader (src/content.config.ts, docsEntryId below) publishes them at
// /<slug>/ and checks that the slug names the file, so the articles themselves did not change.
//
// No imports: build scripts, the Astro config, the content loader and the site's components use it.

/** The folder of the articles, from the repository's root. */
export const ARTICLE_FOLDER = "src/content/docs/wiki/";
/** The folder of the articles inside src/content/docs/, as the content loader sees their paths. */
const IN_DOCS = "wiki/";

/**
 * Top-level names the site uses for itself: pages and folders in src/content/docs/ and public/, and
 * what the build adds (Pagefind's index, the articles' earlier /wiki/ addresses, the 404 page). No
 * article may take one as its slug (scripts/article-routes.test.mjs checks the list is complete).
 */
export const SITE_NAMES = ["404", "browse", "categories", "fonts", "index", "media", "pagefind", "review", "shared-values", "wiki"];

/** An article's address on the site (without the site's base path): /<slug>/. */
export const articleRoute = (slug) => `/${slug}/`;

/** An article's earlier address, /wiki/<slug>/, as an old-link path without slashes: wiki/<slug>. */
export const earlierArticlePath = (slug) => `wiki/${slug}`;

/** The slug in an article's address (/<slug>/), or undefined for any other address. */
export const slugOfRoute = (route) => /^\/([a-z0-9]+(?:-[a-z0-9]+)*)\/$/.exec(route)?.[1];

/** The article's slug of a docs entry ({ filePath } from Astro's content layer), or undefined for any other page. */
export function articleSlugOf(entry) {
  const path = String(entry?.filePath ?? "").replaceAll("\\", "/");
  const match = /(?:^|\/)src\/content\/docs\/wiki\/([^/]+)\.mdx?$/.exec(path);
  return match?.[1];
}

const SLUG_PART = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * The id (and so the address) of a file in src/content/docs/, for Starlight's docsLoader:
 * - an article (wiki/<slug>.md): <slug>. Its front matter's slug, if it has one, must be wiki/<slug>.
 * - any other page: its path without the extension, browse/index.md becoming browse, as Astro's
 *   default does. The path must already be lowercase words with hyphens, so the id is the path.
 * `entry` is the file's path inside src/content/docs/; `data` its front matter.
 */
export function docsEntryId({ entry, data = {} }) {
  const path = String(entry).replaceAll("\\", "/").replace(/\.mdx?$/, "");
  if (path.startsWith(IN_DOCS)) {
    const slug = path.slice(IN_DOCS.length);
    if (!SLUG_PART.test(slug)) throw new Error(`src/content/docs/${entry}: an article's file name must be lowercase words joined by hyphens`);
    if (SITE_NAMES.includes(slug)) throw new Error(`src/content/docs/${entry}: /${slug}/ is the site's own address; give the article another file name`);
    if (data.slug !== undefined && data.slug !== `${IN_DOCS}${slug}`) {
      throw new Error(`src/content/docs/${entry}: its slug is ${JSON.stringify(data.slug)}; an article's slug must name its file, ${JSON.stringify(`${IN_DOCS}${slug}`)}`);
    }
    return slug;
  }
  if (data.slug !== undefined) throw new Error(`src/content/docs/${entry}: only articles may set a slug; a page's address is its path`);
  const parts = path.split("/");
  if (!parts.every((part) => SLUG_PART.test(part))) throw new Error(`src/content/docs/${entry}: name pages in lowercase words joined by hyphens, so the address is the path`);
  return path === "index" ? path : path.replace(/\/index$/, "");
}
