import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { articleRoute } from "./lib/article-routes.mjs";
import { collectGuides, sections } from "./lib/documentation.mjs";
import { moreInSection, moreInSectionFrom, neighbours, sidebarRepresentative } from "./lib/more-in-section.mjs";
import { bisq2Sentence, bisq2Source, plainText, productLines } from "../src/data/products.mjs";
import { inlineDrawing } from "../src/drawings/drawing.mjs";
import { titleWords } from "../src/lib/title-words.mjs";

const letters = [..."abcdefghij"];

test("neighbours are a window around the item, without it, in list order", () => {
  assert.deepEqual(neighbours(letters, 5), ["d", "e", "g", "h"]);
  assert.deepEqual(neighbours(letters, 0), ["b", "c", "d", "e"]);
  assert.deepEqual(neighbours(letters, 1), ["a", "c", "d", "e"]);
  assert.deepEqual(neighbours(letters, 9), ["f", "g", "h", "i"]);
  assert.deepEqual(neighbours(letters, 8), ["f", "g", "h", "j"]);
  assert.deepEqual(neighbours(["a", "b", "c"], 1), ["a", "c"]);
  assert.deepEqual(neighbours(["a"], 0), []);
  assert.deepEqual(neighbours(letters, -1), []);
  assert.deepEqual(neighbours(letters, 10), []);
});

const nav = {
  languageVersions: [{ pages: [{ slug: "methods" }, { slug: "methods-en" }, { slug: "methods-es" }] }],
  folded: [{ slugs: ["sepa-a", "sepa-b"] }],
};
const article = (slug) => ({ title: slug.toUpperCase(), route: `/${slug}/` });
const fixture = {
  sectionList: [
    { label: "Payments", directory: "payments", count: 8, articles: ["limits", "methods", "methods-en", "methods-es", "ach", "sepa-a", "sepa-b", "zelle"].map(article) },
    { label: "Other", directory: "other", count: 2, articles: ["one", "two"].map(article) },
  ],
  guides: [
    ...["limits", "methods", "methods-en", "methods-es", "ach", "sepa-a", "sepa-b", "zelle"].map((slug) => ({ slug, directory: "payments" })),
    ...["one", "two"].map((slug) => ({ slug, directory: "other" })),
  ],
  nav,
};
const slugs = (result) => result.articles.map((item) => item.route.slice(1, -1));

test("pages the sidebar leaves out stand for the page it lists", () => {
  assert.equal(sidebarRepresentative("methods-es", nav), "methods");
  assert.equal(sidebarRepresentative("sepa-b", nav), "sepa-a");
  assert.equal(sidebarRepresentative("sepa-a", nav), "sepa-a");
  assert.equal(sidebarRepresentative("zelle", nav), "zelle");
});

test("More in lists other articles of the same section as the sidebar shows them", () => {
  const result = moreInSectionFrom("ach", fixture);
  assert.deepEqual(result.section, { label: "Payments", directory: "payments", count: 8 });
  // Language versions and the second SEPA page are not in the sidebar, so not among the neighbours.
  assert.deepEqual(slugs(result), ["limits", "methods", "sepa-a", "zelle"]);
  assert.deepEqual(result.articles[0], { title: "LIMITS", route: "/limits/" });
  assert.deepEqual(slugs(moreInSectionFrom("zelle", fixture)), ["limits", "methods", "ach", "sepa-a"]);
  assert.deepEqual(slugs(moreInSectionFrom("one", fixture)), ["two"]);
});

test("a page the sidebar leaves out gets the neighbours of the page that stands for it", () => {
  assert.deepEqual(slugs(moreInSectionFrom("methods-es", fixture)), ["limits", "methods", "ach", "sepa-a"]);
  assert.deepEqual(slugs(moreInSectionFrom("sepa-b", fixture)), ["methods", "ach", "sepa-a", "zelle"]);
  assert.equal(moreInSectionFrom("missing", fixture), undefined);
});

test("every article ends with four other articles from its own section, or all of them in a smaller one", () => {
  const guides = collectGuides();
  for (const guide of guides) {
    const result = moreInSection(guide.slug);
    assert.ok(result, `${guide.slug} has a More in list`);
    const section = sections.find((item) => item.directory === guide.directory);
    assert.equal(result.section.label, section.label);
    assert.equal(result.articles.length, Math.min(4, section.articles.length - 1), `${guide.slug} lists four articles, or every other one in its section`);
    assert.ok(!result.articles.some((item) => item.route === guide.route), `${guide.slug} does not list itself`);
    const routes = section.articles.map((item) => item.route);
    for (const item of result.articles) assert.ok(routes.includes(item.route), `${item.route} is in ${section.label}`);
    const positions = result.articles.map((item) => routes.indexOf(item.route));
    assert.deepEqual(positions, [...positions].sort((a, b) => a - b), `${guide.slug}: sidebar order`);
  }
  // Arbitration comes first in Disputes and support, so its four neighbours all follow it.
  assert.deepEqual(moreInSection("arbitration").articles.map((item) => item.title), ["Arbitrator", "Dispute Resolution in Bisq 1", "Dispute Resolution in Bisq 2", "Failed Trades - Reimbursement of Trade Fees and Miner Fees"]);
  assert.equal(moreInSection("not-an-article"), undefined);
});

test("browse lists have no empty contents rail, and the earlier payments address does not link to its twin", () => {
  const dir = "src/content/docs/browse";
  const lists = [...sections.map((section) => section.directory), "payment-methods", "contributing", "bisq-1", "bisq-2"];
  assert.equal(lists.length, 14);
  for (const name of lists) {
    const page = readFileSync(`${dir}/${name}.md`, "utf8");
    assert.match(page, /^---\n(?:.*\n)*?tableOfContents: false\n(?:.*\n)*?---\n/, `${name}.md turns the contents list off`);
    assert.doesNotMatch(page.split("---\n").slice(2).join("---\n"), /^#{1,6} /m, `${name}.md has no sections a contents list would show`);
  }
  // The index keeps its contents list: it has sections.
  assert.doesNotMatch(readFileSync(`${dir}/index.md`, "utf8"), /tableOfContents/);
  const earlier = readFileSync(`${dir}/payment-methods.md`, "utf8");
  assert.doesNotMatch(earlier, /\]\(\.\.\/payments\/\)/, "no link to /browse/payments/ from its own copy");
  assert.equal(earlier.split("---\n").slice(2).join("---\n"), readFileSync(`${dir}/payments.md`, "utf8").split("---\n").slice(2).join("---\n"));
  assert.ok(readdirSync(dir).includes("all.mdx"));
});

// The at-rules around each place `needle` appears in a stylesheet, outermost first.
const contexts = (css, needle) => {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, (comment) => " ".repeat(comment.length));
  const found = [];
  const stack = [];
  let start = 0;
  for (let index = 0; index < text.length; index += 1) {
    if (text.startsWith(needle, index)) found.push(stack.filter((prelude) => prelude.startsWith("@")));
    if (text[index] === "{") { stack.push(text.slice(start, index).trim()); start = index + 1; }
    else if (text[index] === "}") { stack.pop(); start = index + 1; }
    else if (text[index] === ";") start = index + 1;
  }
  return found;
};

test("home topics: a card each with its drawing, the count in the metadata face, lift and redraw only where motion is welcome", () => {
  const home = readFileSync("src/components/DocsHome.astro", "utf8");
  assert.match(home, /<Drawing name=\{`topic-\$\{section\.directory\}`\} \/>/);
  assert.doesNotMatch(home, /icons\[section\.directory\]/, "no topic icons left");
  // The count reads as words ("10 articles"); CSS sets it in capitals on the cards and shows the
  // number alone in the phone's rows, where "articles" stays for screen readers.
  assert.match(home, /<span class="home-topic-count">\{section\.count\}<span class="home-topic-count-unit"> articles<\/span><\/span>/);
  assert.match(home, /All \{total\}<span class="home-all-unit"> articles<\/span> <span class="home-all-arrow" aria-hidden="true">→<\/span><\/a>/);
  const css = readFileSync("src/styles/home-nav.css", "utf8");
  assert.match(css, /\.home-topic-count \{[^}]*font-family: var\(--bd-font-meta, var\(--sl-font-system-mono\)\);[^}]*text-transform: uppercase;/);
  // Five cards to a row where the column has room (the design canvas's Home board at 1440).
  assert.deepEqual(contexts(css, ".home-topic-list { grid-template-columns: repeat(5, minmax(0, 1fr)); }"), [["@container docs-home (min-width: 60rem)"]]);
  // Rows on phones, two cards to a row from 600 px windows, five from 1024 px (the state boards).
  assert.deepEqual(contexts(css, ".home-topic-list { grid-template-columns: repeat(2, minmax(0, 1fr));"), [["@container docs-home (min-width: 33.5rem)"]]);
  const motion = ["animation: bd-draw", ":is(.home-urgent-cards, .home-doors, .home-topic-list) a { transition", ".home-topic-list a:hover { transform", ".home-topic-list a:focus-visible { transform"];
  for (const needle of motion) {
    const places = contexts(css, needle);
    assert.ok(places.length > 0, `${needle} is in home-nav.css`);
    for (const place of places) assert.ok(place.includes("@media (prefers-reduced-motion: no-preference)"), `${needle} only without reduced motion`);
  }
  // The hover: a 2 px lift (--bd-dur-fast); the lines redraw in 450 ms (GSAP power2.out), 50 ms apart.
  assert.match(css, /\.home-topic-list a:hover \{ transform: translateY\(-2px\); \}/);
  assert.match(readFileSync("src/styles/drawings.css", "utf8"), /--bd-ease-draw: cubic-bezier\(0\.25, 0\.46, 0\.45, 0\.94\);/);
  // The redraw covers hover and keyboard focus alike.
  assert.match(css, /\.home-topic-list a:is\(:hover, :focus-visible\) \.bd-ill-line \{[^}]*stroke-dasharray: 1;[^}]*animation: bd-draw 450ms var\(--bd-ease-draw\) both;[^}]*animation-delay: calc\(var\(--i, 0\) \* 50ms\);/);
});

// Which Bisq do you use? (design and motion review, 2 Dec 2026). The products list in DocsHome.astro,
// evaluated with stand-ins for the imported screens and the lines a given Bisq 2 article gives.
const home = readFileSync("src/components/DocsHome.astro", "utf8");
const productsSource = home.match(/const products: Product\[\] = (\[[\s\S]*?\n\]);/)?.[1];
const productsFor = (article) => productsSource && new Function("bisq1Screen", "bisq2Screen", "lines", "articleRoute", `return ${productsSource};`)("bisq1-door", "bisq2-door", productLines(article), articleRoute);
const products = productsFor("");

test("Which Bisq: Bisq 1 comes first, on the home page and wherever the two products sit side by side", () => {
  assert.ok(products, "DocsHome.astro lists the products");
  assert.deepEqual(products.map((product) => [product.label, product.route, product.screen]), [["Bisq 1", "/bisq-1/", "bisq1-door"], ["Bisq 2", "/bisq-2/", "bisq2-door"]]);
  assert.deepEqual(products.map((product) => product.alt), ["Bisq 1 desktop app, Market offer book", "Bisq 2 desktop app, Bisq Easy getting started"]);
  // The browse page's product filter follows the same order.
  const directory = readFileSync("src/components/ArticleDirectory.astro", "utf8");
  assert.ok(directory.indexOf('"Names Bisq 1"') > 0 && directory.indexOf('"Names Bisq 1"') < directory.indexOf('"Names Bisq 2"'));
});

test("Which Bisq: the products' lines follow whatever the Bisq 2 article says", () => {
  // DocsHome.astro takes the lines from the article at build time; the article's own wording is
  // never checked here, so a reviewer's change to it can't fail this test.
  assert.match(home, /^import \{ bisq2Article, productLines \} from "\.\.\/data\/products\.mjs";$/m);
  assert.match(home, /const lines = productLines\(bisq2Article\(\)\);/);
  assert.doesNotMatch(home, /successor to the original Bisq/, "the earlier Bisq 2 line is gone");
  const frontMatter = '---\ntitle: "Bisq 2"\nslug: "wiki/bisq-2"\n---\n\n';
  const sentenceWithLinks = "Bisq 2 is preparing to be the successor to [Bisq 1](../bisq-1/), and right now offers\nthe [Bisq Easy](../bisq-easy/) protocol.";
  const cases = [
    // Neither: the sentence is the site's own wording, and Bisq 1's line has no "Bisq v1" clause.
    ["without the sentence or Bisq v1", `${frontMatter}Bisq 2 is the successor to the original [Bisq 1](../bisq-1/).`, false, false],
    // Today's article: "Bisq v1" (in a link), not the sentence.
    ["with Bisq v1 only", `${frontMatter}Bisq 2 is the successor to the original Bisq ([Bisq v1](../bisq-1/)).`, false, true],
    // An article that says the sentence, with links and a line break, and no "Bisq v1".
    ["with the sentence only", `${frontMatter}<div class="wiki-recovered-article" lang="en">\n\n${sentenceWithLinks}\n\n</div>`, true, false],
    ["with both", `${frontMatter}${bisq2Sentence} Similar to Bisq v1, Bisq 2 will be a decentralized bitcoin exchange.`, true, true],
    // A version number is not the article's name for Bisq 1.
    ["with a version number only", `${frontMatter}Tested with Bisq v1.10.12 and Bisq v10.`, false, false],
  ];
  for (const [name, article, quoted, namesV1] of cases) {
    const [bisq1, bisq2] = productsFor(article);
    assert.equal(bisq2.text, bisq2Sentence, name);
    assert.equal(bisq2.source, quoted ? bisq2Source : undefined, `${name}: Bisq 2's line is ${quoted ? "" : "not "}quoted`);
    assert.equal(bisq1.text, namesV1 ? "The original Bisq desktop application, called “Bisq v1” in the Bisq 2 article." : "The original Bisq desktop application.", `${name}: Bisq 1's line`);
    assert.equal(bisq1.source, undefined, name);
  }
  assert.equal(plainText(`${frontMatter}A \\'[Bisq Easy](../bisq-easy/)\\' <a href="x">link</a>`), "A 'Bisq Easy' link");
  // Quote marks and the source line come only with a source.
  assert.match(home, /\{product\.source \? `“\$\{product\.text\}”` : product\.text\}/, "quote marks only with a source");
  assert.match(home, /\{product\.source && <small>\{product\.source\}<\/small>\}/, "a source line only with a source");
});

test("Which Bisq: each door's screen comes through astro:assets with its size, loads lazily and shows the top left", () => {
  assert.match(home, /^import \{ Image \} from "astro:assets";$/m);
  for (const product of [1, 2]) {
    assert.match(home, new RegExp(`^import bisq${product}Screen from "\\.\\./assets/screens/bisq${product}-door\\.png";$`, "m"));
    // An imported file gives astro:assets its width and height, which it writes on the img.
    const png = readFileSync(`src/assets/screens/bisq${product}-door.png`);
    assert.equal(png.toString("latin1", 12, 16), "IHDR");
    assert.equal(png.readUInt32BE(16), 1600, `bisq${product}-door.png is 1600 px wide`);
  }
  const image = home.match(/<Image [^>]*\/>/)?.[0] ?? "";
  assert.match(image, /src=\{product\.screen\}/);
  assert.match(image, /alt=\{product\.alt\}/);
  assert.match(image, /loading="lazy"/);
  assert.match(image, /decoding="async"/);
  assert.match(image, /widths=\{screenWidths\} sizes=\{screenSizes\} format="webp"/);
  assert.doesNotMatch(image, /\b(?:width|height|inferSize)=/, "width and height come from the file");
  const widths = JSON.parse(home.match(/const screenWidths = (\[[\d, ]+\]);/)[1]);
  assert.ok(widths.every((width) => width <= 1600), "no width above the source's");
  const css = readFileSync("src/styles/home-nav.css", "utf8");
  // A fixed height, so the door keeps its size before the screen loads.
  assert.match(css, /\.home-doors \.home-door-screen \{[^}]*height: 9\.375rem;[^}]*object-fit: cover; object-position: left top;/);
});

test("Something is wrong right now: cards in urgentTasks() order, the page's one shadow, a caution glyph, five to a row", async () => {
  const { urgentTasks } = await import("../src/data/shortcuts.mjs");
  assert.deepEqual(urgentTasks().map((task) => task.label), [
    "Contact the mediator for a trade",
    "Recover data when Bisq won’t start",
    "A deposit transaction is stuck",
    "Restore funds from seed words",
    "Fix connection problems",
  ]);
  assert.match(home, /const urgent = urgentTasks\(\);/);
  assert.match(home, /<h2 id="home-urgent"><Icon name="triangleAlert" size=\{20\} \/>Something is wrong right now<\/h2>/);
  // The article's name, then a green arrow that stays on its last word and that screen readers skip;
  // phones show a chevron instead.
  assert.match(home, /<ul class="home-urgent-cards">\{urgent\.map\(\(\{ label, guide \}, index\) => <li style=\{`--i:\$\{index\}`\}><a href=\{`\$\{base\}\$\{guide\.route\}`\}><span class="home-row-label">\{label\}<\/span><small class="home-urgent-guide">\{guide\.title\}<span class="home-arrow" aria-hidden="true">&nbsp;→<\/span><\/small><Icon name="chevronRight" size=\{16\} \/><\/a><\/li>\)\}<\/ul>/);
  const raw = readFileSync("src/styles/home-nav.css", "utf8");
  const css = raw.replace(/\/\*[\s\S]*?\*\//g, "");
  // The grid places the cards in source order: nothing reorders the list's items.
  const itemRules = [...css.matchAll(/[^{}]*\.home-urgent-cards(?: li[^{]*)?\s*\{[^}]*\}/g)].map(([rule]) => rule).join("\n");
  assert.doesNotMatch(itemRules, /\border:|dense|grid-row|grid-area/);
  // The one shadow on the home page (PR 1's token, with the state boards' values until it exists), deeper on hover.
  // The search field has only a 1 px inner line.
  assert.deepEqual([...css.matchAll(/([^{}]+)\{[^}]*box-shadow:/g)].map(([, selector]) => selector.trim()), [".home-search-field", ".home-urgent-cards a", ':where(:root[data-theme="light"]) .home-urgent-cards a', ".home-urgent-cards a:hover"]);
  assert.match(css, /--bd-shadow-field: 0 1px 0 oklch\(1 0 0 \/ 0\.04\) inset;/);
  assert.match(css, /\.home-urgent-cards a \{[^}]*background: var\(--bd-raised\);[^}]*box-shadow: var\(--bd-shadow-raised, /);
  assert.doesNotMatch(css, /--bd-shadow-raised:/, "PR 1 defines the shadow token");
  // One per row on phones, two from 600 px windows (the fifth spans both), five from 1024 px.
  assert.deepEqual(contexts(raw, ".home-urgent-cards { grid-template-columns: repeat(2, minmax(0, 1fr)); }"), [["@container docs-home (min-width: 33.5rem)"]]);
  assert.deepEqual(contexts(raw, ".home-urgent-cards li:last-child:nth-child(odd) { grid-column: 1 / -1; }"), [["@container docs-home (min-width: 33.5rem)"]]);
  assert.deepEqual(contexts(raw, ".home-urgent-cards { grid-template-columns: repeat(5, minmax(0, 1fr)); }"), [["@container docs-home (min-width: 60rem)"]]);
});

test("Set up and trade, then the doors; from 1152 px the doors beside the steps; steps numbered 01 to 04", () => {
  // Set up and trade comes first in the page (the state boards' order), the doors after it.
  assert.ok(home.indexOf('id="home-setup"') > 0 && home.indexOf('id="home-setup"') < home.indexOf('id="home-products"'));
  assert.deepEqual(products.map((product) => product.kicker), ["Bisq 1 · Desktop", "Bisq 2 · Bisq Easy"]);
  // The label repeats the name, so screen readers and search skip it; the name ends in an arrow.
  assert.match(home, /<span class="home-door-kicker" aria-hidden="true" data-pagefind-ignore>\{product\.kicker\}<\/span><span class="home-row-label">\{product\.label\}<Icon name="arrowRight" size=\{16\} \/><\/span>/);
  // An ordered list; the visible numbers are for the eye.
  assert.match(home, /<ol class="home-steps">\{setup\.map\(\(\{ label, guide \}, index\) => <li><a href=\{`\$\{base\}\$\{guide\.route\}`\}><span class="home-step-number" aria-hidden="true">\{String\(index \+ 1\)\.padStart\(2, "0"\)\}<\/span>/);
  const css = readFileSync("src/styles/home-nav.css", "utf8");
  // From 1152 px windows (a 68rem column) the doors take the left two thirds, beside the steps.
  for (const rule of [".home-start { grid-template-columns: minmax(0, 1.75fr) minmax(0, 1fr); }", ".home-products { grid-column: 1; grid-row: 2; }", ".home-setup { grid-column: 2; grid-row: 2; }"]) {
    assert.deepEqual(contexts(css, rule), [["@container docs-home (min-width: 68rem)"]], rule);
  }
  for (const part of [".home-door-kicker {", ".home-step-number {"]) {
    assert.match(css, new RegExp(`${part.replace(/[.{]/g, "\\$&")}[^}]*color: var\\(--sl-color-text-accent\\);[^}]*font-family: var\\(--bd-font-meta, var\\(--sl-font-system-mono\\)\\);`), part);
  }
  // STATES §9: the steps' hover band (PR 1's token, a theme-aware stand-in until it exists) and inset focus ring.
  assert.match(css, /\.home-steps a:hover \{ background: var\(--bd-hover-band, var\(--sl-color-bg-sidebar\)\); \}/);
  assert.match(css, /\.home-steps a:focus-visible \{ outline-color: var\(--bd-focus-ring, var\(--sl-color-text-accent\)\); outline-offset: -2px; \}/);
  // Movement only without reduced motion: the lift and the 2 px arrow and chevron.
  for (const needle of [":is(.home-urgent-cards, .home-doors) a:hover { transform", ".home-steps a:hover > svg, .home-doors a:hover .home-row-label > svg { transform"]) {
    const places = contexts(css, needle);
    assert.ok(places.length > 0, needle);
    for (const place of places) assert.ok(place.includes("@media (prefers-reduced-motion: no-preference)"), needle);
  }
});

// The home moment (design and motion review, 2 Dec 2026): the hero (src/components/HomeHero.astro, which
// PageTitle.astro renders on the home page) settles and its network draws once on load, on the design
// canvas's intro timeline (src/styles/home-nav.css, drawings.css).
const pageTitle = readFileSync("src/components/PageTitle.astro", "utf8");
const hero = readFileSync("src/components/HomeHero.astro", "utf8");
// The title as HomeHero.astro renders it, and the text a browser, a screen reader or search reads from that.
const renderTitle = (words) => words.map((word, index) => `${index > 0 ? " " : ""}<span class="bd-word" style="--i:${index}">${word}</span>`).join("");
const textOf = (html) => html.replace(/<[^>]*>/g, "");

test("home title: a span per word, on the home page only, keeping its id and its text", () => {
  const title = "What do you need help with?";
  const routeData = readFileSync("src/route-data.ts", "utf8");
  assert.match(routeData, /if \(id === "" \|\| id === "index"\) \{\n\s*entry\.data\.title = "What do you need help with\?";/);
  assert.deepEqual(titleWords(title), ["What", "do", "you", "need", "help", "with?"]);
  assert.equal(textOf(renderTitle(titleWords(title))), title);
  // A title that splitting would change stays one piece.
  for (const other of ["Two  spaces", " Leading", "Trailing ", "Tab\there", "Line\nbreak", ""]) {
    assert.deepEqual(titleWords(other), [other]);
    assert.equal(textOf(renderTitle(titleWords(other))), other);
  }
  // The home branch comes just before Starlight's own title, for the same pages route-data.ts names.
  assert.match(pageTitle, /^const home = id === "" \|\| id === "index";$/m);
  assert.match(pageTitle, /<\/> : home \? \([\s\S]*?\n {2}<HomeHero \/>\n\) : <Default \/>\}/);
  const h1 = hero.match(/\n {4}(<h1 [^\n]*<\/h1>)\n/)?.[1];
  assert.equal(h1, '<h1 id="_top" class="bd-home-title">{titleWords(Astro.locals.starlightRoute.entry.data.title).map((word, index) => <>{index > 0 && " "}<span class="bd-word" style={`--i:${index}`}>{word}</span></>)}</h1>');
  // Articles keep their titles whole.
  assert.doesNotMatch(pageTitle, /bd-word/);
  assert.equal(hero.match(/class="bd-word"/g).length, 1);
  // It takes Starlight's title rule, in Starlight's layer; global, so nothing else here gets a scoping class.
  const ours = hero.match(/<style is:global>[\s\S]*?@layer starlight\.core \{\s*\.bd-home-title (\{[^}]*\})/)?.[1];
  const starlight = readFileSync(new URL(import.meta.resolve("@astrojs/starlight/components/PageTitle.astro")), "utf8").match(/@layer starlight\.core \{\s*h1 (\{[^}]*\})/)?.[1];
  const declarations = (block) => block.slice(1, -1).split(";").map((item) => item.trim().replace(/\s+/g, " ")).filter(Boolean).sort();
  assert.ok(ours && starlight);
  assert.deepEqual(declarations(ours), declarations(starlight));
  assert.doesNotMatch(hero + pageTitle, /<style>/);
  // The home page has no sidebar (Starlight's splash layout), set in the route data rather than its front matter.
  assert.match(routeData, /entry\.data\.title = "What do you need help with\?";[\s\S]*?route\.hasSidebar = false;/);
  assert.doesNotMatch(readFileSync("src/content/docs/index.mdx", "utf8"), /^template:/m);
  // The title takes the display size, and from 1152 px the Home board's 72 px (48 px at 1152).
  const css = readFileSync("src/styles/home-nav.css", "utf8");
  assert.match(css, /\.home-hero \.bd-home-title \{ font-size: var\(--bd-fs-display\);/);
  assert.match(css, /--bd-fs-home-title: clamp\(3rem, \(100vw - 72rem\) \/ 12 \+ 3rem, 4\.5rem\);/);
  assert.deepEqual(contexts(css, ".home-hero .bd-home-title { font-size: var(--bd-fs-home-title);"), [["@media (min-width: 72rem)"]]);
});

test("home hero: kicker, title and lede, search with Try, the network drawing beside them, decorative", () => {
  // The kicker counts the articles at build time, as "All <N> articles" does.
  assert.match(hero, /const total = sections\.reduce\(\(sum, section\) => sum \+ section\.count, 0\);/);
  assert.match(hero, /<p class="home-eyebrow" data-pagefind-ignore>The Bisq wiki <span aria-hidden="true">·<\/span> \{total\} articles<span class="home-eyebrow-products"> <span aria-hidden="true">·<\/span> Bisq 1 and Bisq 2<\/span><\/p>/);
  // Kicker, title, lede, search field, Try, in that order, then the drawing.
  const order = ['class="home-eyebrow"', 'class="bd-home-title"', 'class="home-lede"', 'class="home-search-field"', 'class="home-try"', '<figure class="home-hero-figure"'].map((needle) => hero.indexOf(needle));
  assert.ok(order.every((place, index) => place > 0 && (index === 0 || place > order[index - 1])), "hero order");
  // Try stays under the search field (the state boards); the home page's body has no hero of its own.
  assert.match(hero, /<div class="home-try" data-pagefind-ignore data-search-controls><span>Try<\/span>\{tryQueries\.map\(\(query\) => <button type="button" data-docs-search=\{query\}>\{query\}<\/button>\)\}<\/div>/);
  assert.doesNotMatch(home, /home-hero|tryQueries|home-try/);
  // The drawing and its caption are decorative.
  assert.match(hero, /<figure class="home-hero-figure" aria-hidden="true" data-pagefind-ignore>\n\s*<Drawing name="hero-network" class="home-hero-drawing" \/>\n\s*<figcaption>Peer to peer <span>·<\/span> your node is one of them<\/figcaption>/);
  const svg = inlineDrawing(readFileSync("src/drawings/hero-network.svg", "utf8"), { className: "home-hero-drawing" });
  assert.match(svg, /^<svg [^>]*class="bd-ill bd-net home-hero-drawing"[^>]* aria-hidden="true" focusable="false">/);
  assert.doesNotMatch(svg, /<title|<desc|aria-label|role=/);
  const css = readFileSync("src/styles/home-nav.css", "utf8");
  // The column is the canvas's 1248 px at 1440; the drawing is 240, 320 and 500 px wide from 600, 800 and 1152 px.
  assert.match(css, /\.main-pane:has\(\.docs-home\) \{ --sl-content-width: 78rem; \}/);
  for (const [width, track] of [["37.5rem", "15rem"], ["50rem", "20rem"], ["72rem", "31.25rem"]]) {
    assert.deepEqual(contexts(css, `.home-hero { grid-template-columns: minmax(0, 1fr) ${track};`), [[`@media (min-width: ${width})`]], `${track} from ${width}`);
  }
  // Never display: none, so resizing never restarts the drawing: on phones it is out of the flow and invisible.
  assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g, ""), /home-hero-(?:figure|drawing) *\{[^}]*display: none/);
  assert.match(css, /^\.home-hero-figure \{ position: absolute; width: 1px; height: 1px; margin: 0; overflow: hidden; visibility: hidden; pointer-events: none; \}$/m);
  // The title breaks after "need" in either font on phones and from 1152 px, so no word changes line when Plex arrives.
  assert.deepEqual(contexts(css, ".home-hero .bd-home-title { max-width: 9em; }"), [["@media (max-width: 37.4375rem), (min-width: 72rem)"]]);
  // On phones the lede keeps room for its second line from the first paint, so nothing moves when the font arrives.
  assert.deepEqual(contexts(css, ".home-hero .home-lede { min-height: 3em; }"), [["@media (max-width: 37.4375rem)"]]);
  // Without scripts the search field and Try can't open the dialog, so they aren't shown; the noscript link is.
  assert.match(readFileSync("src/styles/custom.css", "utf8"), /@media \(scripting: none\) \{ \.theme-toggle, \.home-hero :is\(\.home-search-field, \.home-try\) \{ display: none !important; \} \}/);
});

test("home moment: once, only without reduced motion, on the canvas's timeline, nothing below 0.4 opacity but the peers", () => {
  const nav = readFileSync("src/styles/home-nav.css", "utf8");
  const drawings = readFileSync("src/styles/drawings.css", "utf8");
  // Every animation and line drawing of the moment is under prefers-reduced-motion: no-preference.
  for (const [css, needles] of [[nav, ["animation: bd-settle"]], [drawings, ["stroke-dasharray: 1;", "animation: bd-draw ", "animation: bd-draw-out", "animation: bd-pop"]]]) {
    for (const needle of needles) {
      const places = contexts(css, needle);
      assert.ok(places.length > 0, `${needle} is there`);
      for (const place of places) assert.ok(place.includes("@media (prefers-reduced-motion: no-preference)"), `${needle} only without reduced motion`);
    }
  }
  // Reduced motion also stops every animation on the site (custom.css), so the hero shows at rest.
  assert.match(readFileSync("src/styles/custom.css", "utf8"), /@media \(prefers-reduced-motion: reduce\) \{\s*\*, \*::before, \*::after \{ animation: none !important;/);
  // Nothing loops.
  assert.doesNotMatch(nav + drawings, /infinite|animation-iteration-count|alternate/);
  // Text and cards start lower at 0.4 opacity, never less, so the title (the page's LCP) reads from its first paint.
  const keyframes = (css, name) => css.match(new RegExp(`@keyframes ${name} \\{\\n([\\s\\S]*?)\\n\\}`))?.[1];
  assert.equal(keyframes(nav, "bd-settle").trim(), "from { opacity: 0.4; transform: translateY(var(--bd-rise, 0.875rem)); }");
  assert.match(nav, /--bd-ease-settle: cubic-bezier\(0\.215, 0\.61, 0\.355, 1\);/);
  // The canvas's GSAP timeline: [selector, rise, duration, start]; the Try row takes the slot of the board's note.
  const timeline = [
    [".home-eyebrow", "0.5rem", 300, ""],
    [".bd-home-title .bd-word", "", 420, "calc(40ms + var(--i, 0) * 30ms)"],
    [".home-hero .home-lede", "0.625rem", 320, "180ms"],
    [".home-hero .home-search-field", "0.625rem", 320, "220ms"],
    [".home-hero .home-try", "0.625rem", 320, "260ms"],
    [".home-urgent-cards li", "", 320, "calc(240ms + var(--i, 0) * 30ms)"],
  ];
  const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  for (const [selector, rise, duration, delay] of timeline) {
    const rule = [...nav.matchAll(new RegExp(`\\n {2}${escape(selector)} \\{([^}]*)\\}`, "g"))].map((match) => match[1]).find((body) => body.includes("bd-settle")) ?? "";
    assert.ok(rule.includes(`animation: bd-settle ${duration}ms var(--bd-ease-settle)`), selector);
    if (rise) assert.ok(rule.includes(`--bd-rise: ${rise};`), `${selector} rises ${rise}`);
    else assert.doesNotMatch(rule, /--bd-rise/, `${selector} rises 0.875rem`);
    if (delay.startsWith("calc")) assert.ok(rule.includes(`animation-delay: ${delay};`), `${selector} starts ${delay}`);
    else if (delay) assert.ok(rule.includes(`${delay} both;`), `${selector} starts at ${delay}`);
  }
  // Only the hero's peers, your node and its ring appear from opacity 0 (bd-pop); no text does.
  assert.match(keyframes(drawings, "bd-pop"), /opacity: 0; transform: scale\(var\(--bd-pop-from, 0\.4\)\);/);
  for (const [, selector] of drawings.matchAll(/([^{};/]+)\{[^}]*animation: bd-pop/g)) assert.match(selector.trim(), /^\.bd-net \.bd-net-(?:node|you|ring)$/);
  assert.doesNotMatch(nav, /bd-pop|opacity: 0[;\s]/);
  // The network: the sphere in 900 ms (power2.inOut), the meridians from their middle, the links, then
  // the peers, your node at 800 ms and the ring from 0.6 scale at 1 s.
  assert.match(drawings, /\.bd-net \.bd-net-sphere \{ animation: bd-draw 900ms var\(--bd-ease-sweep\) both; \}/);
  assert.match(drawings, /--bd-ease-sweep: cubic-bezier\(0\.455, 0\.03, 0\.515, 0\.955\);/);
  assert.equal(keyframes(drawings, "bd-draw-out").trim().replace(/\s+/g, " "), "from { stroke-dasharray: 0 1; stroke-dashoffset: -0.5; } to { stroke-dasharray: 1 0; stroke-dashoffset: 0; }");
  for (const [part, name, duration, start, step] of [["meridian", "bd-draw-out", 600, 300, 50], ["link", "bd-draw", 360, 500, 20], ["node", "bd-pop", 280, 560, 15]]) {
    assert.match(drawings, new RegExp(`\\.bd-net \\.bd-net-${part} \\{ animation: ${name} ${duration}ms var\\(--bd-ease-draw\\) both; animation-delay: calc\\(${start}ms \\+ var\\(--i, 0\\) \\* ${step}ms\\); \\}`), part);
  }
  assert.match(drawings, /\.bd-net \.bd-net-you \{ animation: bd-pop 280ms var\(--bd-ease-draw\) 800ms both; \}/);
  assert.match(drawings, /\.bd-net \.bd-net-ring \{ --bd-pop-from: 0\.6; animation: bd-pop 400ms var\(--bd-ease-draw\) 1s both; \}/);
});
