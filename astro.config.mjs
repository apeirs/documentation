import { fileURLToPath } from "node:url";
import { defineConfig } from "astro/config";
import starlight from "@astrojs/starlight";
import { slugOfRoute as slugOf } from "./scripts/lib/article-routes.mjs";
import { collectGuides, sections } from "./scripts/lib/documentation.mjs";
import { wikiMarkdown } from "./src/markdown/wiki-markdown.mjs";
import navigation from "./src/data/navigation.json" with { type: "json" };

// Set these only when the final GitHub Pages destination is known.
const site = process.env.DOCS_SITE || undefined;
const base = process.env.DOCS_BASE || "/";
const guides = collectGuides();
// Display-only sidebar changes from src/data/navigation.json: language versions after the first
// leave the list (each page links them), and near-duplicate pages fold into one group.
const switchOnly = new Set(navigation.languageVersions.flatMap((group) => group.pages.slice(1).map((page) => page.slug)));
const sidebarItems = (articles) => articles.flatMap((article) => {
  const slug = slugOf(article.route);
  if (switchOnly.has(slug)) return [];
  const fold = navigation.folded.find((group) => group.slugs.includes(slug));
  if (!fold) return [{ label: article.title, link: article.route }];
  if (fold.slugs[0] !== slug) return [];
  const pages = fold.slugs.map((item) => articles.find((other) => slugOf(other.route) === item) ?? guides.find((guide) => guide.slug === item));
  return [{ label: fold.label, badge: { text: fold.badge, variant: "default" }, collapsed: true, items: pages.map((page) => ({ label: page.title, link: page.route })) }];
});
// GitHub sets GITHUB_REPOSITORY in Actions, so the header link follows a repository transfer.
const repository = process.env.DOCS_REPOSITORY || process.env.GITHUB_REPOSITORY || "bisq-network/documentation";

export default defineConfig({
  site,
  base,
  vite: {
    resolve: {
      // Starlight's search loads @pagefind/default-ui when the page is idle; this stand-in loads it
      // only when someone starts to search (src/scripts/pagefind-ui-on-open.ts). Only the bare
      // package name is replaced, so the stand-in can still import the real file.
      alias: [{ find: /^@pagefind\/default-ui$/, replacement: fileURLToPath(new URL("./src/scripts/pagefind-ui-on-open.ts", import.meta.url)) }],
    },
    // Vite wraps each import() in a small preload helper. Starlight's search script, which every page
    // loads, holds it. When a second page script fetches code on demand (the payment methods filter
    // fetches GSAP through src/scripts/motion.ts), the bundler would move the helper into a file of its
    // own that every page then loads too (0.2 KB gzipped more). This group keeps it in the search script,
    // and the other scripts import it from there. If either pattern stops matching, the helper moves
    // again and design-check's "script before search" budgets fail.
    environments: {
      client: {
        build: {
          rolldownOptions: {
            output: {
              codeSplitting: {
                groups: [{ name: "search", test: /^\0vite\/preload-helper\.js$|[\\/]@astrojs[\\/]starlight[\\/]dist[\\/]components[\\/]Search\.astro\?astro&type=script/ }],
              },
            },
          },
        },
      },
    },
  },
  integrations: [
    starlight({
      // src/pages/404.astro is the 404 page; stop Starlight registering a second /404 route.
      disable404Route: true,
      title: "Documentation",
      favicon: "/favicon.ico",
      logo: { src: "./src/assets/bisq-logo.svg", alt: "Bisq" },
      customCss: ["./src/styles/custom.css", "./src/styles/article.css", "./src/styles/home-nav.css", "./src/styles/contribute.css", "./src/styles/search.css", "./src/styles/pages.css", "./src/styles/frame.css"],
      routeMiddleware: "./src/route-data.ts",
      components: {
        // The site frame (src/styles/frame.css): header, topic rail (Starlight's sidebar) and footer.
        Header: "./src/components/Header.astro",
        Sidebar: "./src/components/Sidebar.astro",
        PageTitle: "./src/components/PageTitle.astro",
        Search: "./src/components/Search.astro",
        MarkdownContent: "./src/components/SourceHistory.astro",
        TableOfContents: "./src/components/TableOfContents.astro",
        MobileTableOfContents: "./src/components/MobileTableOfContents.astro",
        SocialIcons: "./src/components/SocialIcons.astro",
        ThemeSelect: "./src/components/ThemeSelect.astro",
        ThemeProvider: "./src/components/ThemeProvider.astro",
        MobileMenuToggle: "./src/components/MobileMenuToggle.astro",
        TwoColumnContent: "./src/components/TwoColumnContent.astro",
        Footer: "./src/components/Footer.astro",
        Pagination: "./src/components/Pagination.astro",
      },
      social: [{ icon: "github", label: "GitHub", href: `https://github.com/${repository}` }],
      head: [
        // The browser's toolbar colour follows the page background in each system theme.
        { tag: "meta", attrs: { name: "theme-color", media: "(prefers-color-scheme: light)", content: "#fbfdfb" } },
        { tag: "meta", attrs: { name: "theme-color", media: "(prefers-color-scheme: dark)", content: "#151515" } },
      ],
      sidebar: [
        { label: "Overview", link: "/" },
        ...sections.map((section) => ({
          label: section.label,
          collapsed: section.directory !== "start",
          items: section.subgroups
            ? section.subgroups.map((subgroup) => ({
              label: subgroup.label,
              collapsed: false,
              items: sidebarItems(subgroup.articles),
            }))
            : sidebarItems(guides.filter((guide) => guide.directory === section.directory)
              .sort((a, b) => a.navigationOrder - b.navigationOrder)),
        })).filter((section) => section.items.length),
        // The All articles page, which is where the sidebar's browse link leads (and shows as current).
        { label: "Browse all documentation", link: "/browse/all/" },
        { label: "Contribute", link: "/review/" },
      ],
    }),
    // After Starlight, so these rules see its heading wrappers (src/markdown/wiki-markdown.mjs).
    wikiMarkdown(),
  ],
});
