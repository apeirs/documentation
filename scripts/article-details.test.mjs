// Article details in CSS (design and motion review, 2 Dec 2026): section numbers, reading progress,
// contents marker, copy-link check and arrival wash. What runs in the browser is checked by
// npm run design-check and the motion checks; these tests keep the pieces wired as described.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { numberedSections } from "./lib/section-numbers.mjs";

const css = readFileSync("src/styles/custom.css", "utf8");
const script = readFileSync("src/scripts/article-experience.ts", "utf8");
const columns = readFileSync("src/components/TwoColumnContent.astro", "utf8");
const title = readFileSync("src/components/PageTitle.astro", "utf8");
const h = (...depths) => depths.map((depth) => ({ depth }));
/** The declarations of the first rule whose selector contains `selector`. */
const rule = (selector) => {
  const start = css.indexOf(selector);
  assert.notEqual(start, -1, `custom.css has a rule for ${selector}`);
  return css.slice(css.indexOf("{", start) + 1, css.indexOf("}", start));
};

test("sections are numbered only when an article has two or more and the contents list starts with one", () => {
  assert.equal(numberedSections(h(2, 3, 2)), true);
  assert.equal(numberedSections(h(2, 2, 3, 4, 2)), true);
  assert.equal(numberedSections(h(2)), false, "one section");
  assert.equal(numberedSections(h()), false, "no headings");
  assert.equal(numberedSections(h(3, 4)), false, "subsections only");
  // A subsection before the first section is a top entry of the contents list, so numbers would
  // not match there.
  assert.equal(numberedSections(h(3, 2, 2)), false);
  assert.equal(numberedSections(h(1, 2, 2)), true, "a page-level heading is not in the contents list");
});

test("the article and its rail share the numbering, the timeline scope and the progress line", () => {
  assert.match(columns, /numberedSections\(headings\)/);
  assert.match(columns, /data-section-numbers=\{numbered \? "" : undefined\}/);
  assert.match(columns, /data-article=\{article \? "" : undefined\}/);
  // The line is in the markup, outside .main-pane, so it works without scripts.
  assert.match(columns, /\{article && <div class="reading-progress" aria-hidden="true"><\/div>\}\s*<div class="main-pane">/);
  assert.match(css, /\[data-section-numbers\] starlight-toc nav > ul > li \+ li/);
  assert.match(css, /content: counter\(bd-section, decimal-leading-zero\) \/ "";/, "the numbers are decorative");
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
  assert.match(marker, /transition: top var\(--bd-dur-base\) var\(--bd-ease-standard\), height var\(--bd-dur-base\) var\(--bd-ease-standard\);/);
});

test("copy link draws a check in place of the link icon and keeps the announcement", () => {
  assert.equal([...title.matchAll(/<Icon name="link" size=\{18\} class="copy-link-icon" \/><Icon name="check" size=\{18\} class="copy-check" draw \/>/g)].length, 2);
  assert.match(rule('[data-copy-page][data-state="copied"] .copy-check {'), /stroke-dashoffset: 0;/);
  assert.match(rule("[data-copy-page] .copy-check {"), /stroke-dasharray: 1;\s*stroke-dashoffset: -1;/);
  assert.match(css, /:is\(\.docs-icon-button, \.docs-search-copy\)\[data-state\]:not\(\[data-copy-page\]\)::after/, "other copy buttons keep their Copied bubble");
  assert.match(script, /status\.textContent = `Copied link to “\$\{title\}”`;/);
  assert.match(script, /toast\.hidden = false;/, "the failure path still offers the link to copy by hand");
});

test("the arrival wash fades by opacity alone", () => {
  assert.match(css, /:is\(\.sl-heading-wrapper:has\(> :target\), \.wiki-legacy-anchor:target \+ \.sl-heading-wrapper\)::after/);
  assert.match(css, /animation: bd-arrival 1\.4s ease-out;/);
  assert.match(css, /@keyframes bd-arrival \{ from \{ opacity: 0\.24; \} to \{ opacity: 0; \} \}/);
});
