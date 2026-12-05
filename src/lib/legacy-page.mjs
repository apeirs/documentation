// Build-time helpers for the old-link pages (src/pages/[...legacy].astro, [...oldTitle].html.ts): old
// wiki titles such as /Arbitration/ and earlier article addresses such as /wiki/arbitration/ that send
// the reader on to the article. Those pages stand alone (no Starlight layout), so this module writes
// the whole page (legacyDocument()), with the site's colours and the redirect that runs in <head>.
import { normalizeFragment, resolveLegacyDestination } from "../../scripts/lib/legacy-routes.mjs";
import { icon } from "../icons/icon.mjs";
import { arrowRight, chevronRight } from "../icons/lucide.mjs";

/**
 * The script that runs first in <head>, before anything is painted: it applies the reader's theme as
 * the site does (the stored "starlight-theme", else the system's), then resolves the address and its
 * #fragment with resolveLegacyDestination() from scripts/lib/legacy-routes.mjs (the same code, inlined)
 * and replaces the page with the destination. While it leaves, the page stays blank in the reader's
 * theme; if the destination has not opened after 3 seconds the page shows itself.
 */
export function legacyHeadScript() {
  return `(() => {
const root = document.documentElement;
let stored = null;
try { stored = localStorage.getItem("starlight-theme"); } catch {}
root.dataset.theme = stored === "light" || stored === "dark" ? stored : matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
${normalizeFragment.toString()}
${resolveLegacyDestination.toString()}
let next = null;
try { next = resolveLegacyDestination(JSON.parse(document.getElementById("legacy-destination").textContent), location.hash); } catch {}
if (!next) return;
root.dataset.redirecting = "";
setTimeout(() => { delete root.dataset.redirecting; }, 3000);
document.addEventListener("DOMContentLoaded", () => document.getElementById("continue-to-guide")?.setAttribute("href", next));
location.replace(next);
})();`;
}

/** The colour, type and spacing tokens these pages use, as custom.css defines them. */
export const TOKENS = [
  "sl-color-bg", "sl-color-bg-sidebar", "bd-raised", "sl-color-text", "sl-color-gray-2", "sl-color-gray-3",
  "sl-color-text-accent", "sl-color-accent", "sl-color-accent-low", "bd-accent-hover", "bd-on-accent",
  "sl-color-hairline-light", "sl-color-hairline", "bd-control-line",
  "sl-font", "bd-fs-xs", "bd-fs-sm", "bd-fs-ui", "bd-fs-body", "bd-fs-h1", "bd-lh-sm", "bd-lh-body", "bd-lh-h1",
  "bd-space-1", "bd-space-2", "bd-space-3", "bd-space-4", "bd-space-5", "bd-space-6", "bd-space-7", "bd-space-8",
  "bd-radius-sm", "bd-radius-md", "bd-radius-lg", "bd-dur-fast", "bd-ease-standard", "bd-focus-ring",
];

/** The declarations of the first `selector { … }` rule in `css`. */
function ruleBody(css, selector) {
  const start = css.indexOf(`${selector} {`);
  if (start === -1) throw new Error(`custom.css has no ${selector} rule`);
  return css.slice(start + selector.length + 2, css.indexOf("}", start));
}

/**
 * The site's design tokens (dark by default, light under data-theme="light" and, without scripts,
 * for a light system), copied from custom.css when the site is built, so these pages keep the
 * site's palette when it changes.
 */
export function themeTokenCss(siteCss) {
  const pick = (body) => TOKENS.flatMap((name) => {
    const value = body.match(new RegExp(`--${name}:\\s*([^;]+);`))?.[1]?.trim();
    return value ? [`--${name}: ${value};`] : [];
  }).join(" ");
  const dark = pick(ruleBody(siteCss, ":root"));
  const light = pick(ruleBody(siteCss, ':root[data-theme="light"]'));
  for (const name of TOKENS) if (!dark.includes(`--${name}:`)) throw new Error(`custom.css :root has no --${name}`);
  return [
    `:root { color-scheme: dark; ${dark} }`,
    `:root[data-theme="light"] { color-scheme: light; ${light} }`,
    `@media (prefers-color-scheme: light) { :root:not([data-theme]) { color-scheme: light; ${light} } }`,
  ].join("\n");
}

/** An old section ID as words: Process,_In_Detail → "Process, In Detail"; where-to-go-next → "Where to go next". */
export function readableId(id) {
  let text = id;
  // MediaWiki wrote some characters in IDs as .XX (Don.27t for Don't).
  try { text = decodeURIComponent(text.replace(/\.([0-9A-F]{2})/g, "%$1")); } catch { /* keep as written */ }
  // The site's own figure IDs (source-image-3) from the earlier preview.
  const figure = /^source-image-(\d+)$/.exec(text);
  if (figure) return `Image ${figure[1]}`;
  if (/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(text)) {
    text = text.replaceAll("-", " ");
    return text.charAt(0).toUpperCase() + text.slice(1);
  }
  return text.replaceAll("_", " ").trim();
}

/** Of several IDs for one section, the one as the wiki wrote it (capitals or underscores) rather than a slug. */
const preferredId = (ids) => ids.find((id) => /[A-Z_]/.test(id)) ?? ids[0];

/**
 * The saved sections of an old wiki title, each listed once. The wiki's ID (Avoiding_Fraud) and the
 * slug (avoiding-fraud) of one section lead to the same place, so they form one entry, named by the
 * heading it leads to; every ID stays on the entry so a saved #fragment still finds it without scripts.
 */
export function titleSections({ anchors = [], fragments = {}, target }, headingsByRoute = new Map()) {
  const groups = new Map();
  for (const id of anchors) {
    const href = fragments[id] || target;
    const [path, fragment] = href.split("#");
    const heading = fragment ? headingsByRoute.get(path)?.find((item) => item.slug === fragment) : undefined;
    // Sections without a heading of their own (they lead to the top of the article) stay apart by name.
    const key = heading ? href : `${href}\n${normalizeFragment(id)}`;
    if (!groups.has(key)) groups.set(key, { ids: [], href, heading: heading?.text?.trim() });
    groups.get(key).ids.push(id);
  }
  return [...groups.values()].map(({ ids, href, heading }) => ({ ids, href, label: heading || readableId(preferredId(ids)) }));
}

const escapeHtml = (value) => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

/**
 * The old-link page for one old address, as a whole HTML document. The same page is written as a
 * folder (Last_resort_restore/index.html) or, where the address differs from an article's only in
 * letter case, as a file (Zelle.html): scripts/lib/old-addresses.mjs.
 * - route: the old address (scripts/lib/old-addresses.mjs): target, fragments, autoRedirect,
 *   strictFragments, keepHash, moved (an article's earlier address rather than a wiki title);
 * - page: { title, sections } (titleSections());
 * - base: the site's base path without its last slash; site: the site's origin (Astro.site), if set;
 * - logo: the logo's address; css: the page's stylesheet (src/styles/legacy-page.css with its fonts'
 *   addresses); tokens: themeTokenCss() of the site's custom.css.
 */
export function legacyDocument({ route, page, base = "", site, logo, css, tokens }) {
  const { target, fragments, autoRedirect = true, strictFragments = false, keepHash = false, moved = false, removed } = route;
  const href = `${base}${target}`;
  const canonical = site ? new URL(href, site).href : href;
  const configuration = JSON.stringify({ base, target, fragments, autoRedirect, strictFragments, ...(keepHash ? { keepHash } : {}) }).replace(/</g, "\\u003c");
  const arrow = icon(arrowRight, { size: 18 });
  const sections = page.sections.length === 0 ? "" : `<details open><summary>${icon(chevronRight, { size: 16 })}Find a saved section</summary><ul class="legacy-list legacy-sections">${page.sections.map((section) => `<li id="${escapeHtml(section.ids[0])}">${section.ids.slice(1).map((id) => `<span id="${escapeHtml(id)}"></span>`).join("")}<a href="${escapeHtml(`${base}${section.href}`)}"><span>${escapeHtml(section.label)}</span>${arrow}</a></li>`).join("")}</ul></details>`;
  return [
    "<!DOCTYPE html>",
    '<html lang="en"><head>',
    '<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="dark light">',
    // First, before anything paints: the reader's theme, then the redirect (legacyHeadScript()).
    `<script type="application/json" id="legacy-destination">${configuration}</script>`,
    `<script>${legacyHeadScript()}</script>`,
    '<meta name="robots" content="noindex,follow">',
    `<title>${escapeHtml(page.title)} | Bisq documentation</title>`,
    `<link rel="icon" type="image/x-icon" href="${escapeHtml(`${base}/favicon.ico`)}">`,
    autoRedirect ? `<link rel="canonical" href="${escapeHtml(canonical)}">` : "",
    `<style>${tokens}</style>`,
    `<style>${css}</style>`,
    "</head><body data-pagefind-ignore>",
    `<header class="legacy-header"><a href="${escapeHtml(`${base}/`)}"><img src="${escapeHtml(logo)}" width="98" height="34" alt="Bisq"><span>Documentation</span></a></header>`,
    "<main>",
    `<p class="legacy-kicker">${moved ? "Earlier address" : "Old wiki link"}</p>`,
    `<h1>${escapeHtml(page.title)}</h1>`,
    `<p>${removed ? "This page was removed from the wiki." : moved ? "This article has a new address." : "This topic is now part of the original documentation."}</p>`,
    `<p><a id="continue-to-guide" class="legacy-primary" href="${escapeHtml(href)}">${removed ? `Continue to ${escapeHtml(removed.label)}` : `Continue to the ${moved ? "article" : "original article"}`}${arrow}</a></p>`,
    sections,
    "</main></body></html>",
    "",
  ].join("\n");
}
