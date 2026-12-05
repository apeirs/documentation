// Each article's changes since the Bisq wiki was restored, read from git at build time, for
// "About this page" (src/components/AboutPage.astro).
//
// The history of every article starts with bulk steps that touched all of them: the restoration and
// its Markdown conversion (up to and including #188, merged 11 Nov 2026) and the cleanup of
// 30 Nov 2026 (#215 wrote the build-time repairs into the articles, #216 removed the migration
// material). Those are left out, and so is the commit that added a file. Every later change on
// main is an edit, named by the pull request that brought it.
//
// Who made an edit is a GitHub login, never a commit's personal name:
// - a pull request from a fork: the fork's owner ("Merge pull request #n from <owner>/<branch>");
// - from GitHub's web editor in this repository: the login in its <login>-patch-<n> branch;
// - from the publish bot (publish-patch-issue-<n>, publish-patch-pr-<n>): the reviewer its commit
//   names ("Co-authored-by", or "opened by <login>" for an article from the issue form);
// - otherwise the login in a commit's GitHub no-reply address, if it has one.
//
// The build needs the repository's history: check.yml and pages.yml check out main with
// fetch-depth 0. In a shallow clone there is no history to read, and articleHistory() says so
// (available: false) instead of showing a wrong count.
//
// Node's own modules only.
import { execFileSync } from "node:child_process";

/** #188's merge: the last commit of the restoration and its Markdown conversion. */
export const RESTORED_THROUGH = "4c216b7de14c384625feb6556c34078543ae43b3";
/** The cleanup of 30 Nov 2026 (#215, #216): mechanical changes to many articles, not edits. */
export const CLEANUP_COMMITS = new Set([
  "d02399b119293d233ed5fd490101774f7d676c18",
  "ef4b23c765585323662057a2f1c33f837f50fd33",
]);
export const ARTICLES = "src/content/docs/wiki/";
const OWN_REPOSITORY_OWNER = "bisq-network";

const MERGE = /^Merge pull request #(\d+) from ([^/\s]+)\/(\S+)/;
const BOT_BRANCH = /^publish-patch-(?:pr|issue)-\d+$/;
const EDITOR_BRANCH = /^([A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)-patch-\d+$/;
const NOREPLY = /^(?:\d+\+)?([A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)@users\.noreply\.github\.com$/i;
const LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/;

const runGit = (args, cwd) => execFileSync("git", args, { cwd, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });

/** The GitHub login in a no-reply address, or undefined. */
export function loginFromEmail(email) {
  return NOREPLY.exec(String(email ?? "").trim())?.[1];
}

/** Logins a publish-bot commit names: its Co-authored-by lines, or "opened by <login>" (issue form). */
export function loginsFromBotMessage(message) {
  const text = String(message ?? "");
  const coAuthors = [...text.matchAll(/^Co-authored-by:\s*([^<\n]*?)\s*<([^>\n]*)>/gim)]
    .map(([, name, email]) => loginFromEmail(email) ?? (LOGIN.test(name) ? name : undefined))
    .filter(Boolean);
  if (coAuthors.length) return coAuthors;
  const opener = /\bopened by ([A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)\./.exec(text)?.[1];
  return opener ? [opener] : [];
}

/**
 * Parse `git log --first-parent --diff-merges=first-parent --name-status` output written with the
 * format below into commits, newest first: { sha, parents, date, email, subject, body, files }.
 * files maps a path to its status letter (A, M, D, R…; a rename lists its new path).
 */
export const LOG_FORMAT = "%x1e%H%x1f%P%x1f%cI%x1f%ae%x1f%s%x1f%b%x1d";
export function parseLog(text) {
  return String(text).split("\x1e").filter((chunk) => chunk.trim()).map((chunk) => {
    const [header, names = ""] = chunk.split("\x1d");
    const [sha, parents, date, email, subject, body] = header.split("\x1f");
    const files = new Map();
    for (const line of names.split("\n")) {
      const parts = line.split("\t");
      if (parts.length < 2) continue;
      const status = parts[0].charAt(0);
      files.set(parts.at(-1), status);
    }
    return { sha, parents: parents.trim().split(/\s+/).filter(Boolean), date, email, subject, body: body ?? "", files };
  });
}

/**
 * The edits in parsed commits (newest first): commits after RESTORED_THROUGH, without the cleanup
 * commits; per file, without the commit that added it. Returns Map<file, commits>; undefined when the
 * history does not reach back to RESTORED_THROUGH (a shallow clone).
 */
export function editsByFile(commits) {
  const cut = commits.findIndex((commit) => commit.sha === RESTORED_THROUGH);
  if (cut < 0) return undefined;
  const byFile = new Map();
  for (const commit of commits.slice(0, cut)) {
    if (CLEANUP_COMMITS.has(commit.sha)) continue;
    for (const [file, status] of commit.files) {
      if (!file.startsWith(ARTICLES) || status === "A" || status === "D") continue;
      if (!byFile.has(file)) byFile.set(file, []);
      byFile.get(file).push(commit);
    }
  }
  return byFile;
}

/**
 * One edit as the card shows it: date, logins, title, pull request number (or the commit).
 * messagesOfPull(commit) gives the commits a merged pull request brought in: [{ email, message }].
 */
export function describeEdit(commit, { messagesOfPull = () => [] } = {}) {
  const merge = MERGE.exec(commit.subject);
  if (!merge) {
    const login = loginFromEmail(commit.email);
    return { date: commit.date, logins: login ? [login] : [], title: commit.subject, sha: commit.sha };
  }
  const [, number, owner, branch] = merge;
  const title = commit.body.split("\n").map((line) => line.trim()).find(Boolean) ?? commit.subject;
  let logins = [];
  if (owner !== OWN_REPOSITORY_OWNER) logins = [owner];
  else if (BOT_BRANCH.test(branch)) logins = [...new Set(messagesOfPull(commit).flatMap((entry) => loginsFromBotMessage(entry.message)))];
  else if (EDITOR_BRANCH.test(branch)) logins = [EDITOR_BRANCH.exec(branch)[1]];
  else logins = [...new Set(messagesOfPull(commit).map((message) => loginFromEmail(message.email)).filter(Boolean))];
  return { date: commit.date, logins, title, pull: Number(number), sha: commit.sha };
}

let cache;
/**
 * Every article's edits, read once per build. { available, edits: Map<file, edit[]> } with the
 * newest edit first.
 */
export function allArticleHistories({ cwd = process.cwd(), git = runGit } = {}) {
  if (cache && cache.cwd === cwd && cache.git === git) return cache.result;
  let result = { available: false, edits: new Map() };
  try {
    const commits = parseLog(git(["log", "--first-parent", "--diff-merges=first-parent", "--name-status", `--format=${LOG_FORMAT}`, "HEAD", "--", ARTICLES], cwd));
    const byFile = editsByFile(commits);
    if (byFile) {
      const pullMessages = new Map();
      // The commits a pull request brought in, for the bot's co-author lines and no-reply addresses.
      const messagesOfPull = (commit) => {
        if (commit.parents.length < 2) return [];
        if (!pullMessages.has(commit.sha)) {
          const log = git(["log", "--format=%x1e%ae%x1f%B", `${commit.parents[0]}..${commit.parents[1]}`], cwd);
          pullMessages.set(commit.sha, log.split("\x1e").filter((entry) => entry.trim()).map((entry) => {
            const [email, ...message] = entry.split("\x1f");
            return { email, message: message.join("\x1f") };
          }));
        }
        return pullMessages.get(commit.sha);
      };
      const edits = new Map();
      for (const [file, list] of byFile) edits.set(file, list.map((commit) => describeEdit(commit, { messagesOfPull })));
      result = { available: true, edits };
    }
  } catch {
    // No git, or not a repository: the card shows no history rather than failing the build.
  }
  cache = { cwd, git, result };
  return result;
}

/** One article's edits, newest first: { available, edits }. */
export function articleHistory(file, options) {
  const { available, edits } = allArticleHistories(options);
  return { available, edits: edits.get(file) ?? [] };
}
