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
import { CODEOWNERS, MODEL_ENTRY, PUBLISHED_ENTRY, mainWith, manifestText } from "./publish-article-fixtures.mjs";

// Main with only the model article in the list (publish-article-fixtures.mjs): the live list grows
// with every published article, so the tests don't read it.
const main = mainWith();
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
  refusal(() => plan({ title: "Zelle" }), /The address \/zelle\/ is already taken by "Zelle"/);
  refusal(() => plan({ title: "Stablecoin payment methods" }), /The address \/stablecoin-payment-methods\/ is already taken/);
  // The site's own pages and folders (scripts/lib/article-routes.mjs SITE_NAMES).
  refusal(() => plan({ title: "Review" }), /The address \/review\/ is one of the site's own pages/);
  refusal(() => plan({ title: "Wiki" }), /The address \/wiki\/ is one of the site's own pages/);
  refusal(() => plan({ title: "Emergency Multisig payout tool" }), /already taken/);
  refusal(() => plan({ title: "Bell\u0007" }), /"Article title" contains a control character/);
  // The issue's own article, once on its branch, is not on main: updating it is allowed and keeps its date.
  const updated = plan({ title: "Paying with gift cards" }, { previous: { slug: "paying-with-gift-cards", added: "2026-11-30" } });
  assert.equal(JSON.parse(updated.manifest).items.at(-1).added, "2026-11-30");
  assert.equal(updated.removed, undefined);
  const renamed = plan({ title: "Gift cards" }, { previous: { slug: "paying-with-gift-cards", added: "2026-11-30" } });
  assert.equal(renamed.removed, "src/content/docs/wiki/paying-with-gift-cards.md");
});

const GIFT_CARDS = { slug: "paying-with-gift-cards", title: "Paying with gift cards", directory: "trade", added: TODAY };

test("the list gets one entry at the end, in the file's own format", () => {
  for (const items of [[], [MODEL_ENTRY], [MODEL_ENTRY, PUBLISHED_ENTRY]]) {
    assert.equal(appendManifestEntry(manifestText(items), GIFT_CARDS), manifestText([...items, GIFT_CARDS]), `${items.length} entries before`);
  }
  assert.equal(plan().manifest, manifestText([MODEL_ENTRY, GIFT_CARDS]), "a new article is added today");
});

test("the live list takes an entry in its own format, whatever it lists", () => {
  const live = readFileSync(MANIFEST, "utf8");
  const updated = appendManifestEntry(live, GIFT_CARDS);
  assert.deepEqual(JSON.parse(updated), { ...JSON.parse(live), items: [...JSON.parse(live).items, GIFT_CARDS] });
  const close = live.lastIndexOf("]");
  const lastItem = live.slice(0, close).trimEnd();
  assert.equal(updated, `${lastItem},\n    { "slug": "paying-with-gift-cards", "title": "Paying with gift cards", "directory": "trade", "added": "${TODAY}" }\n${live.slice(lastItem.length + 1)}`, "only the new line and a comma are added");
});

test("an article is planned against a list that already has several articles, including one an earlier issue published", () => {
  const several = mainWith({ items: [MODEL_ENTRY, PUBLISHED_ENTRY] });
  const first = planArticle(parseIssueForm(formBody()), { main: several, today: TODAY });
  assert.deepEqual(JSON.parse(first.manifest).items, [MODEL_ENTRY, PUBLISHED_ENTRY, GIFT_CARDS]);
  refusal(() => planArticle(parseIssueForm(formBody({ title: "Trial article one" })), { main: several, today: TODAY }), /The address \/trial-article-one\/ is already taken by "Trial article one"/);
  // main after the first one merged: its entry is the last line, as the bot wrote it.
  const merged = mainWith({ manifest: first.manifest });
  const second = planArticle(parseIssueForm(formBody({ title: "Paying with vouchers", section: "Reference" })), { main: merged, today: "2026-12-03" });
  const items = JSON.parse(second.manifest).items;
  assert.deepEqual(items, [MODEL_ENTRY, PUBLISHED_ENTRY, GIFT_CARDS, { slug: "paying-with-vouchers", title: "Paying with vouchers", directory: "reference", added: "2026-12-03" }]);
  assert.equal(second.manifest, manifestText(items));
  refusal(() => planArticle(parseIssueForm(formBody()), { main: merged, today: TODAY }), /The address \/paying-with-gift-cards\/ is already taken/);
  // Every listed article passes the new-article checks.
  const files = new Map(items.map(({ slug, title }) => [`src/content/docs/wiki/${slug}.md`, articleFile({ title, slug, description: "D.", text: "Text." })]));
  files.set(second.path, second.contents);
  const recoveredSlugs = new Set([...merged.recovered, ...merged.historical].map((article) => article.slug));
  const verified = verifyNewArticles(items, { recoveredSlugs, sections, read: (path) => files.get(path), exists: (path) => files.has(path) });
  assert.deepEqual(verified.map(({ route }) => route), items.map(({ slug }) => `/${slug}/`));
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

test("an article made from an issue passes the new-article checks next to the live list, and renders with the site's pipeline", async () => {
  // The live list and article folder, whatever they hold by now; the title is one no article has.
  const live = { ...main, manifestText: readFileSync(MANIFEST, "utf8"), files: readdirSync("src/content/docs/wiki") };
  const title = "Sample article from the publish tests";
  const result = planArticle(parseIssueForm(formBody({ title })), { main: live, today: TODAY });
  const files = new Map([[result.path, result.contents]]);
  const recoveredSlugs = new Set([...main.recovered, ...main.historical].map((article) => article.slug));
  const verified = verifyNewArticles(JSON.parse(result.manifest).items, {
    recoveredSlugs,
    sections,
    read: (path) => files.get(path) ?? readFileSync(path, "utf8"),
    exists: (path) => files.has(path) || existsSync(path),
  });
  assert.equal(verified.length, JSON.parse(readFileSync(MANIFEST, "utf8")).items.length + 1);
  assert.deepEqual(verified.at(-1), {
    slug: "sample-article-from-the-publish-tests", title, directory: "trade", added: TODAY,
    file: result.path, route: "/sample-article-from-the-publish-tests/",
    headings: [{ text: "How it works" }, { text: "Seller's checklist" }, { text: "How it works" }, { text: "Fees" }],
  });
  const { html } = await (await createSiteMarkdownRenderer())(result.contents, result.path);
  for (const id of ["how-it-works", "sellers-checklist", "how-it-works-2", "fees"]) assert.match(html, new RegExp(`<h[23] id="${id}">`));
  assert.match(html, /## not a heading/);
  assert.match(html, /<div class="wiki-recovered-article" lang="en">/);
});

test("the people who may publish are the users on the articles' CODEOWNERS line", () => {
  assert.deepEqual([...publishers(CODEOWNERS)], ["reviewer-one", "reviewer-two"], "lower-case, without teams or other lines");
  assert.deepEqual([...publishers("/src/content/docs/wiki/ @Someone @org/team foo@example.com\n/public/media/ @other")], ["someone"]);
  assert.deepEqual([...publishers("# nothing\n")], []);
});

test("the live CODEOWNERS names at least one user on the articles' line", () => {
  const live = [...publishers(readFileSync(".github/CODEOWNERS", "utf8"))];
  assert.ok(live.length > 0, "someone may publish");
  for (const login of live) assert.match(login, /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/);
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
