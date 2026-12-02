import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { frontmatterTitle, markdownHeadings, verifyNewArticles } from "./lib/new-articles.mjs";
import { collectGuides, newArticles, sections } from "./lib/documentation.mjs";
import { productEvidence } from "./lib/product-evidence.mjs";

const recoveredSlugs = new Set(["zelle", "sepa"]);
const files = new Map([["src/content/docs/wiki/a-guide.md", '---\ntitle: "A guide"\n---\n\nText.\n']]);
const options = { recoveredSlugs, sections, read: (path) => files.get(path), exists: (path) => files.has(path) };
const item = { slug: "a-guide", title: "A guide", directory: "trade", added: "2026-11-18" };
const verify = (items) => verifyNewArticles(items, options);

test("a listed new article gets its file and route", () => {
  assert.deepEqual(verify([item]), [{ ...item, file: "src/content/docs/wiki/a-guide.md", route: "/wiki/a-guide/", headings: [] }]);
});

test("headings are read from Markdown, without IDs and outside code blocks", () => {
  const text = "---\ntitle: T\n---\n\n## Using it on Bisq 1 {#using-it}\n\n```\n## Not a heading\n```\n\n~~~~\n```\n# Still code\n~~~~\n\n### Closed ###\n#NoSpace\n";
  assert.deepEqual(markdownHeadings(text), [{ text: "Using it on Bisq 1" }, { text: "Closed" }]);
  assert.deepEqual(markdownHeadings(text.replaceAll("\n", "\r\n")), [{ text: "Using it on Bisq 1" }, { text: "Closed" }]);
});

test("new articles get product labels from their title and headings", () => {
  const product = (headings) => productEvidence({ title: "A guide", headings: headings.map((text) => ({ text })) });
  assert.deepEqual(product(["Trading on Bisq 1"]), [{ label: "Bisq 1", basis: "Named in section headings" }]);
  assert.deepEqual(product(["Risks"]), []);
  // Any listed article may be short and have no headings (an article published from an issue, say);
  // the model article shows that headings are read from the file.
  for (const article of newArticles) assert.ok(Array.isArray(article.headings), `${article.slug} has a headings list`);
  const stablecoins = newArticles.find((article) => article.slug === "stablecoin-payment-methods");
  if (stablecoins) {
    assert.ok(stablecoins.headings.length > 0);
    assert.deepEqual(productEvidence(stablecoins).map((entry) => entry.label), ["Bisq 1"]);
  }
});

test("new articles are checked against their files and the sidebar", () => {
  assert.throws(() => verify([item, item]), /listed twice/);
  assert.throws(() => verify([{ ...item, slug: "zelle" }]), /slug of a recovered article/);
  assert.throws(() => verify([{ ...item, slug: "A_Guide" }]), /lower-case words joined by hyphens/);
  assert.throws(() => verify([{ ...item, slug: "../a-guide" }]), /lower-case words joined by hyphens/);
  assert.throws(() => verify([{ ...item, slug: "missing" }]), /is missing/);
  assert.throws(() => verify([{ ...item, title: "Another title" }]), /differs from the front matter/);
  assert.throws(() => verify([{ ...item, directory: "nowhere" }]), /unknown sidebar section/);
  assert.throws(() => verify([{ ...item, directory: "payments" }]), /has subgroups/);
  assert.throws(() => verify([{ ...item, added: "18 Nov 2026" }]), /added must be a date/);
  assert.throws(() => verify([{ ...item, added: "2026-02-30" }]), /added must be a date/);
  assert.throws(() => verify([{ ...item, added: "2025-02-29" }]), /added must be a date/);
  assert.equal(verify([{ ...item, added: "2024-02-29" }])[0].added, "2024-02-29", "a real leap day stays valid");
  assert.throws(() => verify([{ ...item, extra: true }]), /use exactly slug, title, directory and added/);
});

test("front matter titles are read plain or quoted", () => {
  assert.equal(frontmatterTitle("---\ntitle: Plain title\n---\n"), "Plain title");
  assert.equal(frontmatterTitle('---\ntitle: "Quoted \\"title\\""\n---\n'), 'Quoted "title"');
  assert.equal(frontmatterTitle("---\ntitle: 'A guide'\ndescription: Text\n---\n"), "A guide");
  assert.equal(frontmatterTitle("---\ntitle: 'It''s here'\n---\n"), "It's here");
  assert.equal(frontmatterTitle("No front matter"), undefined);
  assert.equal(frontmatterTitle('---\r\ntitle: "A guide"\r\n---\r\n'), "A guide");
  assert.equal(frontmatterTitle("---\r\ntitle: Plain title\r\ndescription: Text\r\n---\r\nBody"), "Plain title");
});

test("the listed new articles appear once in the sidebar", () => {
  for (const article of newArticles) {
    const guides = collectGuides().filter((guide) => guide.slug === article.slug);
    assert.equal(guides.length, 1);
    assert.equal(guides[0].directory, article.directory);
    assert.equal(sections.find((section) => section.directory === article.directory).articles.filter((entry) => entry.route === article.route).length, 1);
  }
});

test("every article file is a recovered article, an additional one or a listed new one", () => {
  const recovered = JSON.parse(readFileSync("src/data/wiki-articles.json", "utf8")).items.map((entry) => entry.slug);
  const additional = JSON.parse(readFileSync("src/data/wiki-articles-historical.json", "utf8")).items.map((entry) => entry.slug);
  const known = new Set([...recovered, ...additional, ...newArticles.map((entry) => entry.slug)].map((slug) => `${slug}.md`));
  const unlisted = readdirSync("src/content/docs/wiki").filter((name) => !known.has(name));
  assert.deepEqual(unlisted, [], "list a new article in src/data/new-articles.json");
});
