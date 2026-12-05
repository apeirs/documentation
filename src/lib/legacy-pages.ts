// The old-link pages' routes and their HTML, shared by the two page routes: src/pages/[...legacy].astro
// writes an old address's page as a folder (Last_resort_restore/index.html, wiki/zelle/index.html),
// src/pages/[...oldTitle].html.ts as a file where the address differs from an article's only in
// letter case (Zelle.html; scripts/lib/old-addresses.mjs says why).
import { getCollection, render } from "astro:content";
import { loadIntegration, newArticles } from "../../scripts/lib/documentation.mjs";
import { oldAddresses } from "../../scripts/lib/old-addresses.mjs";
import { validateRecoveredAliases } from "../../scripts/lib/recovered-link-aliases.mjs";
import { legacyDocument, themeTokenCss, titleSections } from "./legacy-page.mjs";
import siteCss from "../styles/custom.css?raw";
import pageCss from "../styles/legacy-page.css?raw";
import logo from "../assets/bisq-logo.svg?url";
import plex300 from "../assets/fonts/ibm-plex-sans-300.woff2?url";
import plex400 from "../assets/fonts/ibm-plex-sans-regular.woff2?url";
import plex500 from "../assets/fonts/ibm-plex-sans-500.woff2?url";
import plex600 from "../assets/fonts/ibm-plex-sans-600.woff2?url";

type Page = { title: string; sections: { ids: string[]; href: string; label: string }[] };
type OldAddress = { path: string; title: string; file?: boolean; [key: string]: unknown };

const fonts: Record<string, string> = {
  "ibm-plex-sans-300.woff2": plex300,
  "ibm-plex-sans-regular.woff2": plex400,
  "ibm-plex-sans-500.woff2": plex500,
  "ibm-plex-sans-600.woff2": plex600,
};
// src/styles/legacy-page.css names its fonts by their files; the build gives them their addresses.
const css = pageCss.replace(/url\("\.\.\/assets\/fonts\/([^"]+)"\)/g, (_, file: string) => {
  if (!fonts[file]) throw new Error(`src/styles/legacy-page.css uses ${file}, which src/lib/legacy-pages.ts does not load`);
  return `url("${fonts[file]}")`;
});
const tokens = themeTokenCss(siteCss);

let all: Promise<{ route: OldAddress; page: Page }[]> | undefined;

/** Every old address with what its page shows, worked out once per build. */
function oldAddressPages() {
  all ??= (async () => {
    const docs = await getCollection("docs");
    // Each page's headings by its address, to match an old #section to the heading it now has.
    const headings = new Map(await Promise.all(docs.map(async (entry) => {
      const id = entry.id.replace(/\.(md|mdx)$/, "").replace(/(?:^|\/)index$/, "");
      return [id ? `/${id}/` : "/", (await render(entry)).headings] as const;
    })));
    const articles = loadIntegration();
    validateRecoveredAliases();
    const routes: OldAddress[] = oldAddresses({ articles, published: [...articles, ...newArticles], headings, pageRoutes: [...headings.keys()] });
    // What the page shows: the old title with each saved section once, named by the heading it leads to.
    return routes.map((route) => ({ route, page: { title: route.title, sections: titleSections(route, headings) } }));
  })();
  return all;
}

/** getStaticPaths() for the old-link pages written as files (file: true) or as folders. */
export async function oldAddressPaths({ param, file }: { param: string; file: boolean }) {
  return (await oldAddressPages())
    .filter(({ route }) => Boolean(route.file) === file)
    .map((props) => ({ params: { [param]: props.route.path }, props }));
}

/** The page of one old address (props from oldAddressPaths()). */
export function oldAddressHtml({ route, page }: { route: OldAddress; page: Page }, site?: URL) {
  return legacyDocument({ route, page, base: import.meta.env.BASE_URL.replace(/\/$/, ""), site, logo, css, tokens });
}
