// The pages that are not articles (design and motion review, PR 10; the Other-Pages board): their title
// block (src/lib/page-head.mjs), the topic lists of Browse all and the topic pages
// (src/lib/article-lists.mjs), and how the pages are put together.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { FILTER_FROM, articlesWithProducts, letterOf, lettersOf, topicParts } from "../src/lib/article-lists.mjs";
import { HUB_LEDE, HUB_TOPIC, PAGE_KICKERS, SITE_KICKER, articles, pageHead, topicOfPage } from "../src/lib/page-head.mjs";
import { collectGuides, sections } from "./lib/documentation.mjs";

const total = sections.reduce((sum, section) => sum + section.count, 0);

test("a topic's page: the topic and its count above the title, its intro as the lede, its drawing", () => {
  for (const section of sections) {
    const head = pageHead({ id: `browse/${section.directory}`, title: section.label, sections });
    assert.equal(head.kicker, `Topic · ${section.count} articles`);
    assert.equal(head.title, section.label);
    assert.equal(head.lede, section.directory === HUB_TOPIC ? HUB_LEDE : `${section.intro}.`);
    assert.equal(head.drawing, `topic-${section.directory}`);
    assert.equal(head.topic, section.directory);
  }
  // The earlier addresses show the same topic under its name.
  assert.equal(pageHead({ id: "browse/payment-methods", title: "Payment methods", sections }).topic, "payments");
  assert.equal(pageHead({ id: "browse/contributing", title: "Contributing", sections }).topic, "contribute");
  assert.equal(topicOfPage({ id: "review", title: "Contributing", sections }), undefined, "only browse pages are topic pages");
  assert.equal(articles(1), "1 article");
});

test("the other pages: kicker and title from the data, the 404 centred, nothing for articles and the home page", () => {
  assert.deepEqual(pageHead({ id: "browse/all", title: "All articles", sections }), { kicker: SITE_KICKER, title: `All ${total} articles` });
  assert.deepEqual(pageHead({ id: "review", title: "Help improve this documentation", sections }), { kicker: "Contribute", title: "Help improve this documentation", centred: false });
  assert.equal(pageHead({ id: "shared-values", title: "Shared values", sections }).kicker, "Reference");
  assert.deepEqual(pageHead({ id: "404", title: "Page not found", sections }), { kicker: "404", title: "Page not found", centred: true });
  // Product lists and the browse index name the wiki; no drawing or lede where the page has no topic.
  for (const [id, title] of [["browse/bisq-1", "Bisq 1"], ["browse", "Browse the documentation"], ["categories/teams", "Teams category"]]) {
    const head = pageHead({ id, title, sections });
    assert.equal(head.kicker, SITE_KICKER);
    assert.equal(head.drawing, undefined);
    assert.equal(head.lede, undefined);
  }
  for (const id of ["", "index"]) assert.equal(pageHead({ id, title: "x", sections }), undefined);
  assert.equal(pageHead({ id: "zelle", title: "Zelle", sections, article: true }), undefined, "an article has its own title block");
  assert.deepEqual(Object.keys(PAGE_KICKERS).sort(), ["404", "review", "shared-values"]);
});

test("a topic in its parts: every article once, in the parts the navigation data gives", () => {
  const guides = articlesWithProducts();
  assert.equal(guides.length, total);
  const listed = sections.flatMap((section) => topicParts(section, guides).flatMap((part) => part.articles.map((article) => article.slug)));
  assert.equal(listed.length, total);
  assert.equal(new Set(listed).size, total);
  for (const section of sections) {
    const parts = topicParts(section, guides);
    assert.deepEqual(parts.map((part) => part.label), section.subgroups ? section.subgroups.map((subgroup) => subgroup.label) : [""]);
    assert.equal(parts.reduce((sum, part) => sum + part.articles.length, 0), section.count, `${section.directory}: count`);
  }
  // A topic with parts (Payment methods today) keeps each article in its own part.
  const fixture = { directory: "pay", subgroups: [{ label: "Overview" }, { label: "Methods" }] };
  const items = [
    { title: "Zelle", directory: "pay", subgroup: "Methods" },
    { title: "Limits", directory: "pay", subgroup: "Overview" },
    { title: "Other", directory: "wallet", subgroup: undefined },
  ];
  assert.deepEqual(topicParts(fixture, items), [{ label: "Overview", articles: [items[1]] }, { label: "Methods", articles: [items[0]] }]);
  assert.deepEqual(topicParts({ directory: "wallet" }, items), [{ label: "", articles: [items[2]] }]);
  // Product chips come from the articles' evidence; titles stay sorted.
  assert.deepEqual(guides.map((guide) => guide.title), collectGuides().map((guide) => guide.title));
  assert.ok(guides.some((guide) => guide.products.some((product) => product.label === "Bisq 1")));
});

test("the letter index: first letters A to Z, accents folded, other scripts left out", () => {
  assert.equal(letterOf("Émigré wallet"), "E");
  assert.equal(letterOf("bisq"), "B");
  assert.equal(letterOf("在中国运行Bisq"), "");
  assert.equal(letterOf("2FA"), "");
  assert.deepEqual(lettersOf(["Zelle", "ach", "Bizum", "Ångström", "在中国"]), ["A", "B", "Z"]);
  const letters = lettersOf(collectGuides().map((guide) => guide.title));
  assert.ok(letters.length > 10 && letters.every((letter) => /^[A-Z]$/.test(letter)));
});

test("only articles have the topic rail; the other pages are full width or in the reading frame", () => {
  const route = readFileSync("src/route-data.ts", "utf8");
  assert.match(route, /const slug = articleSlugOf\(entry\);\n[\s\S]*if \(!slug\) route\.hasSidebar = false;/);
  assert.match(readFileSync("src/pages/404.astro", "utf8"), /<StarlightPage [^>]*hasSidebar=\{false\}/);
  const css = readFileSync("src/styles/pages.css", "utf8");
  assert.match(css, /:root:not\(\[data-has-sidebar\]\):not\(\[data-has-toc\]\) \.main-pane \{ --sl-content-width: 78rem; \}/, "full width: the home page's 1248 px container");
  assert.match(css, /:root:not\(\[data-has-sidebar\]\)\[data-has-toc\] \.main-pane \{ --sl-content-width: var\(--bd-measure-article, 45rem\); \}/, "reading frame: the 720 px column");
  // Non-articles keep Starlight's title through PageHead; articles keep their own title block.
  assert.match(readFileSync("src/components/PageTitle.astro", "utf8"), /^import Default from "\.\/PageHead\.astro";/m);
  // pages.css comes before frame.css, which stays last (scripts/site-frame.test.mjs).
  assert.match(readFileSync("astro.config.mjs", "utf8"), /"\.\/src\/styles\/pages\.css", "\.\/src\/styles\/frame\.css"\]/);
});

test("topic pages list their articles from the data; long topics get a filter", () => {
  assert.equal(FILTER_FROM, 20);
  const dir = "src/content/docs/browse";
  for (const section of sections) {
    const body = readFileSync(`${dir}/${section.directory}.md`, "utf8").split("---\n").slice(2).join("---\n");
    assert.equal(body.trim(), "", `${section.directory}.md: the site lists the topic (TopicArticles.astro, PaymentMethodsHub.astro)`);
  }
  assert.match(readFileSync(`${dir}/contributing.md`, "utf8"), /This topic is now listed under \[Contributing\]\(\.\.\/contribute\/\)\.\n$/);
  assert.ok(readdirSync(dir).includes("bisq-1.md"), "the product lists stay Markdown lists");
  const topic = readFileSync("src/components/TopicArticles.astro", "utf8");
  assert.match(topic, /topic\.count > FILTER_FROM && <div class="topic-tools"/);
  assert.match(readFileSync("src/components/SourceHistory.astro", "utf8"), /\{id\.startsWith\("browse\/"\) && !\["browse\/all", "browse\/payments", "browse\/payment-methods"\]\.includes\(id\) && <TopicArticles \/>\}/);
});

test("the 404 page: old-link box first, then search with the home page's Try chips, then the urgent tasks", () => {
  const page = readFileSync("src/pages/404.astro", "utf8");
  const order = ['class="not-found-intro"', 'class="not-found-saved"', 'class="not-found-field"', 'class="home-try not-found-try"', 'class="not-found-urgent"'].map((part) => page.indexOf(part));
  assert.ok(order.every((at) => at > 0), "every part is there");
  assert.deepEqual([...order].sort((a, b) => a - b), order);
  assert.match(page, /tryQueries\.map/, "the same suggestions as the home page (src/data/shortcuts.mjs)");
});

test("the hub keeps the hooks its filter and PR 6's Flip use", () => {
  const hub = readFileSync("src/components/PaymentMethodsHub.astro", "utf8");
  for (const hook of ["data-pm-hub", 'id="pm-filter"', "data-pm-product=", 'class="pm-tiles"', "data-pm-tile", "data-pm-count", 'class="pm-letters"', "data-pm-empty"]) assert.ok(hub.includes(hook), hook);
});

test("Browse all: the title filter, two product chips, the letter index, the topics in parts", () => {
  const directory = readFileSync("src/components/ArticleDirectory.astro", "utf8");
  assert.match(directory, /productFilters\.filter\(\(\[id\]\) => id\.startsWith\("Bisq "\)\)/);
  assert.ok(directory.indexOf('"Bisq 1", "Names Bisq 1"') < directory.indexOf('"Bisq 2", "Names Bisq 2"'), "Bisq 1 first");
  assert.match(directory, /data-letter-filter=\{letter\}/);
  assert.match(directory, /<ArticleList parts=\{topicParts\(section, articles\)\} \/>/);
  const script = readFileSync("src/scripts/article-filter.ts", "utf8");
  for (const key of ['["q", input.value]', '["product", product]', '["letter", letter.toLowerCase()]']) assert.ok(script.includes(key), key);
  // The directory's filter left the home page's script (src/scripts/docs-discovery.ts).
  assert.doesNotMatch(readFileSync("src/scripts/docs-discovery.ts", "utf8"), /data-article-directory/);
});
