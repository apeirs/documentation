// Article details in CSS (design and motion review, 2 Dec 2026, matched to the design canvas's Article
// board): section numbers, reading progress, contents marker, copy-link check and arrival wash. What
// runs in the browser is checked by npm run design-check and the motion checks; these tests keep the
// pieces wired as described.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { hasOverview, OVERVIEW_ID, sectionNumbering } from "./lib/section-numbers.mjs";

const css = readFileSync("src/styles/custom.css", "utf8");
const script = readFileSync("src/scripts/article-experience.ts", "utf8");
const columns = readFileSync("src/components/TwoColumnContent.astro", "utf8");
const title = readFileSync("src/components/PageTitle.astro", "utf8");
const history = readFileSync("src/components/SourceHistory.astro", "utf8");
const h = (...depths) => depths.map((depth) => ({ depth }));
const numbered = (headings, overview = false) => sectionNumbering(headings, overview).numbered;
/** The declarations of the first rule whose selector contains `selector`. */
const rule = (selector) => {
  const start = css.indexOf(selector);
  assert.notEqual(start, -1, `custom.css has a rule for ${selector}`);
  return css.slice(css.indexOf("{", start) + 1, css.indexOf("}", start));
};

test("sections are numbered only when an article has two or more and the contents list starts with one", () => {
  assert.equal(numbered(h(2, 3, 2)), true);
  assert.equal(numbered(h(2, 2, 3, 4, 2)), true);
  assert.equal(numbered(h(2)), false, "one section");
  assert.equal(numbered(h()), false, "no headings");
  assert.equal(numbered(h(3, 4)), false, "subsections only");
  // A subsection before the first section is a top entry of the contents list, so numbers would
  // not match there.
  assert.equal(numbered(h(3, 2, 2)), false);
  assert.equal(numbered(h(3, 2, 2), true), false);
  assert.equal(numbered(h(1, 2, 2)), true, "a page-level heading is not in the contents list");
});

test("an article's opening is section 01, Overview, as the contents list names it", () => {
  assert.deepEqual(sectionNumbering(h(2, 3, 2), true), { numbered: true, overview: true, count: 3 });
  assert.deepEqual(sectionNumbering(h(2, 3, 2), false), { numbered: true, overview: false, count: 2 });
  assert.deepEqual(sectionNumbering(h(2), true), { numbered: true, overview: true, count: 2 }, "an opening and one section");
  assert.deepEqual(sectionNumbering(h(), true), { numbered: false, overview: false, count: 0 }, "an opening alone");
  const opening = (text) => `<nav class="wiki-source-toc"><a href="#a">On this page</a></nav>\n\n<div class="wiki-recovered-article" lang="en">\n\n${text}\n\n## A {#a}\n\nText.\n`;
  assert.equal(hasOverview(opening("You can **restore your wallet**.")), true);
  assert.equal(hasOverview(opening('<span class="wiki-legacy-anchor" id="A" aria-hidden="true">\n</span>')), false, "an empty legacy anchor is not text");
  assert.equal(hasOverview(opening("<!-- a comment --> &#10;")), false, "comments and entities are not text");
  assert.equal(hasOverview(opening("")), false, "the wiki's own contents box does not count");
  assert.equal(hasOverview("Text before\n<h2>A</h2>"), true, "an HTML heading ends the opening too");
  // An article with a section of its own called Overview keeps that one: no second Overview heading.
  const own = [{ depth: 2, text: "Overview" }, { depth: 2, text: "Prerequisites" }];
  assert.deepEqual(sectionNumbering(own, true), { numbered: true, overview: false, count: 2 });
  assert.equal(sectionNumbering([{ depth: 2, text: "Problem" }, { depth: 2, text: " overview " }], true).overview, false);
  // The heading's id is the site's own: no article heading or explicit anchor uses it, so it is unique.
  const articles = [...JSON.parse(readFileSync("src/data/wiki-articles.json", "utf8")).items, ...JSON.parse(readFileSync("src/data/wiki-articles-historical.json", "utf8")).items];
  assert.equal(OVERVIEW_ID, "article-overview");
  assert.ok(articles.every((article) => article.headings.every((heading) => heading.anchor !== OVERVIEW_ID && heading.legacy_id !== OVERVIEW_ID)));
  for (const file of readdirSync("src/content/docs/wiki")) assert.doesNotMatch(readFileSync(`src/content/docs/wiki/${file}`, "utf8"), /id="article-overview"|\{#article-overview\}/, file);
  // The heading above the opening, only when Overview is numbered; rendered by the page, not stored in
  // the article, and left out of search.
  const overviewHeading = history.indexOf('{numbering.overview && <h2 id={OVERVIEW_ID} class="article-overview" data-pagefind-ignore>Overview</h2>}');
  assert.notEqual(overviewHeading, -1);
  assert.ok(overviewHeading > history.indexOf("prominent-checks") && overviewHeading < history.indexOf("<Default>"), "after the boxes, right above the article");
  assert.match(css, /\.article-overview::before \{ content: "01"; content: "01" \/ ""; \}/);
  assert.match(css, /\[data-section-numbers="overview"\] \.wiki-recovered-article \{ counter-reset: bd-section 1; \}/, "then the first h2 is 02");
});

test("the article and its rail share the numbering, the timeline scope and the progress line", () => {
  assert.match(columns, /routeSectionNumbering\(Astro\.locals\.starlightRoute\)/);
  assert.match(columns, /data-section-numbers=\{numbering\.numbered \? \(numbering\.overview \? "overview" : ""\) : undefined\}/);
  assert.match(columns, /data-article=\{article \? "" : undefined\}/);
  // The line is in the markup, outside .main-pane, so it works without scripts.
  assert.match(columns, /\{article && <div class="reading-progress" aria-hidden="true"><\/div>\}\s*<div class="main-pane">/);
  // Overview is counted in the lists only when it is numbered in the article.
  assert.match(css, /\[data-section-numbers=""\] :is\(starlight-toc nav, mobile-starlight-toc \.dropdown\) > ul > li \+ li, \[data-section-numbers="overview"\] :is\(starlight-toc nav, mobile-starlight-toc \.dropdown\) > ul > li\) \{ counter-increment: bd-section; \}/);
  assert.match(css, /content: counter\(bd-section, decimal-leading-zero\) \/ "";/, "the numbers are decorative");
  // Green mono in the article, as drawn.
  const number = css.slice(css.indexOf(".article-overview::before {"));
  assert.match(number, /^\.article-overview::before \{\s*content: counter\(bd-section, decimal-leading-zero\);[^}]*color: var\(--bd-ink-green\);\s*font-family: var\(--bd-font-meta, var\(--sl-font-system-mono\)\);/);
});

test("reading progress is a CSS scroll-driven animation, hidden under reduced motion", () => {
  assert.doesNotMatch(script, /reading-progress|addEventListener\("scroll"|ResizeObserver\(request/, "no progress script");
  assert.match(css, /\[data-article\] \{ timeline-scope: --bd-article; \}/);
  assert.match(css, /\.wiki-recovered-article \{ view-timeline: --bd-article block; view-timeline-inset: var\(--sl-nav-height\) 0; \}/);
  const supported = css.slice(css.indexOf("@supports (animation-timeline: view())"));
  // Longhands: the minifier would fold a shorthand and the timeline into a shorthand browsers reject.
  assert.match(supported, /^@supports \(animation-timeline: view\(\)\) \{\s*\.reading-progress \{\s*animation-name: bd-reading-progress;\s*animation-timing-function: linear;\s*animation-fill-mode: both;\s*animation-timeline: --bd-article;\s*animation-range: exit-crossing 0% entry-crossing 100%;\s*\}/);
  // An explicit first keyframe: Safari interpolates an implied one along a curve.
  assert.match(css, /@keyframes bd-reading-progress \{ from \{ transform: scaleX\(0\); \} to \{ transform: scaleX\(1\); \} \}/);
  assert.match(rule(".reading-progress {"), /transform: scaleX\(0\);/, "without scroll-driven animations there is no line");
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{ \.reading-progress \{ display: none; \} \}/);
});

test("the contents marker is placed by CSS anchor positioning, with no script", () => {
  assert.doesNotMatch(script, /aria-current|MutationObserver/, "no marker script");
  assert.match(css, /\[data-article\] starlight-toc a\[aria-current="true"\] \{ anchor-name: --bd-toc-current; \}/);
  const marker = rule("starlight-toc nav > ul::after {");
  assert.match(marker, /position-anchor: --bd-toc-current;\s*top: anchor\(top\);/);
  assert.match(marker, /height: anchor-size\(height\);/);
  // The board's 240 ms power2.out.
  assert.match(css, /--bd-ease-out-soft: cubic-bezier\(0\.25, 0\.46, 0\.45, 0\.94\);/);
  assert.match(marker, /transition: top var\(--bd-dur-base\) var\(--bd-ease-out-soft\), height var\(--bd-dur-base\) var\(--bd-ease-out-soft\);/);
});

test("copy link draws a check in place of the link icon, shows the status and keeps the announcement", () => {
  assert.equal([...title.matchAll(/<Icon name="link" size=\{18\} class="copy-link-icon" \/><Icon name="check" size=\{18\} class="copy-check" draw \/>/g)].length, 1);
  // A heading's link copies its section's address and still goes there.
  assert.match(script, /article\.querySelectorAll<HTMLAnchorElement>\("\.sl-anchor-link"\)\.forEach\(\(link\) => \{\s*link\.addEventListener\("click", \(\) => \{ void copyLink\(link\.previousElementSibling\?\.textContent\?\.trim\(\) \?\? "section", link, link\.hash\); \}\);/);
  assert.match(script, /if \(copied\) delete copied\.dataset\.state;/, "one check at a time");
  // The icon shrinks and fades (opacity and scale), the check draws.
  assert.match(css, /\[data-state="copied"\] \.sl-anchor-icon > svg\) \{ opacity: 0; scale: 0\.7;/);
  assert.match(rule('.sl-anchor-link[data-state="copied"]::before {'), /clip-path: inset\(0\);/);
  // The status line is visible while it has text, and stays in the accessibility tree when empty or
  // when the page's own button shows "Link copied" (Title-Row E).
  assert.match(script, /status\.className = "copy-status";\s*status\.setAttribute\("role", "status"\);/);
  // A new copy clears the last one's status, so a refused copy can't leave "Copied link" on screen.
  assert.match(script, /if \(copied\) delete copied\.dataset\.state;\n    status\.textContent = "";\n    toast\.replaceChildren\(\);/);
  assert.match(rule(".copy-status:empty {"), /padding: 0; opacity: 0\.4; translate: 0 var\(--bd-space-3\);/);
  assert.doesNotMatch(rule(".copy-status:empty {"), /display|visibility/);
  assert.match(css, /body:has\(\[data-copy-page\]\[data-state="copied"\]\) > \.copy-status \{ clip-path: inset\(50%\); opacity: 0; transition: none; \}/);
  assert.match(rule('[data-copy-page][data-state="copied"]::after {'), /content: "Link copied" \/ "";/);
  assert.match(rule('[data-copy-page][data-state="copied"] .copy-check {'), /stroke-dashoffset: 0;/);
  assert.match(rule("[data-copy-page] .copy-check {"), /stroke-dasharray: 1;\s*stroke-dashoffset: -1;/);
  assert.match(css, /:is\(\.docs-icon-button, \.docs-search-copy\)\[data-state\]:not\(\[data-copy-page\]\)::after/, "other copy buttons keep their Copied bubble");
  assert.match(script, /status\.textContent = `Copied link to “\$\{title\}”`;/);
  assert.match(script, /toast\.hidden = false;/, "the failure path still offers the link to copy by hand");
});

test("the arrival wash fades by opacity alone", () => {
  assert.match(css, /:is\(\.sl-heading-wrapper:has\(> :target\), \.wiki-legacy-anchor:target \+ \.sl-heading-wrapper\)::after/);
  // Held while the page scrolls (0.45 s), then 1.4 s of the board's power1.out.
  assert.match(css, /animation: bd-arrival 1\.4s var\(--bd-ease-out-soft\) 0\.45s both;/);
  // #25b135 at 0.24 in the dark theme, 0.12 (the board's #e2f7e2) in the light one.
  assert.match(css, /@keyframes bd-arrival \{ from \{ opacity: var\(--bd-arrival-from\); \} to \{ opacity: 0; \} \}/);
  assert.match(css, /--bd-arrival-from: 0\.24;/);
  assert.match(css, /--bd-arrival-from: 0\.12;/);
});
