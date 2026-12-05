// The site frame (src/components/Header.astro, Sidebar.astro, Footer.astro): what the header, the
// topic rail, the phone menu and the footer show on a page, as the Claude Design canvas draws them
// (Home and Article boards, and the state boards Header-States, Topic-Nav and Phone-Menu; design and
// motion review, 2 Dec 2026). The rail and the phone menu both show six articles of the topic around
// the current one; the topic's page (/browse/<topic>/) lists them all. Built from Starlight's sidebar for the page
// (Astro.locals.starlightRoute.sidebar), whose top-level groups are the topics (astro.config.mjs).
// Counts, topics and their parts come from that data; nothing here names a topic.

import { articleRoute } from "../../scripts/lib/article-routes.mjs";

/** The page's entry id without its file extension: "" or "index" for the home page, "zelle" for an article… */
export const pageId = (entryId) => entryId.replace(/\.(md|mdx)$/, "");
export const isHome = (id) => id === "" || id === "index";

/** The header's links, on every page. `current` says which pages make a link the current section. */
export const NAV_LINKS = [
  { label: "Bisq 1", path: articleRoute("bisq-1"), current: () => false },
  { label: "Bisq 2", path: articleRoute("bisq-2"), current: () => false },
  { label: "All articles", path: "/browse/all/", current: (id) => id === "browse" || id.startsWith("browse/") },
  { label: "Contribute", path: "/review/", current: (id) => id === "review" },
];

/** Links to the Bisq project, in the header (bisq.network from 1152 px), the phone menu and the footer. */
export const BISQ_NETWORK = "https://bisq.network/";
export const DOWNLOAD_BISQ = "https://bisq.network/downloads/";

/**
 * The footer's links, as the Home board draws them. bisq.network carries the header's ↗ where it
 * stands in for the header's link (800–1151 px, the Home-1024 board): `mark`.
 */
export function footerLinks({ base = "", github } = {}) {
  return [
    { label: "Contribute", href: `${base}/review/` },
    ...(github ? [{ label: "GitHub", href: github }] : []),
    { label: "bisq.network", href: BISQ_NETWORK, mark: true },
  ];
}

/** The rail and the phone menu list this many of the topic's articles around the current one. */
export const AROUND = 6;

/** Starlight's link entries under a sidebar entry, in order. */
const linksOf = (entry) => (entry.type === "link" ? [entry] : entry.entries.flatMap(linksOf));
const hasCurrent = (entry) => linksOf(entry).some((link) => link.isCurrent);

/** The rows of a topic in reading order, a folded pair counting once (as its current page, else its first). */
function rows(entries) {
  return entries.flatMap((entry) => {
    if (entry.type === "link") return [entry];
    if (entry.collapsed) return [linksOf(entry).find((link) => link.isCurrent) ?? linksOf(entry)[0]];
    return rows(entry.entries);
  });
}

/** The part of a topic that holds the current page: an open group inside it (Payment methods' "Methods A to Z"). */
const partOf = (topicGroup) => topicGroup.entries.find((entry) => entry.type === "group" && !entry.collapsed && hasCurrent(entry));

/** `size` items of a list around the item at `index` (the first `size` when there is none). */
export function around(items, index, size = AROUND) {
  const count = Math.min(size, items.length);
  const start = index < 0 ? 0 : Math.min(Math.max(index - Math.floor(count / 2), 0), items.length - count);
  return items.slice(start, start + count);
}

/**
 * What the frame shows on a page.
 * - sidebar: Starlight's sidebar entries for the page; id: the page's entry id (pageId()); title: its title;
 *   article: the article's slug when the page is an article (scripts/lib/article-routes.mjs articleSlugOf()).
 * - sections: the topics (scripts/lib/documentation.mjs), for each topic's address and count.
 * - topicOfArticle(slug): the directory of an article the sidebar leaves out (a language version).
 * Returns the header's links, whether the page is an article, the article's topic with its six
 * articles around the current one, every topic, and the number of articles. On an article in a part
 * of a topic (Payment methods' "Overview and limits" or "Methods A to Z", #261) the rail lists the
 * whole part instead, and the phone menu still shows six of them: `part` names it, and `near` marks
 * the six around the current one.
 */
export function siteFrame({ sidebar, id, title = "", article, sections, base = "", topicOfArticle = () => undefined }) {
  const topics = sidebar.filter((entry) => entry.type === "group").map((group) => {
    const section = sections.find((item) => item.label === group.label);
    if (!section) throw new Error(`The sidebar group "${group.label}" is not a topic in scripts/lib/documentation.mjs`);
    return { label: group.label, directory: section.directory, count: section.count, href: `${base}/browse/${section.directory}/`, group, parts: section.subgroups };
  });
  const isArticle = Boolean(article);
  const page = isArticle
    ? topics.find((topic) => hasCurrent(topic.group)) ?? topics.find((topic) => topic.directory === topicOfArticle(article))
    : undefined;
  // A topic's own page (/browse/wallet/, and /browse/payment-methods/ for Payment methods) is the
  // current entry of the topic list.
  const browsed = !isArticle && id.startsWith("browse/") ? topics.find((topic) => topic.label === title) : undefined;
  let topic;
  if (page) {
    const part = partOf(page.group);
    const list = rows((part ?? page.group).entries);
    const near = around(list, list.findIndex((link) => link.isCurrent));
    const entry = (link) => ({ type: "link", label: link.label, href: link.href, current: Boolean(link.isCurrent) });
    topic = {
      label: page.label,
      directory: page.directory,
      count: page.count,
      href: page.href,
      around: part ? list.map((link) => ({ ...entry(link), near: near.includes(link) })) : near.map(entry),
      // A part counts its articles as the topic does: language versions and both pages of a folded pair.
      ...(part && { part: { label: part.label, count: page.parts?.find((item) => item.label === part.label)?.articles.length ?? linksOf(part).length } }),
    };
  }
  return {
    isArticle,
    topic,
    topics: topics.map(({ label, directory, count, href }) => ({ label, directory, count, href, current: directory === (page ?? browsed)?.directory })),
    total: topics.reduce((sum, item) => sum + item.count, 0),
    nav: NAV_LINKS.map((link) => ({ label: link.label, href: `${base}${link.path}`, current: link.current(id) })),
  };
}
