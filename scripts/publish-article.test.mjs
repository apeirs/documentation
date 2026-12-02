import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
// yaml comes with Astro and Starlight.
import { parse } from "yaml";
import {
  FORM_FIELDS, FORM_TITLE_PREFIX, MANIFEST, PublishRefusal,
  addHeadingIds, appendManifestEntry, articleFile, parseIssueForm, planArticle, publishers, sectionIds, slugify,
} from "./lib/publish-article.mjs";
import { verifyNewArticles } from "./lib/new-articles.mjs";
import { sections } from "./lib/documentation.mjs";
import { createSiteMarkdownRenderer } from "./lib/render-markdown.mjs";

const json = (path) => JSON.parse(readFileSync(path, "utf8"));
// Main's files, as the publish workflow reads them from its checkout (scripts/lib/publish-article-github.mjs).
const main = {
  groups: json("src/data/article-groups.json").groups,
  recovered: json("src/data/wiki-articles.json").items,
  historical: json("src/data/wiki-articles-historical.json").items,
  manifestText: readFileSync(MANIFEST, "utf8"),
  files: readdirSync("src/content/docs/wiki"),
  codeowners: readFileSync(".github/CODEOWNERS", "utf8"),
};
const TODAY = "2026-12-02";
const SAMPLE = [
  "Gift cards can pay for bitcoin. See [Zelle](../zelle/) for another method.",
  "",
  "## How it works",
  "",
  "The buyer sends the code.",
  "",
  "### Seller's checklist",
  "",
  "- Check the code.",
  "",
  "```sh",
  "## not a heading",
  "```",
  "",
  "## How it works",
  "",
  "Again, for the seller.",
  "",
  "## Fees {#fees}",
  "",
  "None.",
].join("\n");

/** An issue body as GitHub writes it for the form. */
const formBody = ({ title = "Paying with gift cards", section = "Trading", description = "How to pay for bitcoin with a gift card.", text = SAMPLE } = {}, eol = "\n") =>
  [`### ${FORM_FIELDS.title}`, "", title, "", `### ${FORM_FIELDS.section}`, "", section, "", `### ${FORM_FIELDS.description}`, "", description, "", `### ${FORM_FIELDS.text}`, "", text].join("\n").replaceAll("\n", eol);
const plan = (fields = {}, options = {}) => planArticle(parseIssueForm(formBody(fields)), { main, today: TODAY, ...options });
const refusal = (fn, pattern) => assert.throws(fn, (error) => error instanceof PublishRefusal && pattern.test(error.message));

test("the form's answers are read with LF or CRLF line ends, and ### inside the article stays article text", () => {
  for (const eol of ["\n", "\r\n"]) {
    const fields = parseIssueForm(formBody({ text: "Intro.\n\n### Article text\n\n### Section\n\nStill the article." }, eol));
    assert.deepEqual(fields, {
      title: "Paying with gift cards",
      section: "Trading",
      description: "How to pay for bitcoin with a gift card.",
      text: "Intro.\n\n### Article text\n\n### Section\n\nStill the article.",
    });
  }
});

test("blank lines around the article are dropped; the text itself and its indentation stay", () => {
  const body = formBody({ text: "\n\n    indented code\n\nText with two trailing spaces  \nnext line\n\n\n" });
  assert.equal(parseIssueForm(body).text, "    indented code\n\nText with two trailing spaces  \nnext line");
});

test("_No response_ counts as empty, and an empty field is refused", () => {
  const fields = parseIssueForm(formBody({ description: "_No response_", text: "_No response_" }));
  assert.equal(fields.description, "");
  assert.equal(fields.text, "");
  refusal(() => planArticle(fields, { main, today: TODAY }), /"Description" is empty/);
  refusal(() => plan({ title: "_No response_" }), /"Article title" is empty/);
  refusal(() => parseIssueForm("Just some text"), /no "Article title" field/);
  refusal(() => parseIssueForm(formBody().replace(`### ${FORM_FIELDS.description}`, "### Summary")), /no "Description" field/);
});

test("the address is lower-case ASCII words joined by hyphens", () => {
  assert.equal(slugify("Stablecoin payment methods"), "stablecoin-payment-methods");
  assert.equal(slugify("The seller's details: what's shown?"), "the-sellers-details-whats-shown");
  assert.equal(slugify("Café & Bisq 2 (v2.1.7)"), "cafe-bisq-2-v2-1-7");
  assert.equal(slugify("BSQ’s fee"), "bsqs-fee");
  assert.equal(slugify("  --Leading and trailing--  "), "leading-and-trailing");
  assert.equal(slugify("日本語"), "");
  refusal(() => plan({ title: "日本語" }), /gives no address/);
  assert.equal(plan({ title: "Paying with gift cards" }).path, "src/content/docs/wiki/paying-with-gift-cards.md");
});

test("headings get an id from their text; existing ids stay; fenced code is skipped; repeats are numbered", () => {
  const { text, added } = addHeadingIds(SAMPLE);
  assert.deepEqual(added, [
    { id: "how-it-works", heading: "How it works" },
    { id: "sellers-checklist", heading: "Seller's checklist" },
    { id: "how-it-works-2", heading: "How it works" },
  ]);
  assert.equal(text, SAMPLE
    .replace("## How it works\n\nThe", "## How it works {#how-it-works}\n\nThe")
    .replace("### Seller's checklist", "### Seller's checklist {#sellers-checklist}")
    .replace("## How it works\n\nAgain", "## How it works {#how-it-works-2}\n\nAgain"));
  // A generated id never takes an id the text uses later, in a heading or in HTML.
  const later = addHeadingIds("## Fees\n\n<span id=\"fees-2\"></span>\n\n## Fees\n\n## Other {#fees-3}\n");
  assert.deepEqual(later.added.map(({ id }) => id), ["fees", "fees-4"]);
});

test("headings in every Markdown form get ids; text that is not a heading is left alone", () => {
  const cases = [
    ["Setext\n======\n", "Setext {#setext}\n======\n"],
    ["Two-line\nsetext\n---\n", "Two-line\nsetext {#two-line-setext}\n---\n"],
    ["> ## Quoted\n", "> ## Quoted {#quoted}\n"],
    ["## Closed ##\n", "## Closed {#closed} ##\n"],
    ["## **Bold** [link](../a/) `code`\n", "## **Bold** [link](../a/) `code` {#bold-link-code}\n"],
    ["## Use \\{#braces}\n", "## Use \\{#braces} {#use}\n"],
    ["## Ends with{#tight}\n", "## Ends with{#tight}\n"],
    ["##\n", "## {#section}\n"],
    ["~~~\n## in tilde code\n```\nstill code\n~~~\n## After {#after}\n", "~~~\n## in tilde code\n```\nstill code\n~~~\n## After {#after}\n"],
    ["#NotAHeading\n    ## indented code\n", "#NotAHeading\n    ## indented code\n"],
    ["- List item\n---\n", "- List item\n---\n"],
    ["| A | B |\n| --- | --- |\n| 1 | 2 |\n---\n", "| A | B |\n| --- | --- |\n| 1 | 2 |\n---\n"],
    ["Paragraph\n\n---\n", "Paragraph\n\n---\n"],
    ["<div>\n## In an HTML block\n</div>\n\n## After\n", "<div>\n## In an HTML block\n</div>\n\n## After {#after}\n"],
    ["<!--\n## In a comment\n-->\n## After\n", "<!--\n## In a comment\n-->\n## After {#after}\n"],
    ['<aside class="wiki-admonition" role="note">\n\n## Inside the note\n\n</aside>\n', '<aside class="wiki-admonition" role="note">\n\n## Inside the note {#inside-the-note}\n\n</aside>\n'],
  ];
  for (const [input, expected] of cases) assert.equal(addHeadingIds(input).text, expected, JSON.stringify(input));
});

test("an id the pasted text uses twice is refused", () => {
  refusal(() => addHeadingIds("## A {#same}\n\n## B {#same}\n"), /uses this id more than once: #same/);
  refusal(() => addHeadingIds('<figure id="setup"></figure>\n\n## Setup {#setup}\n'), /#setup/);
});

test("every existing article already has an id on each heading, and the scan changes none of them", () => {
  for (const name of readdirSync("src/content/docs/wiki")) {
    const body = readFileSync(`src/content/docs/wiki/${name}`, "utf8").replace(/^---\n[\s\S]*?\n---\n/, "");
    const { text, added } = addHeadingIds(body);
    assert.deepEqual(added, [], name);
    assert.equal(text, body, name);
  }
});

test("pasted front matter, the article container, an unknown section or a taken address or title are refused", () => {
  refusal(() => plan({ text: "---\ntitle: X\n---\n\nText." }), /starts with front matter/);
  refusal(() => plan({ text: 'Intro.\n\n<div class="wiki-recovered-article" lang="en">\n\nText.\n\n</div>' }), /contains the <div class="wiki-recovered-article"> container/);
  refusal(() => plan({ section: "Payment methods" }), /"Payment methods" is not a section a new article can go in/);
  refusal(() => plan({ section: "Elsewhere" }), /not a section/);
  refusal(() => plan({ title: "Zelle" }), /\/wiki\/zelle\/ is already taken by "Zelle"/);
  refusal(() => plan({ title: "Stablecoin payment methods" }), /\/wiki\/stablecoin-payment-methods\/ is already taken/);
  refusal(() => plan({ title: "Emergency Multisig payout tool" }), /already taken/);
  refusal(() => plan({ title: "Bell\u0007" }), /"Article title" contains a control character/);
  // The issue's own article, once on its branch, is not on main: updating it is allowed and keeps its date.
  const updated = plan({ title: "Paying with gift cards" }, { previous: { slug: "paying-with-gift-cards", added: "2026-11-30" } });
  assert.equal(JSON.parse(updated.manifest).items.at(-1).added, "2026-11-30");
  assert.equal(updated.removed, undefined);
  const renamed = plan({ title: "Gift cards" }, { previous: { slug: "paying-with-gift-cards", added: "2026-11-30" } });
  assert.equal(renamed.removed, "src/content/docs/wiki/paying-with-gift-cards.md");
});

test("the list gets one entry at the end, in the file's own format", () => {
  const text = main.manifestText;
  const entry = { slug: "paying-with-gift-cards", title: "Paying with gift cards", directory: "trade", added: TODAY };
  const updated = appendManifestEntry(text, entry);
  const lastLine = text.split("\n").find((line) => line.includes('"slug": "stablecoin-payment-methods"'));
  assert.equal(updated, text.replace(lastLine, `${lastLine},\n    { "slug": "paying-with-gift-cards", "title": "Paying with gift cards", "directory": "trade", "added": "${TODAY}" }`));
  assert.deepEqual(JSON.parse(updated).items.at(-1), entry);
  const empty = '{\n  "_about": "x",\n  "items": []\n}\n';
  assert.equal(appendManifestEntry(empty, entry), '{\n  "_about": "x",\n  "items": [\n    { "slug": "paying-with-gift-cards", "title": "Paying with gift cards", "directory": "trade", "added": "2026-12-02" }\n  ]\n}\n');
  assert.equal(plan().manifest, updated, "a new article is added today");
});

test("the article file is front matter, the container and the text", () => {
  assert.equal(articleFile({ title: 'Say "hi"', slug: "say-hi", description: "One: two.", text: "Text." }),
    '---\ntitle: "Say \\"hi\\""\nslug: "wiki/say-hi"\ndescription: "One: two."\n---\n\n<div class="wiki-recovered-article" lang="en">\n\nText.\n\n</div>\n');
  const model = readFileSync("src/content/docs/wiki/stablecoin-payment-methods.md", "utf8");
  assert.ok(model.endsWith("\n\n</div>\n") && model.includes('---\n\n<div class="wiki-recovered-article" lang="en">\n\n'), "the same layout as the model article");
});

test("CRLF in the pasted text becomes LF, and nothing else changes", () => {
  const lf = planArticle(parseIssueForm(formBody({ text: "Line one.\n\n## Next {#next}\nLine two." })), { main, today: TODAY });
  const crlf = planArticle(parseIssueForm(formBody({ text: "Line one.\n\n## Next {#next}\nLine two." }, "\r\n")), { main, today: TODAY });
  const direct = planArticle({ ...parseIssueForm(formBody()), text: "Line one.\r\n\r\n## Next {#next}\r\nLine two." }, { main, today: TODAY });
  assert.ok(lf.contents.includes("\n\nLine one.\n\n## Next {#next}\nLine two.\n\n</div>\n"));
  assert.equal(crlf.contents, lf.contents);
  assert.equal(direct.contents, lf.contents);
});

test("an article made from an issue passes the new-article checks and renders with the site's pipeline", async () => {
  const result = plan();
  const files = new Map([[result.path, result.contents]]);
  const recoveredSlugs = new Set([...main.recovered, ...main.historical].map((article) => article.slug));
  const verified = verifyNewArticles(JSON.parse(result.manifest).items, {
    recoveredSlugs,
    sections,
    read: (path) => files.get(path) ?? readFileSync(path, "utf8"),
    exists: (path) => files.has(path) || existsSync(path),
  });
  assert.deepEqual(verified.at(-1), {
    slug: "paying-with-gift-cards", title: "Paying with gift cards", directory: "trade", added: TODAY,
    file: result.path, route: "/wiki/paying-with-gift-cards/",
    headings: [{ text: "How it works" }, { text: "Seller's checklist" }, { text: "How it works" }, { text: "Fees" }],
  });
  const { html } = await (await createSiteMarkdownRenderer())(result.contents, result.path);
  for (const id of ["how-it-works", "sellers-checklist", "how-it-works-2", "fees"]) assert.match(html, new RegExp(`<h[23] id="${id}">`));
  assert.match(html, /## not a heading/);
  assert.match(html, /<div class="wiki-recovered-article" lang="en">/);
});

test("the people who may publish are the users on the articles' CODEOWNERS line", () => {
  assert.deepEqual([...publishers(main.codeowners)].sort(), ["pazza83", "suddenwhipvapor"]);
  assert.deepEqual([...publishers("/src/content/docs/wiki/ @Someone @org/team foo@example.com\n/public/media/ @other")], ["someone"]);
  assert.deepEqual([...publishers("# nothing\n")], []);
});

test("the form: for reviewers, the sections new articles accept, the article last and shown as Markdown", () => {
  const form = parse(readFileSync(".github/ISSUE_TEMPLATE/publish-article.yml", "utf8"));
  assert.equal(form.name, "Publish an article (documentation reviewers)");
  assert.equal(form.title, FORM_TITLE_PREFIX);
  assert.equal(form.labels, undefined, "no labels");
  const intro = form.body[0].attributes.value;
  assert.equal(form.body[0].type, "markdown");
  assert.ok(intro.includes("[Propose a new article](https://github.com/bisq-network/documentation/issues/new?template=new-article.yml)"));
  assert.ok(intro.includes("**Issues are public and stay visible.**"));
  for (const words of ["unchanged", "Approve workflows to run", "edit this issue"]) assert.ok(intro.includes(words), words);
  assert.deepEqual(form.body.slice(1).map((item) => [item.type, item.id, item.attributes.label, Boolean(item.validations?.required)]), [
    ["input", "article-title", FORM_FIELDS.title, true],
    ["dropdown", "section", FORM_FIELDS.section, true],
    ["input", "description", FORM_FIELDS.description, true],
    ["textarea", "article", FORM_FIELDS.text, true],
  ]);
  assert.equal(form.body.at(-1).attributes.render, undefined, "the issue shows the article rendered");
  assert.deepEqual(form.body.find((item) => item.id === "section").attributes.options, [...sectionIds(main.groups).keys()]);
});
