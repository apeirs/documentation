// What `/publish` may copy from a documentation reviewer's own pull request, for
// .github/workflows/publish-edit.yml, and the commit the bot makes of it. The GitHub side is in
// publish-edit-github.mjs.
//
// An edit takes the route a reviewer's new article takes (publish-article.mjs): review is for changes
// from outside the documentation reviewers, and a reviewer's own change is approved by that reviewer.
// So the rules here stay narrow: changes to existing articles and, optionally, new images. New
// articles use the Publish an article form; shared values, the other CODEOWNERS data files and
// everything else keep the normal review.
//
// Node's own modules only: the workflow runs this file from main without `npm ci`.
import { ARTICLE_DIRECTORY, PublishRefusal } from "./publish-article.mjs";

/** The comment that asks for it: its first line is exactly this. */
export const COMMAND = "/publish";
// The bot's branch, publish-patch-pr-<number>. Like publish-patch-issue-<number>
// (publish-article.mjs) it falls under the "All branches" ruleset's *-patch-* exclusion, so the
// bot can commit to it and reset it; no slash, because a ruleset's * does not match one.
export const EDIT_BRANCH_PREFIX = "publish-patch-pr-";
/** label-pr.yml labels changed articles `wording-proposal`, but does not run for the bot's pull requests. */
export const EDIT_LABEL = "wording-proposal";
export const MEDIA_DIRECTORY = "public/media/";

const ARTICLE = new RegExp(`^${ARTICLE_DIRECTORY.replaceAll("/", "\\/")}[a-z0-9]+(?:-[a-z0-9]+)*\\.mdx?$`);
// Raster images only, the kinds public/media/ holds: an SVG can carry script.
const MEDIA = /^public\/media\/(?:[A-Za-z0-9_][A-Za-z0-9._-]*\/)*[A-Za-z0-9_][A-Za-z0-9._-]*\.(?:png|jpe?g|gif|webp)$/i;

/** True when the comment's first line is `/publish`; more lines after it are fine. */
export function isPublishCommand(body) {
  const [first = ""] = String(body ?? "").replace(/^﻿/, "").split(/\r?\n/, 1);
  return first.trim() === COMMAND;
}

/** An existing article that the pull request changes. */
export const isEditedArticle = (file) => ARTICLE.test(file.filename ?? "") && file.status === "modified";
/** An image the pull request adds. `..` cannot occur: no path segment may start with a dot. */
export const isAddedImage = (file) => MEDIA.test(file.filename ?? "") && file.status === "added";

/** Why these changed files are not only changes to existing articles plus new images, or undefined. */
export function notEditFiles(files) {
  const other = files.filter((file) => !isEditedArticle(file) && !isAddedImage(file));
  if (other.length) return `it also changes ${other.map((file) => `${file.filename} (${file.status})`).sort().join(", ")}`;
  if (!files.some(isEditedArticle)) return "it changes no existing article";
  return undefined;
}

/** Refuse, in words for the reviewer, a pull request whose files /publish does not copy. */
export function checkEditFiles(files) {
  const reason = notEditFiles(files);
  if (!reason) return;
  throw new PublishRefusal(`\`${COMMAND}\` copies changes to existing articles in \`${ARTICLE_DIRECTORY}\`, and new images in \`${MEDIA_DIRECTORY}\`, and nothing else; ${reason}. A new article goes through the Publish an article form; other files keep the normal review, so a maintainer or another reviewer merges this pull request as usual.`);
}

/**
 * The bot's commit: the pull request's title, where it comes from (the pull request and the head commit
 * copied, which the merge compares with the pull request's head before closing it), and the reviewer as
 * co-author, so the article's history still shows who wrote the change. GitHub's no-reply address
 * needs the account's id.
 */
export function editCommitMessage({ title, number, login, id, sha }) {
  return {
    headline: String(title).replace(/\s+/g, " ").trim(),
    body: `From #${number} by @${login}, copied from ${sha}.\n\nCo-authored-by: ${login} <${id}+${login}@users.noreply.github.com>`,
  };
}

/** The reviewer's head commit a bot commit copied, from its message, or undefined. */
export function copiedFrom(message) {
  return /\bcopied from ([0-9a-f]{40})\./.exec(String(message ?? ""))?.[1];
}
