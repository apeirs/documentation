// What "About this page" shows for an article (src/components/AboutPage.astro, the card in the right
// rail and the closed row under the title): where the article comes from, how many changes it has had
// since and when the latest was, the latest changes with who made them and their pull request, and
// the link to its full history on GitHub. The changes come from scripts/lib/article-history.mjs.
import { additionalArticles } from "./additional-articles.mjs";
import { articleHistory } from "./article-history.mjs";
import { REPOSITORY } from "../../src/scripts/suggest-edit-links.mjs";

/** The date of the wiki snapshot the articles were restored from. */
export const SNAPSHOT = "2026-10-18";
/** How many of the latest changes the card lists; the rest are in the history on GitHub. */
export const LATEST = 5;
const OLDER_COPIES = new Set(additionalArticles.map((article) => article.slug));

export const formatDate = (value) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(value));
const changes = (count) => `${count} ${count === 1 ? "change" : "changes"}`;

/**
 * The card's content for a restored article or a new one, or undefined for any other page.
 * history(file) returns { available, edits } (newest first); available is false without git history.
 */
export function aboutPage({ article, newArticle, history = articleHistory }) {
  if (!article && !newArticle) return undefined;
  const file = article ? `src/content/docs/wiki/${article.slug}.md` : newArticle.file;
  const { available, edits } = history(file);
  const origin = newArticle
    ? `Written for this site, added ${formatDate(`${newArticle.added}T00:00:00Z`)}`
    : OLDER_COPIES.has(article.slug)
      ? "Restored from an older copy of the Bisq wiki"
      : `Restored from the Bisq wiki snapshot of ${formatDate(`${SNAPSHOT}T00:00:00Z`)}`;
  const summary = !available
    ? undefined
    : edits.length
      ? `${changes(edits.length)} since, the latest on ${formatDate(edits[0].date)}`
      : "No changes since";
  const latest = edits.slice(0, LATEST).map((edit) => ({
    date: formatDate(edit.date),
    who: edit.logins.join(", "),
    title: edit.pull ? `${edit.title} (#${edit.pull})` : edit.title,
    href: edit.pull ? `${REPOSITORY}/pull/${edit.pull}` : `${REPOSITORY}/commit/${edit.sha}`,
  }));
  const rowLabel = !available ? "History" : edits.length ? changes(edits.length) : "No changes";
  return { origin, summary, latest, rowLabel, historyHref: `${REPOSITORY}/commits/main/${file}` };
}
