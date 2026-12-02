// The site frame (src/components/Header.astro, Sidebar.astro, Footer.astro): what the header, the
// topic rail, the phone menu and the footer show on a page, as the Claude Design canvas draws them
// (Home and Article boards, and the state boards Header-States, Topic-Nav and Phone-Menu; design and
// motion review, 2 Dec 2026). Built from Starlight's sidebar for the page
// (Astro.locals.starlightRoute.sidebar), whose top-level groups are the topics (astro.config.mjs).
// Counts, topics and their parts come from that data; nothing here names a topic.

/** The page's entry id without its file extension: "" or "index" for the home page, "wiki/zelle"… */
export const pageId = (entryId) => entryId.replace(/\.(md|mdx)$/, "");
export const isHome = (id) => id === "" || id === "index";

/** The header's links, on every page. `current` says which pages make a link the current section. */
export const NAV_LINKS = [
  { label: "Bisq 1", path: "/wiki/bisq-1/", current: () => false },
  { label: "Bisq 2", path: "/wiki/bisq-2/", current: () => false },
  { label: "All articles", path: "/browse/all/", current: (id) => id === "browse" || id.startsWith("browse/") },
  { label: "Contribute", path: "/review/", current: (id) => id === "review" },
];

/** Links to the Bisq project, in the header (bisq.network from 1152 px), the phone menu and the footer. */
export const BISQ_NETWORK = "https://bisq.network/";
export const DOWNLOAD_BISQ = "https://bisq.network/downloads/";

/** The footer's links, as the Home board draws them. */
export function footerLinks({ base = "", github } = {}) {
  return [
    { label: "Contribute", href: `${base}/review/` },
    ...(github ? [{ label: "GitHub", href: github }] : []),
    { label: "bisq.network", href: BISQ_NETWORK },
  ];
}

/** A topic gets a filter field in the rail when it has more articles than this (Topic-Nav). */
export const FILTER_FROM = 20;
/** The phone menu lists this many of the topic's articles around the current one (Phone-Menu). */
export const AROUND = 6;

/** Starlight's link entries under a sidebar entry, in order. */
const linksOf = (entry) => (entry.type === "link" ? [entry] : entry.entries.flatMap(linksOf));
const hasCurrent = (entry) => linksOf(entry).some((link) => link.isCurrent);

/**
 * The rail's items for a list of sidebar entries: links, and groups with their own items. A topic's
 * parts (Starlight shows them open; Payment methods' "Overview and limits" and "Methods A to Z") and
 * folded near-duplicates (two pages listed once) both fold in the rail; the one holding the current
 * page is open. When nothing in the topic is current, its parts stay open.
 */
function railItems(entries, anyCurrent) {
  return entries.map((entry) => entry.type === "link"
    ? { type: "link", label: entry.label, href: entry.href, current: Boolean(entry.isCurrent) }
    : {
      type: entry.collapsed ? "fold" : "part",
      label: entry.label,
      badge: entry.badge?.text,
      count: linksOf(entry).length,
      open: hasCurrent(entry) || (!anyCurrent && !entry.collapsed),
      items: railItems(entry.entries, anyCurrent),
    });
}

/** The rows of a topic in reading order, a folded pair counting once (as its current page, else its first). */
function rows(entries) {
  return entries.flatMap((entry) => {
    if (entry.type === "link") return [entry];
    if (entry.collapsed) return [linksOf(entry).find((link) => link.isCurrent) ?? linksOf(entry)[0]];
    return rows(entry.entries);
  });
}

/** `size` items of a list around the item at `index` (the first `size` when there is none). */
export function around(items, index, size = AROUND) {
  const count = Math.min(size, items.length);
  const start = index < 0 ? 0 : Math.min(Math.max(index - Math.floor(count / 2), 0), items.length - count);
  return items.slice(start, start + count);
}

/**
 * What the frame shows on a page.
 * - sidebar: Starlight's sidebar entries for the page; id: the page's entry id (pageId()); title: its title.
 * - sections: the topics (scripts/lib/documentation.mjs), for each topic's address and count.
 * - topicOfArticle(slug): the directory of an article the sidebar leaves out (a language version).
 * - hubs: directories of topics whose own page is a hub (src/data/navigation.json), so the rail ends
 *   with "<topic> hub →".
 * Returns the header's links, whether the page is an article, the article's topic with the rail's
 * items (and the phone menu's six), every topic, and the number of articles.
 */
export function siteFrame({ sidebar, id, title = "", sections, base = "", topicOfArticle = () => undefined, hubs = [] }) {
  const topics = sidebar.filter((entry) => entry.type === "group").map((group) => {
    const section = sections.find((item) => item.label === group.label);
    if (!section) throw new Error(`The sidebar group "${group.label}" is not a topic in scripts/lib/documentation.mjs`);
    return { label: group.label, directory: section.directory, count: section.count, href: `${base}/browse/${section.directory}/`, group };
  });
  const isArticle = id.startsWith("wiki/");
  const page = isArticle
    ? topics.find((topic) => hasCurrent(topic.group)) ?? topics.find((topic) => topic.directory === topicOfArticle(id.slice("wiki/".length)))
    : undefined;
  // A topic's own page (/browse/wallet/, and /browse/payment-methods/ for Payment methods) is the
  // current entry of the topic list.
  const browsed = !isArticle && id.startsWith("browse/") ? topics.find((topic) => topic.label === title) : undefined;
  let topic;
  if (page) {
    const anyCurrent = hasCurrent(page.group);
    const list = rows(page.group.entries);
    topic = {
      label: page.label,
      directory: page.directory,
      count: page.count,
      href: page.href,
      hub: hubs.includes(page.directory),
      filter: page.count > FILTER_FROM,
      items: railItems(page.group.entries, anyCurrent),
      around: around(list, list.findIndex((link) => link.isCurrent)).map((link) => ({ type: "link", label: link.label, href: link.href, current: Boolean(link.isCurrent) })),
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
