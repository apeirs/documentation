// The search dialog's opening and closing, and results arriving (src/styles/search.css, with the
// replacement mark in src/scripts/search-results.ts). The motion itself is checked in a browser; these
// tests keep the rules that are easy to break by editing one file without the other.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync("src/styles/search.css", "utf8");
const results = readFileSync("src/scripts/search-results.ts", "utf8");
const morph = readFileSync("src/scripts/search-morph.ts", "utf8");
const onOpen = readFileSync("src/scripts/pagefind-ui-on-open.ts", "utf8");
const pagefind = readFileSync("node_modules/@pagefind/default-ui/npm_dist/mjs/ui-core.mjs", "utf8");

/** The declarations of the first rule with this exact selector list, optionally inside one at-rule's block. */
function rule(selector, within = "") {
  const scope = within ? block(within) : css;
  const start = scope.indexOf(`${selector} {`);
  assert.ok(start >= 0, `search.css has a rule for ${selector}${within ? ` inside ${within}` : ""}`);
  return block(selector, scope.slice(start));
}
/** The text between the braces that follow `head` (balanced, so nested rules stay inside). */
function block(head, text = css) {
  const at = text.indexOf(`${head} {`);
  assert.ok(at >= 0, `search.css has ${head}`);
  let depth = 0;
  for (let i = text.indexOf("{", at); i < text.length; i += 1) {
    if (text[i] === "{") depth += 1;
    if (text[i] === "}" && --depth === 0) return text.slice(text.indexOf("{", at) + 1, i);
  }
  throw new Error(`unbalanced braces after ${head}`);
}
const noPreference = "@media (prefers-reduced-motion: no-preference)";

test("without a field to come from, the dialog opens in --bd-dur-base with the standard curve and closes in --bd-dur-fast with the exit curve", () => {
  const closed = rule("site-search dialog");
  assert.match(closed, /--docs-search-dur: var\(--bd-dur-fast\);/);
  assert.match(closed, /--docs-search-ease: var\(--bd-ease-exit\);/);
  assert.match(closed, /--docs-search-from: translateY\(calc\(-1\.5 \* var\(--bd-space-1\)\)\) scale\(0\.985\);/, "6 px nearer the field and 1.5 % smaller");
  const open = rule("site-search dialog[open]");
  assert.match(open, /--docs-search-dur: var\(--bd-dur-base\);/);
  // The standard curve starts gently; the enter curve put the dialog and the backdrop at half opacity
  // in the first frame.
  assert.match(open, /--docs-search-ease: var\(--bd-ease-standard\);/);
  const both = rule("site-search dialog, site-search dialog::backdrop");
  assert.match(both, /transition: opacity var\(--docs-search-dur\) var\(--docs-search-ease\), transform var\(--docs-search-dur\) var\(--docs-search-ease\) !important;/);
  const fadeOut = rule("site-search dialog, site-search dialog::backdrop", "@supports (overlay: auto)");
  assert.match(fadeOut, /overlay var\(--docs-search-dur\) allow-discrete, display var\(--docs-search-dur\) allow-discrete !important;/,
    "the dialog stays in the top layer while it fades out, only where overlay can transition");
  assert.match(rule("site-search dialog[open], site-search dialog[open]::backdrop"), /@starting-style \{ opacity: 0; \}/);
});

test("only opacity changes under reduced motion: the travel and the stagger need no-preference", () => {
  const motion = block(noPreference, css.slice(css.indexOf("site-search dialog {")));
  assert.match(motion, /site-search dialog \{ transform: var\(--docs-search-from\); \}/);
  assert.match(motion, /@starting-style \{ transform: var\(--docs-search-from\); \}/);
  const outside = css.replace(new RegExp(`${noPreference.replace(/[()]/g, "\\$&")} \\{[\\s\\S]*?\\n\\}\\n`, "g"), "").split("\n");
  const lines = (pattern) => outside.filter((line) => pattern.test(line)).map((line) => line.trim());
  assert.deepEqual(lines(/[{;]\s*transform: var\(--docs-search-from\)/), [], "the dialog moves only without the reduced-motion preference");
  assert.deepEqual(lines(/--docs-result-step: \d/), [], "results arrive together under reduced motion");
  assert.deepEqual(lines(/@starting-style \{[^}]*transform/), [], "no starting transform outside no-preference");
});

test("results arrive 30 ms apart, counted from the first result of each batch Pagefind adds", () => {
  const result = rule("#starlight__search .pagefind-ui__result");
  assert.match(result, /opacity var\(--bd-dur-base\) var\(--bd-ease-enter\) calc\(var\(--docs-result-step, 0\) \* 30ms\)/);
  assert.match(result, /@starting-style \{ opacity: 0; \}/);
  const steps = [...block(noPreference, css.slice(css.indexOf("#starlight__search .pagefind-ui__result {"))).matchAll(/\.pagefind-ui__result:nth-child\(([^)]*)\) \{ --docs-result-step: (\d); \}/g)].map(([, nth, step]) => [nth, Number(step)]);
  assert.deepEqual(steps, [["5n + 2", 1], ["5n + 3", 2], ["5n + 4", 3], ["5n", 4]]);
  // The batches are Pagefind's page size: its default of 5, which nothing here changes.
  assert.match(pagefind, /let pageSize = opts\.pageSize \?\? 5;/, "Pagefind's default page size is still 5");
  assert.doesNotMatch(onOpen, /pageSize|page_size/, "pagefind-ui-on-open.ts keeps Pagefind's page size");
});

test("results that replace results on screen swap at once", () => {
  assert.match(rule("#starlight__search .pagefind-ui__result[data-docs-swap]"), /transition: none !important;/);
  assert.match(results, /result\.toggleAttribute\("data-docs-swap", true\)/, "search-results.ts marks them");
  assert.match(results, /requestAnimationFrame\(\(\) => \{ replacing = false; \}\)/, "until the next frame paints");
});

test("a click on a search field turns the field into the dialog", () => {
  // search-morph.ts loads with search-results.ts, which pagefind-ui-on-open.ts loads on intent.
  assert.match(results, /^import "\.\/search-morph";$/m);
  assert.match(morph, /if \(!event\.isTrusted/, "the header button clicked from script doesn't replace the field the reader clicked");
  assert.match(morph, /dialog\.showModal = function/, "only this dialog's showModal is wrapped");
  assert.doesNotMatch(morph, /prototype\.showModal =/, "the prototype stays as it is");
  assert.match(morph, /matchMedia\("\(prefers-reduced-motion: reduce\)"\)/, "reduced motion keeps the fade");
  assert.match(morph, /\.animate\(/, "Web Animations, no GSAP");
  assert.doesNotMatch(morph, /scale\(/, "the dialog moves and its clip opens; nothing scales, so no text stretches");
  assert.match(morph, /clipPath: start \}, \{ transform: "translate\(0px, 0px\)", clipPath: end \}/);
  assert.match(morph, /removeAttribute\("data-docs-morph-source"\)/, "the field shows again when the dialog closes");
  // While the script moves the dialog, CSS neither fades nor moves it (a CSS transition would override
  // the animation); the backdrop takes --bd-dur-slow; the field is hidden with opacity, so the dialog
  // can still return focus to it.
  assert.match(rule("site-search dialog[open][data-docs-morph]"), /--docs-search-dur: var\(--bd-dur-slow\);/);
  assert.match(css, /site-search dialog\[open\]\[data-docs-morph\] \{\n  @starting-style \{ opacity: 1; \}\n\}/);
  const motion = block(noPreference, css.slice(css.indexOf("site-search dialog {")));
  assert.match(motion, /site-search dialog\[data-docs-morph\] \{ transform: none; \}/);
  assert.match(motion, /site-search dialog\[open\]\[data-docs-morph\] \{\n    @starting-style \{ transform: none; \}/);
  assert.match(rule("[data-docs-morph-source]"), /^ opacity: 0 !important; $/);
});

test("nothing for the search motion loads before search: no GSAP in the search scripts", () => {
  for (const [name, text] of [["pagefind-ui-on-open.ts", onOpen], ["search-results.ts", results], ["search-morph.ts", morph]]) {
    assert.doesNotMatch(text, /from "gsap|import\("gsap|\.\/motion/, `${name} uses CSS for the search motion`);
  }
});
