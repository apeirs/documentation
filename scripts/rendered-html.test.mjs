import test from "node:test";
import assert from "node:assert/strict";
import { assertVerifiedVersions, installedVersions, verifiedWith } from "./lib/render-markdown.mjs";
import { builtArticleProblems, docsEntryProblems, pageChromeProblems, pageFileProblems, publicFileProblems } from "./lib/built-pages.mjs";
import { documentParser, htmlParser } from "./lib/rendered-html.mjs";

// The built-page checks (scripts/lib/built-pages.mjs) on parsed HTML (scripts/lib/rendered-html.mjs).
const parse = await htmlParser();
const nodes = (html) => parse(html).nodes;

test("HTML that would change the page around the article is found", () => {
  assert.equal(parse("<p>a <b>b</b></p><div>x</div>").selfContained, true);
  // An omitted </p> or </li> closes where the page would close it.
  assert.equal(parse("<p>a<ul><li>x</ul>").selfContained, true);
  for (const html of ["<div>open", "</div><p>after</p>", "<p>a <b>bold", '<p><a href="https://example.org">link</p>', "<span>open", "<table><tr><td>x"]) {
    assert.equal(parse(html).selfContained, false, html);
  }
});

// Review findings (PR #188): a fragment parse dropped what a browser applies to the page.
test("tags that act on the page's own html, head, body or main element are found", () => {
  for (const [html, problem] of [
    ['Bisq is a <body onload="alert(1)">project', /<body> tag/],
    ['<html hidden style="display:none">', /<html> tag/],
    ["<body inert>", /<body> tag/],
    ['There is no CEO.<body onpageshow="document.title=\'pwned\'"> True', /<body> tag/],
    ['<body dir="rtl" style="unicode-bidi:bidi-override">', /<body> tag/],
    ["</body></html>after", /<\/body> tag/],
    ["There is no CEO.</main> True Names", /<\/main> tag/],
    ["<frameset><frame></frameset>", /<frameset> tag/],
    ["<head><title>x</title></head>", /<head> tag/],
    ["x</HEAD>y", /<\/head> tag/],
  ]) {
    const result = parse(`<div class="wiki-recovered-article"><p>${html}</p></div>`);
    assert.equal(result.selfContained, false, html);
    assert.match(result.problem, problem, html);
  }
  // The parse itself sees the page's elements: <body> adds its attributes to the page, </main> moves text out.
  assert.equal(parse("<p>a<BODY onload=x>b</p>".replace("BODY", "bOdY")).selfContained, false);
  // Look-alike tags are fine; any </main> is refused, even one closing a <main> of the article's own.
  assert.equal(parse("<header>x</header><p>a <bodyguard>b</bodyguard></p>").selfContained, true);
  assert.equal(parse("<main>y</main>").selfContained, false);
});

test("a built article page must show exactly the checked article, with IDs unique on the page", async () => {
  const parseDocument = await documentParser();
  const article = '<div class="wiki-recovered-article" lang="en"><p id="note">Text</p></div>';
  const page = (content, extra = "") => parseDocument(`<!doctype html><html><head></head><body><main><div class="sl-markdown-content">${content}</div>${extra}</main></body></html>`);
  assert.deepEqual(builtArticleProblems(page(article), nodes(article)), []);
  assert.deepEqual(builtArticleProblems(page(article.replace("Text", "Other text")), nodes(article)), ["the page does not show the article as the gate checked it"]);
  // An article ID the page's own scripts use (src/pages/[...legacy].astro reads #legacy-destination).
  assert.deepEqual(builtArticleProblems(page(article.replace('id="note"', 'id="legacy-destination"'), '<script type="application/json" id="legacy-destination">[]</script>'), nodes(article.replace('id="note"', 'id="legacy-destination"'))), ["IDs used more than once on the page: #legacy-destination"]);
  assert.deepEqual(pageFileProblems(["404.astro", "[...legacy].astro", "saved-wiki-links.json.ts"]), []);
  assert.match(pageFileProblems(["wiki/teams/index.html"])[0], /src\/pages\/wiki\/teams\/index\.html is not a known page file/);
});

// Review round 2 (PR #188).
test("noscript and template are refused: a browser shows them differently than the check sees them", () => {
  for (const html of ['<p>Visible<template shadowrootmode="open">Shown instead</template></p>', "<noscript><p>Shown without scripts only</p></noscript>", "<template><p>x</p></template>"]) {
    const result = parse(`<div class="wiki-recovered-article">${html}</div>`);
    assert.equal(result.selfContained, false, html);
    assert.match(result.problem, /has a <(?:noscript|template)> element, which a browser shows differently/);
  }
});

test("only an article's own file publishes at its route, with known front matter", () => {
  // An article, src/content/docs/wiki/teams.md, is published at /teams/ (scripts/lib/article-routes.mjs);
  // its front matter's slug names its file. Its earlier address, wiki/teams, is an old address.
  const wiki = { id: "teams", filePath: "src/content/docs/wiki/teams.md", frontmatter: { title: "Teams", slug: "wiki/teams", tableOfContents: false } };
  const browse = { id: "browse", filePath: "src/content/docs/browse/index.md", frontmatter: { title: "Browse", description: "x" } };
  const home = { id: "index", filePath: "src/content/docs/index.mdx", frontmatter: { title: "Home", prev: false, next: false } };
  assert.deepEqual(docsEntryProblems([wiki, browse, home], ["Arbitration", "wiki/teams"]), []);
  // The confirmed attack: a docs entry elsewhere with slug "wiki/teams/index" and a head script, now
  // at the article's earlier address.
  const shadow = { id: "wiki/teams/index", filePath: "src/content/docs/zz/teams-shadow.md", frontmatter: { title: "Teams", slug: "wiki/teams/index", head: [{ tag: "script", content: "x" }] } };
  const problems = docsEntryProblems([wiki, shadow], ["wiki/teams"]);
  assert.ok(problems.some((problem) => /zz\/teams-shadow\.md: only articles may set a slug/.test(problem)), problems.join("\n"));
  assert.ok(problems.some((problem) => /sets head in its front matter/.test(problem)));
  assert.ok(problems.some((problem) => /teams-shadow\.md is published at \/wiki\/teams\/, an old wiki address or alias/.test(problem)));
  // An article file published at another address, or with a slug that names another file.
  assert.match(docsEntryProblems([{ ...wiki, id: "elsewhere" }]).join("\n"), /wiki\/teams\.md is published at \/elsewhere\/, not at the route its path gives it \(\/teams\/\)/);
  assert.match(docsEntryProblems([{ ...wiki, frontmatter: { title: "Teams", slug: "wiki/other" } }]).join("\n"), /its slug is "wiki\/other"; an article's slug must name its file/);
  // A page at the top of the site next to an article of the same name.
  assert.match(docsEntryProblems([wiki, { id: "teams", filePath: "src/content/docs/teams.md", frontmatter: { title: "x" } }]).join("\n"), /are both published at \/teams\//);
  // An entry at an old wiki address, and an MDX entry nobody knows.
  assert.match(docsEntryProblems([{ id: "teams", filePath: "src/content/docs/Teams.md", frontmatter: { title: "x" } }], ["Teams"]).join("\n"), /an old wiki address or alias/);
  assert.match(docsEntryProblems([{ id: "x", filePath: "src/content/docs/x.mdx", frontmatter: { title: "x" } }]).join("\n"), /not a Markdown docs entry or a known MDX entry/);
  // Review round 3: only the two known MDX pages may hold module statements.
  for (const content of ['import config from "virtual:starlight/user-config";\n', "export const tamper = 1;\n", 'import "../x.js";\n']) {
    assert.match(docsEntryProblems([{ id: "review", filePath: "src/content/docs/review.md", frontmatter: { title: "x" }, content }]).join("\n"), /has an import or export statement/, content);
  }
  assert.deepEqual(docsEntryProblems([{ id: "review", filePath: "src/content/docs/review.md", frontmatter: { title: "x" }, content: "export PATH=/opt/bisq\nImport your wallet.\n" }]), []);
});

test("public/ holds only known entries and no HTML", () => {
  assert.deepEqual(publicFileProblems(["favicon.ico", "fonts/x.woff2", "media/wiki/a.png"]), []);
  assert.match(publicFileProblems(["wiki-source/teams.json"])[0], /not under a known public entry/);
  // The confirmed attack: public/Teams/index.html replaced the old wiki address /Teams/.
  assert.match(publicFileProblems(["Teams/index.html"])[0], /public\/Teams\/index\.html is not under a known public entry/);
  assert.match(publicFileProblems(["media/x/index.html"])[0], /not a file type public\/media may hold/);
  // Review round 3 (public-svg): an SVG with a script and a form, and an XHTML file, under fonts/.
  assert.equal(publicFileProblems(["fonts/wallet-recovery.svg", "fonts/wallet-recovery.xht", "fonts/OFL.txt"]).length, 2);
});

test("what runs or loads around the content is the same on every article page", async () => {
  const parseDocument = await documentParser();
  const page = (extra = "") => parseDocument(`<!doctype html><html><head><script type="module" src="/_astro/page.js"></script><link rel="stylesheet" href="/_astro/a.css">${extra}</head><body><div class="sl-markdown-content"><p>x</p></div><script type="application/json" id="d">[]</script></body></html>`);
  assert.deepEqual(pageChromeProblems(new Map([["a", page()], ["b", page()], ["c", page('<script type="module" src="/_astro/TableOfContents.astro_astro_type_script_index_0_lang.Abc.js"></script>')]])), []);
  for (const extra of ["<script>document.title='pwned'</script>", '<meta http-equiv="refresh" content="0;url=https://evil.example">', '<base href="https://evil.example/">']) {
    assert.match(pageChromeProblems(new Map([["a", page()], ["b", page(extra)]])).join("\n"), /^b has what other article pages do not/, extra);
  }
});

test("the offline renderer runs on the package versions it was checked against", () => {
  assert.deepEqual(installedVersions(), verifiedWith);
  assert.deepEqual(assertVerifiedVersions(), verifiedWith);
  assert.throws(() => assertVerifiedVersions(process.cwd(), { ...verifiedWith, astro: "0.0.0" }), /checked with astro 0\.0\.0, but astro 7\.\d+\.\d+ is installed\. It uses Astro internals/);
});
