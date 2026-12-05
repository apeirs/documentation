// The site frame (design and motion review, PR 9): what the header, the topic rail, the phone menu and
// the footer show (src/lib/site-frame.mjs), and how the components use it.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { AROUND, NAV_LINKS, around, footerLinks, isHome, pageId, siteFrame } from "../src/lib/site-frame.mjs";
import { sections } from "./lib/documentation.mjs";

// Starlight's sidebar entries, as Astro.locals.starlightRoute.sidebar gives them (astro.config.mjs).
const link = (label, slug, current) => ({ type: "link", label, href: `/documentation/${slug}/`, isCurrent: slug === current, badge: undefined, attrs: {} });
const group = (label, entries, { collapsed = true, badge } = {}) => ({ type: "group", label, entries, collapsed, badge });
const methods = ["ach", "bizum", "cash", "pix", "revolut", "strike", "upi", "wise"];
const sidebarFor = (current) => [
  { type: "link", label: "Overview", href: "/documentation/", isCurrent: current === "home", badge: undefined, attrs: {} },
  group("Payments", [
    group("Overview and limits", [link("Limits", "limits", current), link("Methods", "methods", current)], { collapsed: false }),
    group("Methods A to Z", [
      ...methods.map((slug) => link(slug.toUpperCase(), slug, current)),
      group("SEPA", [link("SEPA", "sepa-a", current), link("SEPA", "sepa-b", current)], { badge: { text: "2 pages", variant: "default" } }),
      link("Zelle", "zelle", current),
    ], { collapsed: false }),
  ]),
  group("Wallet", [link("Backup", "backup", current), link("Restore", "restore", current)]),
  { type: "link", label: "Browse all documentation", href: "/documentation/browse/all/", isCurrent: current === "all", badge: undefined, attrs: {} },
  { type: "link", label: "Contribute", href: "/documentation/review/", isCurrent: current === "review", badge: undefined, attrs: {} },
];
const fixtureSections = [{ label: "Payments", directory: "payments", count: 24 }, { label: "Wallet", directory: "wallet", count: 2 }];
const frameFor = (current, id, extra = {}) => siteFrame({ sidebar: sidebarFor(current), id, sections: fixtureSections, base: "/documentation", ...extra });

test("page ids: the home page is index or the empty id, extensions are dropped", () => {
  assert.equal(pageId("zelle.md"), "zelle");
  assert.equal(pageId("shared-values.mdx"), "shared-values");
  assert.ok(isHome("index") && isHome(""));
  assert.ok(!isHome("browse/index") && !isHome("index-page"));
});

test("one header on every page: the four links, the current section underlined, nothing on an article", () => {
  const current = (frame) => frame.nav.filter((item) => item.current).map((item) => item.label);
  const home = frameFor("home", "index");
  assert.deepEqual(home.nav.map((item) => [item.label, item.href]), [["Bisq 1", "/documentation/bisq-1/"], ["Bisq 2", "/documentation/bisq-2/"], ["All articles", "/documentation/browse/all/"], ["Contribute", "/documentation/review/"]]);
  assert.deepEqual(current(home), []);
  assert.deepEqual(current(frameFor("all", "browse/all")), ["All articles"]);
  assert.deepEqual(current(frameFor(undefined, "browse/wallet", { title: "Wallet" })), ["All articles"]);
  assert.deepEqual(current(frameFor("review", "review")), ["Contribute"]);
  assert.deepEqual(current(frameFor(undefined, "shared-values")), []);
  // Bisq 1 and Bisq 2 are articles: nothing is current on an article, the topic is in the kicker.
  assert.deepEqual(current(frameFor(undefined, "bisq-1", { article: "bisq-1" })), []);
  assert.deepEqual(current(frameFor("restore", "restore", { article: "restore" })), []);
});

test("the rail and the phone menu: the article's topic, its count and address, six articles around the current one", () => {
  const frame = frameFor("restore", "restore", { article: "restore" });
  assert.equal(frame.isArticle, true);
  assert.deepEqual([frame.topic.label, frame.topic.count, frame.topic.href], ["Wallet", 2, "/documentation/browse/wallet/"]);
  assert.deepEqual(frame.topic.around, [
    { type: "link", label: "Backup", href: "/documentation/backup/", current: false },
    { type: "link", label: "Restore", href: "/documentation/restore/", current: true },
  ]);
  assert.deepEqual(Object.keys(frame.topic).sort(), ["around", "count", "directory", "href", "label"], "no full list, folds or filter: the topic page lists the whole topic");
  assert.equal(AROUND, 6);
  const letters = [..."abcdefghij"];
  assert.deepEqual(around(letters, 5).join(""), "cdefgh", "three before, two after, as the board");
  assert.deepEqual(around(letters, 0).join(""), "abcdef");
  assert.deepEqual(around(letters, 9).join(""), "efghij");
  assert.deepEqual(around(letters, -1).join(""), "abcdef", "nothing current: the first six");
  assert.deepEqual(around(["a", "b"], 1), ["a", "b"]);
});

test("a topic with parts (#261): the rail lists the whole part, the phone menu six around the current one, a pair once", () => {
  const zelle = frameFor("zelle", "zelle", { article: "zelle" }).topic;
  assert.equal(zelle.label, "Payments");
  assert.deepEqual(zelle.part, { label: "Methods A to Z", count: 11 }, "its articles, as the topic counts them: a folded pair counts twice");
  assert.deepEqual(zelle.around.map((item) => item.label), ["ACH", "BIZUM", "CASH", "PIX", "REVOLUT", "STRIKE", "UPI", "WISE", "SEPA", "Zelle"], "every method, in reading order");
  assert.deepEqual(zelle.around.filter((item) => item.near).map((item) => item.label), ["REVOLUT", "STRIKE", "UPI", "WISE", "SEPA", "Zelle"], "the phone menu's six");
  assert.deepEqual(zelle.around.filter((item) => item.current).map((item) => item.label), ["Zelle"]);
  const parts = [{ label: "Overview and limits", articles: [1, 2, 3, 4] }, { label: "Methods A to Z", articles: Array(20).fill(0) }];
  const counted = siteFrame({ sidebar: sidebarFor("zelle"), id: "zelle", article: "zelle", sections: [{ ...fixtureSections[0], subgroups: parts }, fixtureSections[1]], base: "/documentation" });
  assert.equal(counted.topic.part.count, 20, "from the topic's data, as the topic counts, language versions included");
  const limits = frameFor("limits", "limits", { article: "limits" }).topic;
  assert.deepEqual([limits.part, limits.around.map((item) => item.label)], [{ label: "Overview and limits", count: 2 }, ["Limits", "Methods"]], "only the part");
  assert.equal(frameFor("sepa-b", "sepa-b", { article: "sepa-b" }).topic.around.find((item) => item.current)?.href, "/documentation/sepa-b/", "the pair shows as its current page");
  const sidebar = readFileSync("src/components/Sidebar.astro", "utf8");
  assert.match(sidebar, /\{topic\.part && <p class="frame-rail-label frame-rail-part">\{topic\.part\.label\}/);
  assert.match(sidebar, /box\.scrollHeight > box\.clientHeight && matchMedia\("\(min-width: 50rem\)"\)\.matches/, "a long part keeps the current article in view");
  assert.match(readFileSync("src/components/RailList.astro", "utf8"), /<li class:list=\{\[\{ "frame-rail-far": item\.near === false \}\]\}>/);
  assert.match(readFileSync("src/styles/frame.css", "utf8"), /@media \(width < 50rem\) \{[^}]*\n(?:  [^\n]*\n)*  \.frame-rail-far \{ display: none; \}/, "the phone menu hides the rest of the part");
  // An article the sidebar leaves out (a language version) gets its topic from its directory, with
  // nothing marked.
  const left = frameFor(undefined, "methods-es", { article: "methods-es", topicOfArticle: (slug) => (slug === "methods-es" ? "payments" : undefined) });
  assert.equal(left.topic.label, "Payments");
  assert.deepEqual(left.topic.around.filter((item) => item.current), []);
});

test("no topic (fallback): the rail lists the topics, with All N articles", () => {
  const lost = frameFor(undefined, "lost", { article: "lost" });
  assert.equal(lost.isArticle, true);
  assert.equal(lost.topic, undefined);
  assert.deepEqual(lost.topics.map(({ label, href, count, current }) => ({ label, href, count, current })), [
    { label: "Payments", href: "/documentation/browse/payments/", count: 24, current: false },
    { label: "Wallet", href: "/documentation/browse/wallet/", count: 2, current: false },
  ]);
  assert.equal(lost.total, 26);
});

test("the topic list marks the article's topic, or the topic whose own page this is", () => {
  const marked = (frame) => frame.topics.filter((topic) => topic.current).map((topic) => topic.label);
  assert.deepEqual(marked(frameFor("ach", "ach", { article: "ach" })), ["Payments"]);
  // /browse/payment-methods/ is Payment methods' page too: browse pages match by title.
  assert.deepEqual(marked(frameFor(undefined, "browse/payment-methods", { title: "Payments" })), ["Payments"]);
  assert.deepEqual(marked(frameFor(undefined, "browse/all", { title: "Browse all documentation" })), []);
  assert.deepEqual(marked(frameFor("home", "index")), []);
});

test("a sidebar group that is not a topic stops the build", () => {
  assert.throws(() => siteFrame({ sidebar: sidebarFor(), id: "index", sections: fixtureSections.slice(1) }), /"Payments" is not a topic/);
});

test("the footer: Contribute, GitHub and bisq.network, as the Home board draws it", () => {
  assert.deepEqual(footerLinks({ base: "/documentation", github: "https://github.com/bisq-network/documentation" }), [
    { label: "Contribute", href: "/documentation/review/" },
    { label: "GitHub", href: "https://github.com/bisq-network/documentation" },
    { label: "bisq.network", href: "https://bisq.network/", mark: true },
  ]);
  // bisq.network carries ↗ only where it stands in for the header's link, 800–1151 px (Home-1024).
  assert.match(readFileSync("src/components/Footer.astro", "utf8"), /\{link\.mark && <span class="frame-footer-mark" aria-hidden="true">↗<\/span>\}/);
  assert.match(readFileSync("src/components/Footer.astro", "utf8"), /<p><a href=\{`\$\{base\}\/`\}>bisq\.wiki<\/a><\/p>/, "the site's address at the left links to the home page (#257)");
  assert.match(readFileSync("src/styles/frame.css", "utf8"), /\.docs-site-footer p > a \{ color: inherit; white-space: nowrap; \}/);
  assert.match(readFileSync("src/styles/frame.css", "utf8"), /\.frame-footer-mark \{ display: none; \}\n@media \(min-width: 50rem\) and \(width < 72rem\) \{ \.frame-footer-mark \{ display: inline; \} \}/);
  assert.deepEqual(footerLinks().map((item) => item.label), ["Contribute", "bisq.network"]);
});

test("the site's topics and header links lead to pages that exist", () => {
  assert.equal(new Set(sections.map((section) => section.label)).size, sections.length, "topics are matched by label");
  for (const section of sections) assert.ok(existsSync(`src/content/docs/browse/${section.directory}.md`), `browse page for ${section.label}`);
  for (const item of NAV_LINKS) {
    const page = item.path.replace(/^\/|\/$/g, "");
    // An article's address is /<slug>/ for src/content/docs/wiki/<slug>.md (scripts/lib/article-routes.mjs).
    assert.ok([`src/content/docs/${page}.md`, `src/content/docs/${page}.mdx`, `src/content/docs/wiki/${page}.md`].some((file) => existsSync(file)), `page for ${item.label}`);
  }
});

test("Starlight renders the frame: Header and Sidebar overrides, frame.css last", () => {
  const config = readFileSync("astro.config.mjs", "utf8");
  for (const name of ["Header", "Sidebar", "Footer", "SocialIcons", "ThemeSelect", "ThemeProvider"]) assert.match(config, new RegExp(`${name}: "\\./src/components/${name}\\.astro"`));
  assert.match(config, /customCss: \[[^\]]*"\.\/src\/styles\/frame\.css"\]/, "frame.css comes last, after the rules it replaces");
  const header = readFileSync("src/components/Header.astro", "utf8");
  assert.match(header, /aria-label="The Bisq wiki, home"/);
  assert.match(header, /<nav class="frame-nav" aria-label="Site">/);
  assert.match(header, /aria-current=\{link\.current \? "page" : undefined\}><span>\{link\.label\}<\/span><\/a>/, "the words in a span, for the tight focus ring");
  assert.doesNotMatch(header, /frame\.topic|frame-header-topic/, "no topic in the header");
  assert.match(header, /<Search \/>\s*<div class="frame-header-links"><SocialIcons \/><\/div>\s*<ThemeSelect \/>/, "search, project links, theme");
  assert.match(header, /!route\.hasSidebar && <>[\s\S]*popovertarget="frame-menu"[\s\S]*<Sidebar \/>/, "pages without a sidebar keep a phone menu");
  assert.match(header, /matchMedia\("\(min-width: 50rem\)"\)\.addEventListener\("change", \(event\) => \{\s*const menu = document\.getElementById\("frame-menu"\);\s*if \(event\.matches && menu\?\.matches\(":popover-open"\)\) menu\.hidePopover\(\);/,
    "an open menu closes when the window widens past 800 px, where it and its button are hidden");
  const social = readFileSync("src/components/SocialIcons.astro", "utf8");
  assert.match(social, /bisq\.network<span class="frame-external-mark" aria-hidden="true">↗<\/span>/);
  assert.match(social, /class="header-download" href=\{DOWNLOAD_BISQ\}>Download Bisq</);
  const sidebar = readFileSync("src/components/Sidebar.astro", "utf8");
  assert.match(sidebar, /<button class="frame-topic-heading" type="button" popovertarget="frame-topics">\s*<span>In this topic<\/span><span aria-hidden="true"> · <\/span>/, "the board's heading opens the switcher, without scripts too");
  assert.match(sidebar, /<button class="frame-topic-switch" type="button" popovertarget="frame-topics">/, "the phone menu's TOPIC button opens the same list");
  assert.match(sidebar, /class="frame-topics" id="frame-topics" popover/);
  assert.match(sidebar, /All \{frame\.total\} articles →/);
  assert.match(sidebar, /<RailList items=\{topic\.around\}/);
  assert.match(sidebar, /All \{topic\.count\} in this topic ›/);
  assert.doesNotMatch(sidebar, /data-rail-filter|<details/, "no filter or folds in the rail");
  assert.match(sidebar, /<ThemeSelect menu \/>/);
  assert.doesNotMatch(sidebar, /\b(212|213|45|Payment methods|Methods A to Z)\b/, "no counts or topic names in the component");
  const theme = readFileSync("src/components/ThemeSelect.astro", "utf8");
  assert.match(theme, /\[\["light", "Light"\], \["dark", "Dark"\], \["auto", "Auto"\]\]/);
  assert.match(theme, /<select autocomplete="off">/, "Starlight's select, drawn as an icon button");
  assert.match(theme, /type="radio" name="bd-theme"/, "three buttons in the phone menu");
  assert.match(theme, /const storageKey = "starlight-theme";/);
  assert.match(readFileSync("src/components/ThemeProvider.astro", "utf8"), /input\[type="radio"\]'\)\.forEach\(\(input\) => \{ input\.checked = input\.value === theme; \}\)/);
  assert.match(readFileSync("src/components/Footer.astro", "utf8"), /footerLinks\(\{ base, github \}\)/);
});

test("frame.css: the board's grid and breakpoints, no sidebar panel, PR 1's tokens with fallbacks", () => {
  const css = readFileSync("src/styles/frame.css", "utf8");
  assert.match(css, /--bd-frame-width: 78rem;/);
  assert.match(css, /\.frame-nav a:focus-visible \{ outline: none; \}\n\.frame-nav a:focus-visible > span \{ border-radius: var\(--bd-radius-sm\); outline: 2px solid var\(--bd-focus-ring\); outline-offset: 2px; \}/, "a tight rounded ring around a link's words (Header-States)");
  assert.match(css, /\.frame-menu-nav a \{[^}]*font-size: var\(--bd-fs-body\); font-weight: 600;/, "the phone menu's rows are bold (Phone-Menu)");
  assert.match(css, /--bd-frame-rail: 14\.5rem;/);
  assert.match(css, /--bd-frame-edge: max\(2rem, \(100% - var\(--bd-frame-width\)\) \/ 2\);/, "96 px gutters at 1440, 32 px at 1024");
  assert.match(css, /@media \(min-width: 50rem\) and \(width < 72rem\) \{[\s\S]*?\.frame-external \{ display: none; \}/, "bisq.network leaves the header below 1152 px");
  assert.match(css, /\.sidebar-pane \{ inset-inline-start: var\(--bd-frame-edge\); width: var\(--bd-frame-rail\); border-inline-end: 0; background: transparent;/);
  assert.match(css, /\.frame-topic-heading \{[^}]*min-height: 1\.5rem;[^}]*font-family: var\(--bd-frame-meta\); font-size: var\(--bd-fs-xs\); letter-spacing: 0\.06em;[^}]*text-transform: uppercase;/, "the heading keeps the board's mono label and is a 24 px target");
  assert.match(css, /\.frame-rail-list a\[aria-current\]::before \{[^}]*background: var\(--bd-frame-dot\);/);
  assert.match(css, /--bd-frame-focus: var\(--bd-focus-ring, var\(--sl-color-text-accent\)\);/);
  assert.match(css, /box-shadow: var\(--bd-shadow-raised, var\(--bd-shadow-overlay\)\);/);
  assert.match(css, /--bd-frame-meta: var\(--bd-font-meta, var\(--sl-font-system-mono\)\);/);
  assert.match(css, /\.header-download \{[^}]*background: var\(--sl-color-accent\); color: var\(--bd-on-accent\);/, "Download Bisq is the header's only green fill");
  assert.match(css, /\.docs-site-footer a \{[^}]*color: var\(--sl-color-text-accent\); text-decoration: none;/);
  assert.doesNotMatch(readFileSync("src/styles/home-nav.css", "utf8"), /\.header site-search > button\[data-open-modal\] \{ visibility: hidden; \}/, "the home page shows the header search");
});
