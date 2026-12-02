// The site frame (design and motion review, PR 9): what the header, the topic rail, the phone menu and
// the footer show (src/lib/site-frame.mjs), and how the components use it.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { AROUND, FILTER_FROM, NAV_LINKS, around, footerLinks, isHome, pageId, siteFrame } from "../src/lib/site-frame.mjs";
import { sections } from "./lib/documentation.mjs";

// Starlight's sidebar entries, as Astro.locals.starlightRoute.sidebar gives them (astro.config.mjs).
const link = (label, slug, current) => ({ type: "link", label, href: `/documentation/wiki/${slug}/`, isCurrent: slug === current, badge: undefined, attrs: {} });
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
const frameFor = (current, id, extra = {}) => siteFrame({ sidebar: sidebarFor(current), id, sections: fixtureSections, base: "/documentation", hubs: ["payments"], ...extra });
const labels = (items) => items.map((item) => (item.type === "link" ? item.label : `${item.label}${item.open ? "+" : "-"}[${labels(item.items).join(", ")}]`));

test("page ids: the home page is index or the empty id, extensions are dropped", () => {
  assert.equal(pageId("wiki/zelle.md"), "wiki/zelle");
  assert.equal(pageId("shared-values.mdx"), "shared-values");
  assert.ok(isHome("index") && isHome(""));
  assert.ok(!isHome("browse/index") && !isHome("wiki/index-page"));
});

test("one header on every page: the four links, the current section underlined, nothing on an article", () => {
  const current = (frame) => frame.nav.filter((item) => item.current).map((item) => item.label);
  const home = frameFor("home", "index");
  assert.deepEqual(home.nav.map((item) => [item.label, item.href]), [["Bisq 1", "/documentation/wiki/bisq-1/"], ["Bisq 2", "/documentation/wiki/bisq-2/"], ["All articles", "/documentation/browse/all/"], ["Contribute", "/documentation/review/"]]);
  assert.deepEqual(current(home), []);
  assert.deepEqual(current(frameFor("all", "browse/all")), ["All articles"]);
  assert.deepEqual(current(frameFor(undefined, "browse/wallet", { title: "Wallet" })), ["All articles"]);
  assert.deepEqual(current(frameFor("review", "review")), ["Contribute"]);
  assert.deepEqual(current(frameFor(undefined, "shared-values")), []);
  // Bisq 1 and Bisq 2 are articles: nothing is current on an article, the topic is in the kicker.
  assert.deepEqual(current(frameFor(undefined, "wiki/bisq-1")), []);
  assert.deepEqual(current(frameFor("restore", "wiki/restore")), []);
});

test("the rail: the article's topic, its count and address, the current article marked", () => {
  const frame = frameFor("restore", "wiki/restore");
  assert.equal(frame.isArticle, true);
  assert.deepEqual([frame.topic.label, frame.topic.count, frame.topic.href, frame.topic.hub, frame.topic.filter], ["Wallet", 2, "/documentation/browse/wallet/", false, false]);
  assert.deepEqual(frame.topic.items, [
    { type: "link", label: "Backup", href: "/documentation/wiki/backup/", current: false },
    { type: "link", label: "Restore", href: "/documentation/wiki/restore/", current: true },
  ]);
});

test("a long topic: its parts fold with the current one open, a filter above 20, its hub at the end", () => {
  const { topic } = frameFor("zelle", "wiki/zelle");
  assert.equal(topic.label, "Payments");
  assert.deepEqual(labels(topic.items), ["Overview and limits-[Limits, Methods]", `Methods A to Z+[${methods.map((slug) => slug.toUpperCase()).join(", ")}, SEPA-[SEPA, SEPA], Zelle]`]);
  assert.deepEqual(topic.items.map((item) => [item.type, item.count]), [["part", 2], ["part", 11]]);
  assert.deepEqual([topic.items[1].items.at(-2).type, topic.items[1].items.at(-2).badge], ["fold", "2 pages"]);
  assert.equal(topic.filter, 24 > FILTER_FROM);
  assert.equal(topic.hub, true, "Payments' own page is a hub (src/data/navigation.json)");
  // A folded pair opens around its current page.
  assert.deepEqual(labels(frameFor("sepa-b", "wiki/sepa-b").topic.items)[1].includes("SEPA+"), true);
  // An article the sidebar leaves out (a language version) gets its topic from its directory, with
  // nothing marked and the parts open.
  const left = frameFor(undefined, "wiki/methods-es", { topicOfArticle: (slug) => (slug === "methods-es" ? "payments" : undefined) });
  assert.deepEqual(left.topic.items.map((item) => item.open), [true, true]);
});

test("the phone menu: six articles around the current one, a folded pair once", () => {
  assert.equal(AROUND, 6);
  const letters = [..."abcdefghij"];
  assert.deepEqual(around(letters, 5).join(""), "cdefgh", "three before, two after");
  assert.deepEqual(around(letters, 0).join(""), "abcdef");
  assert.deepEqual(around(letters, 9).join(""), "efghij");
  assert.deepEqual(around(letters, -1).join(""), "abcdef", "nothing current: the first six");
  assert.deepEqual(around(["a", "b"], 1), ["a", "b"]);
  const zelle = frameFor("zelle", "wiki/zelle").topic.around;
  assert.deepEqual(zelle.map((item) => item.label), ["REVOLUT", "STRIKE", "UPI", "WISE", "SEPA", "Zelle"]);
  assert.deepEqual(zelle.filter((item) => item.current).map((item) => item.label), ["Zelle"]);
  assert.ok(zelle.every((item) => item.type === "link"));
  assert.deepEqual(frameFor("sepa-b", "wiki/sepa-b").topic.around.find((item) => item.current)?.href, "/documentation/wiki/sepa-b/");
});

test("no topic (fallback): the rail lists the topics, with All N articles", () => {
  const lost = frameFor(undefined, "wiki/lost");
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
  assert.deepEqual(marked(frameFor("ach", "wiki/ach")), ["Payments"]);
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
    { label: "bisq.network", href: "https://bisq.network/" },
  ]);
  assert.deepEqual(footerLinks().map((item) => item.label), ["Contribute", "bisq.network"]);
});

test("the site's topics, hub and header links lead to pages that exist", () => {
  assert.equal(new Set(sections.map((section) => section.label)).size, sections.length, "topics are matched by label");
  for (const section of sections) assert.ok(existsSync(`src/content/docs/browse/${section.directory}.md`), `browse page for ${section.label}`);
  const hub = JSON.parse(readFileSync("src/data/navigation.json", "utf8")).paymentsHub.topic;
  assert.ok(sections.some((section) => section.directory === hub && section.subgroups), "the hub's topic exists and has parts");
  for (const item of NAV_LINKS) {
    const page = item.path.replace(/^\/|\/$/g, "");
    assert.ok([".md", ".mdx"].some((extension) => existsSync(`src/content/docs/${page}${extension}`)), `page for ${item.label}`);
  }
});

test("Starlight renders the frame: Header and Sidebar overrides, frame.css last", () => {
  const config = readFileSync("astro.config.mjs", "utf8");
  for (const name of ["Header", "Sidebar", "Footer", "SocialIcons", "ThemeSelect", "ThemeProvider"]) assert.match(config, new RegExp(`${name}: "\\./src/components/${name}\\.astro"`));
  assert.match(config, /customCss: \[[^\]]*"\.\/src\/styles\/frame\.css"\]/, "frame.css comes last, after the rules it replaces");
  const header = readFileSync("src/components/Header.astro", "utf8");
  assert.match(header, /aria-label="The Bisq wiki, home"/);
  assert.match(header, /<nav class="frame-nav" aria-label="Site">/);
  assert.doesNotMatch(header, /frame\.topic|frame-header-topic/, "no topic in the header");
  assert.match(header, /<Search \/>\s*<div class="frame-header-links"><SocialIcons \/><\/div>\s*<ThemeSelect \/>/, "search, project links, theme");
  assert.match(header, /!route\.hasSidebar && <>[\s\S]*popovertarget="frame-menu"[\s\S]*<Sidebar \/>/, "pages without a sidebar keep a phone menu");
  const social = readFileSync("src/components/SocialIcons.astro", "utf8");
  assert.match(social, /bisq\.network<span class="frame-external-mark" aria-hidden="true">↗<\/span>/);
  assert.match(social, /class="header-download" href=\{DOWNLOAD_BISQ\}>Download Bisq</);
  const sidebar = readFileSync("src/components/Sidebar.astro", "utf8");
  assert.match(sidebar, /<button class="frame-topic-switch" type="button" popovertarget="frame-topics">/, "the switcher works without scripts");
  assert.match(sidebar, /class="frame-topics" id="frame-topics" popover/);
  assert.match(sidebar, /All \{frame\.total\} articles →/);
  assert.match(sidebar, /placeholder=\{`Filter \$\{topic\.count\} articles`\}[^>]*hidden data-rail-filter/, "the filter shows only with scripts");
  assert.match(sidebar, /\{topic\.label\} hub →/);
  assert.match(sidebar, /All \{topic\.count\} in this topic ›/);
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
  assert.match(css, /--bd-frame-rail: 14\.5rem;/);
  assert.match(css, /--bd-frame-edge: max\(2rem, \(100% - var\(--bd-frame-width\)\) \/ 2\);/, "96 px gutters at 1440, 32 px at 1024");
  assert.match(css, /@media \(min-width: 50rem\) and \(width < 72rem\) \{[\s\S]*?\.frame-external \{ display: none; \}/, "bisq.network leaves the header below 1152 px");
  assert.match(css, /\.sidebar-pane \{ inset-inline-start: var\(--bd-frame-edge\); width: var\(--bd-frame-rail\); border-inline-end: 0; background: transparent;/);
  assert.match(css, /\.frame-rail-scroll \{ flex: 1 1 auto; min-height: 0;[^}]*overflow-y: auto;/, "a long topic scrolls in its own area under the switcher");
  assert.match(css, /\.frame-rail-list a\[aria-current\]::before \{[^}]*background: var\(--bd-frame-dot\);/);
  assert.match(css, /--bd-frame-focus: var\(--bd-focus-ring, var\(--sl-color-text-accent\)\);/);
  assert.match(css, /box-shadow: var\(--bd-shadow-raised, var\(--bd-shadow-overlay\)\);/);
  assert.match(css, /--bd-frame-meta: var\(--bd-font-meta, var\(--sl-font-system-mono\)\);/);
  assert.match(css, /\.header-download \{[^}]*background: var\(--sl-color-accent\); color: var\(--bd-on-accent\);/, "Download Bisq is the header's only green fill");
  assert.match(css, /\.docs-site-footer a \{[^}]*color: var\(--sl-color-text-accent\); text-decoration: none;/);
  assert.doesNotMatch(readFileSync("src/styles/home-nav.css", "utf8"), /\.header site-search > button\[data-open-modal\] \{ visibility: hidden; \}/, "the home page shows the header search");
});
