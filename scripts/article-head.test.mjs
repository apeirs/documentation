// The lines around an article's title (design and motion review, 2 Dec 2026, matched to the design
// canvas's Article and Title-Row boards): the kicker above it, the title row and the meta row below it,
// rendered on the server by src/components/PageTitle.astro from data the site already has.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { articleFacts, articleKicker } from "./lib/article-head.mjs";
import { hasOverview, sectionNumbering } from "./lib/section-numbers.mjs";
import { productEvidence } from "./lib/product-evidence.mjs";

const title = readFileSync("src/components/PageTitle.astro", "utf8");
const css = readFileSync("src/styles/custom.css", "utf8");
const articles = JSON.parse(readFileSync("src/data/wiki-articles.json", "utf8")).items;
const body = (slug) => readFileSync(`src/content/docs/wiki/${slug}.md`, "utf8").replace(/^---\n[\s\S]*?\n---\n/, "");
/** The meta row of a restored article, from the same data the page uses. */
const factsFor = (slug) => {
  const article = articles.find((item) => item.slug === slug);
  const { count } = sectionNumbering(article.headings.map((heading) => ({ depth: heading.html_level })), hasOverview(body(slug)));
  return articleFacts({ sections: count, original: true });
};

test("the kicker is the article's topic, linking to the topic's page; without a topic, the wiki", () => {
  assert.deepEqual(articleKicker({ topic: "Wallet, backup and recovery", topicHref: "/browse/wallet/", allHref: "/browse/all/" }), { text: "Wallet, backup and recovery", href: "/browse/wallet/" });
  // The fallback (every article has a topic today): THE BISQ WIKI, linking to All articles.
  assert.deepEqual(articleKicker({ topic: undefined, topicHref: undefined, allHref: "/browse/all/" }), { text: "The Bisq wiki", href: "/browse/all/" });
  // Products are chips in the title row, only where the article names them (scripts/lib/product-evidence.mjs).
  assert.deepEqual(productEvidence(articles.find((item) => item.slug === "bisq-easy")).map((product) => product.label), ["Bisq 2"]);
});

test("the meta row counts the sections and says where the text comes from", () => {
  // Title-Row A for this article: 3 SECTIONS · ORIGINALLY ON THE BISQ WIKI.
  assert.deepEqual(factsFor("restoring-your-wallet-from-seed"), ["3 sections", "Originally on the Bisq wiki"]);
  assert.deepEqual(articleFacts({ sections: 1, original: true }), ["1 section", "Originally on the Bisq wiki"]);
  assert.deepEqual(articleFacts({ original: true }), ["Originally on the Bisq wiki"], "unnumbered sections are not counted");
  // Title-Row C: a new article names the year it was written and that a documentation reviewer approved it.
  assert.deepEqual(articleFacts({ sections: 2, added: "2026-11-18" }), ["2 sections", "Written 2026", "Reviewed by a documentation reviewer"]);
  assert.deepEqual(articleFacts({}), []);
});

test("the title block is server-rendered: kicker, title, title row, meta row", () => {
  assert.match(title, /<p class="article-kicker" data-pagefind-ignore><a href=\{kicker\.href\}>\{kicker\.text\}<\/a><\/p>/);
  assert.match(title, /<h1 id="_top"[^>]*>\{title\}<\/h1>/);
  assert.match(title, /\{newArticle && <span class="docs-chip provenance new">New article, not from the original wiki<\/span>\}/);
  assert.match(title, /\{facts\.length > 0 && <p class="article-facts">\{facts\.join\(" · "\)\}<\/p>\}/);
  assert.match(title, /routeSectionNumbering\(Astro\.locals\.starlightRoute\)\.count/, "the meta row counts the numbered sections");
  assert.match(title, /allHref: `\$\{base\}\/browse\/all\/`/);
  assert.doesNotMatch(title, /article-crumbs|Breadcrumb/, "the kicker takes the breadcrumb's place");
  const order = ["article-kicker", '<h1 id="_top"', "docs-chip product", "data-copy-page", "article-facts", "about-page-row"].map((part) => title.indexOf(part));
  assert.deepEqual([...order].sort((a, b) => a - b), order, "kicker, title, chips, actions, meta row, About this page");
  // Capitals and mono come from CSS, so the text reads normally.
  assert.match(css, /\.article-kicker \{[^}]*font-family: var\(--bd-font-meta, var\(--sl-font-system-mono\)\);[^}]*letter-spacing: 0\.08em; text-transform: uppercase; \}/);
  assert.match(css, /\.article-facts \{[^}]*font-family: var\(--bd-font-meta, var\(--sl-font-system-mono\)\);[^}]*letter-spacing: 0\.06em; text-transform: uppercase; \}/);
  // The title is the page's one display size: the Article board's 56 px from 1152 px, --bd-fs-h1 (h1's
  // font size, 30 px on phones) below; light either way. Section headings stay on the scale (24 px).
  assert.match(css, /\[data-article\] #_top \{ max-width: var\(--bd-measure-article\); margin: var\(--bd-gap-head\) 0 0; font-weight: 300; line-height: 1\.1;/);
  assert.match(css, /--bd-fs-article-title: 3\.5rem;/);
  assert.match(css, /@media \(min-width: 72rem\) \{ \[data-article\] #_top \{ font-size: var\(--bd-fs-article-title\); line-height: 1\.05; letter-spacing: 0\.009em; \} \}/);
  assert.doesNotMatch(css, /--bd-fs-section/);
});
