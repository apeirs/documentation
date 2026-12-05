// The search dialog's "Recently read" list, the page-not-found search words, and the old-link pages
// (src/lib/recently-read.mjs, src/lib/not-found.mjs, src/lib/legacy-page.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import vm from "node:vm";
import { recentPages, RECENT_STORED } from "../src/lib/recently-read.mjs";
import { searchWordsFromAddress } from "../src/lib/not-found.mjs";
import { legacyDocument, legacyHeadScript, readableId, themeTokenCss, titleSections, TOKENS } from "../src/lib/legacy-page.mjs";
import { buildEarlierArticleRoutes, buildPublicLegacyRoutes, resolveLegacyDestination } from "./lib/legacy-routes.mjs";
import { buildRecoveredAliasRoutes } from "./lib/recovered-link-aliases.mjs";
import { loadIntegration } from "./lib/documentation.mjs";

test("recently read keeps only articles under the site, newest first, without the page being read", () => {
  const stored = JSON.stringify([
    { path: "/documentation/arbitration/", title: "Arbitration" },
    { path: "/documentation/zelle/", title: "  Zelle\n" },
    { path: "/documentation/arbitration/", title: "Arbitration again" },
    { path: "https://example.com/evil/", title: "Elsewhere" },
    { path: "//example.com/evil/", title: "Elsewhere" },
    { path: "/documentation/wiki/../browse/", title: "Not an article" },
    { path: "/documentation/browse/wallet/", title: "Not an article" },
    { path: "/documentation/bisq-easy/", title: 42 },
    { path: "/documentation/bisq-easy/", title: "" },
    null,
    { path: "/documentation/bisq-easy/", title: "Bisq Easy" },
    // Stored before December 2026, at the article's earlier address: read as its address now, once.
    { path: "/documentation/wiki/bisq-easy/", title: "Bisq Easy" },
    { path: "/documentation/wiki/wallet/", title: "Wallet" },
  ]);
  assert.deepEqual(recentPages(stored, { base: "/documentation/", current: "/documentation/zelle/" }), [
    { path: "/documentation/arbitration/", title: "Arbitration" },
    { path: "/documentation/bisq-easy/", title: "Bisq Easy" },
    { path: "/documentation/wallet/", title: "Wallet" },
  ]);
  assert.deepEqual(recentPages(stored, { base: "", current: "/" }), [], "paths under another base are not articles of this site");
  assert.deepEqual(recentPages(JSON.stringify([{ path: "/zelle/", title: "Zelle" }]), { base: "/" }), [{ path: "/zelle/", title: "Zelle" }]);
  assert.deepEqual(recentPages(JSON.stringify([{ path: "/wiki/zelle/", title: "Zelle" }]), { base: "/" }), [{ path: "/zelle/", title: "Zelle" }]);
  for (const broken of [null, "", "not json", "{}", '"text"', "[1,2]"]) assert.deepEqual(recentPages(broken, { base: "/" }), []);
  assert.equal(RECENT_STORED, 4, "three to show plus the page being read");
});

test("page not found searches for the words in the address", () => {
  const words = (path, search, base) => searchWordsFromAddress(path, search, { base });
  assert.equal(words("/Arbitraton/", ""), "Arbitraton");
  assert.equal(words("/documentation/Arbitraton/", "", "/documentation/"), "Arbitraton");
  assert.equal(words("/wiki/last-resort-restre/", ""), "last resort restre");
  assert.equal(words("/index.php", "?title=Trading_rules&action=edit"), "Trading rules");
  assert.equal(words("/M%C3%A9todos_de_pago/", ""), "Métodos de pago");
  assert.equal(words("/bad%E0%A4%A/", ""), "bad%E0%A4%A", "a malformed escape stays readable");
  assert.equal(words("/Category:Teams/old.html", ""), "Category:Teams old");
  assert.equal(words("/", ""), "");
  assert.equal(words("/a/b/c/d/e/f/g/h/", ""), "a b c d e f");
  assert.ok(words(`/${"x".repeat(200)}/`, "").length <= 80);
});

test("the old-link page's head script redirects exactly like resolveLegacyDestination", () => {
  const articles = loadIntegration();
  const originals = buildPublicLegacyRoutes(articles);
  const routes = [...originals, ...buildRecoveredAliasRoutes(articles, originals), ...buildEarlierArticleRoutes(articles).slice(0, 20)];
  const script = new vm.Script(legacyHeadScript());
  let checked = 0;
  for (const route of routes) {
    const config = { base: "/documentation", target: route.target, fragments: route.fragments, autoRedirect: route.autoRedirect ?? true, strictFragments: route.strictFragments ?? false, ...(route.keepHash ? { keepHash: true } : {}) };
    const hashes = ["", "#not-a-known-section", "#Caf%C3%A9_section", ...Object.keys(route.fragments).slice(0, 6).map((id) => `#${encodeURIComponent(id)}`)];
    for (const hash of hashes) {
      let replaced = null;
      const root = { dataset: {} };
      const context = {
        document: { documentElement: root, getElementById: (id) => (id === "legacy-destination" ? { textContent: JSON.stringify(config) } : null), addEventListener() {} },
        location: { hash, replace: (url) => { replaced = url; } },
        localStorage: { getItem: () => "light" },
        matchMedia: () => ({ matches: false }),
        setTimeout: () => 0,
        decodeURIComponent, JSON, Object,
      };
      script.runInNewContext(context);
      assert.equal(replaced, resolveLegacyDestination(config, hash), `${route.path}${hash}`);
      assert.equal(root.dataset.theme, "light");
      assert.equal("redirecting" in root.dataset, replaced !== null);
      checked++;
    }
  }
  assert.ok(checked > 1500, `checked ${checked} addresses`);
});

test("the old-link page's head script applies the theme without storage", () => {
  for (const [stored, light, expected] of [[null, true, "light"], [null, false, "dark"], ["", true, "light"], ["dark", true, "dark"], ["light", false, "light"]]) {
    const root = { dataset: {} };
    vm.runInNewContext(legacyHeadScript(), {
      document: { documentElement: root, getElementById: () => null, addEventListener() {} },
      location: { hash: "", replace() { throw new Error("no redirect without a destination"); } },
      localStorage: { getItem: () => { if (stored === null) throw new Error("blocked"); return stored; } },
      matchMedia: () => ({ matches: light }),
      setTimeout: () => 0,
      JSON, Object, decodeURIComponent,
    });
    assert.equal(root.dataset.theme, expected);
  }
});

test("old-link pages take the site's colours from custom.css", () => {
  const page = readFileSync("src/styles/legacy-page.css", "utf8");
  const used = new Set([...page.matchAll(/var\(--([a-z0-9-]+)\)/g)].map((match) => match[1]));
  assert.ok(used.size > 10, "the page's stylesheet uses the site's tokens");
  assert.deepEqual([...used].filter((name) => !TOKENS.includes(name)), [], "every token the page uses is copied from custom.css");
  const css = themeTokenCss(readFileSync("src/styles/custom.css", "utf8"));
  assert.match(css, /^:root \{ color-scheme: dark; .*--sl-color-bg: oklch\(0\.196 0 0\);/m);
  assert.match(css, /^:root\[data-theme="light"\] \{ color-scheme: light; .*--sl-color-bg: #fbfdfb;/m);
  assert.match(css, /^:root\[data-theme="light"\] \{ .*--bd-focus-ring: #147628;/m, "the same focus ring as the site");
  assert.match(css, /prefers-color-scheme: light\) \{ :root:not\(\[data-theme\]\)/);
  assert.match(css, /--sl-font: "IBM Plex Sans"/);
  assert.throws(() => themeTokenCss(":root { --sl-color-bg: red; }\n:root[data-theme=\"light\"] { }"), /no --/);
});

test("an old title lists each saved section once, named by its heading", () => {
  const headings = new Map([["/arbitration/", [{ depth: 2, slug: "process", text: "Process" }, { depth: 2, slug: "avoiding-fraud", text: "Avoiding Fraud" }]]]);
  const sections = titleSections({
    target: "/arbitration/",
    anchors: ["Process", "process", "Avoiding_Fraud", "avoiding-fraud", "Installation", "Known_issues", "Don.27t_panic"],
    fragments: { Process: "/arbitration/#process", process: "/arbitration/#process", Avoiding_Fraud: "/arbitration/#avoiding-fraud", "avoiding-fraud": "/arbitration/#avoiding-fraud" },
  }, headings);
  assert.deepEqual(sections, [
    { ids: ["Process", "process"], href: "/arbitration/#process", label: "Process" },
    { ids: ["Avoiding_Fraud", "avoiding-fraud"], href: "/arbitration/#avoiding-fraud", label: "Avoiding Fraud" },
    { ids: ["Installation"], href: "/arbitration/", label: "Installation" },
    { ids: ["Known_issues"], href: "/arbitration/", label: "Known issues" },
    { ids: ["Don.27t_panic"], href: "/arbitration/", label: "Don't panic" },
  ]);
  assert.equal(readableId("where-to-go-next"), "Where to go next");
  assert.equal(readableId("Process,_In_Detail"), "Process, In Detail");
  assert.equal(readableId("source-image-3"), "Image 3");

  // On every real old title, no section shows twice and every saved ID is still on the page.
  const routes = buildPublicLegacyRoutes(loadIntegration());
  for (const route of routes) {
    const listed = titleSections(route);
    assert.deepEqual(listed.flatMap((section) => section.ids).sort(), [...route.anchors].sort(), route.path);
  }
  const arbitration = titleSections(routes.find((route) => route.path === "Arbitration"));
  assert.ok(arbitration.length < routes.find((route) => route.path === "Arbitration").anchors.length);
});

test("an old-link page is one whole document: the redirect first, the page for readers without scripts", () => {
  const route = { target: "/zelle/", fragments: { About_Zelle: "/zelle/#about-zelle" } };
  const page = { title: "Zelle & <Co>", sections: [{ ids: ["About_Zelle", "about-zelle"], href: "/zelle/#about-zelle", label: "About Zelle" }] };
  const html = legacyDocument({ route, page, base: "/documentation", site: new URL("https://bisq.wiki"), logo: "/_astro/logo.svg", css: "main { color: red; }", tokens: ":root { }" });
  assert.match(html, /^<!DOCTYPE html>\n<html lang="en"><head>/);
  const json = JSON.parse(html.match(/<script type="application\/json" id="legacy-destination">([^<]*)<\/script>/)[1]);
  assert.deepEqual(json, { base: "/documentation", target: "/zelle/", fragments: route.fragments, autoRedirect: true, strictFragments: false });
  assert.ok(html.indexOf('id="legacy-destination"') < html.indexOf(legacyHeadScript()), "the destination before the script that reads it");
  assert.match(html, /<link rel="canonical" href="https:\/\/bisq\.wiki\/documentation\/zelle\/">/);
  assert.match(html, /<title>Zelle &amp; &lt;Co&gt; \| Bisq documentation<\/title>/);
  assert.equal(html.match(/<h1>/g).length, 1);
  assert.match(html, /<p class="legacy-kicker">Old wiki link<\/p>/);
  assert.match(html, /<li id="About_Zelle"><span id="about-zelle"><\/span><a href="\/documentation\/zelle\/#about-zelle"><span>About Zelle<\/span>/);
  assert.match(html, /<style>main \{ color: red; \}<\/style>/);
  // An article's earlier address: the same sections at the new address, said as a move.
  const moved = legacyDocument({ route: { target: "/zelle/", fragments: {}, keepHash: true, moved: true }, page: { title: "Zelle", sections: [] }, logo: "/l.svg", css: "", tokens: "" });
  assert.deepEqual(JSON.parse(moved.match(/id="legacy-destination">([^<]*)</)[1]), { base: "", target: "/zelle/", fragments: {}, autoRedirect: true, strictFragments: false, keepHash: true });
  assert.match(moved, /<p class="legacy-kicker">Earlier address<\/p>/);
  assert.match(moved, /<p>This article has a new address\.<\/p>/);
  assert.match(moved, />Continue to the article<svg/);
  assert.doesNotMatch(moved, /<details/, "no saved sections to list");
  assert.doesNotMatch(moved, /rel="canonical"[^>]*https:/, "without a site, the canonical address is the path");
  // A destination that would close the script stays inside it.
  assert.doesNotMatch(legacyDocument({ route: { target: "/x/", fragments: { a: "</script><script>alert(1)" } }, page: { title: "x", sections: [] }, logo: "", css: "", tokens: "" }), /<\/script><script>alert/);
});

test("the old-link stylesheet's fonts are the site's, and the build fills in each one's address", () => {
  const css = readFileSync("src/styles/legacy-page.css", "utf8");
  const loader = readFileSync("src/lib/legacy-pages.ts", "utf8");
  const files = [...css.matchAll(/url\("\.\.\/assets\/fonts\/([^"]+)"\)/g)].map((match) => match[1]);
  assert.ok(files.length >= 4);
  for (const file of files) {
    assert.ok(existsSync(`src/assets/fonts/${file}`), file);
    assert.match(loader, new RegExp(`"${file.replaceAll(".", "\\.")}": `), `src/lib/legacy-pages.ts loads ${file}`);
  }
  assert.doesNotMatch(css.replace(/url\("\.\.\/assets\/fonts\/[^"]+"\)/g, ""), /url\(/, "no other file the build would not see");
});
