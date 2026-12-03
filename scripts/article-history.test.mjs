import test from "node:test";
import assert from "node:assert/strict";
import {
  CLEANUP_COMMITS, LOG_FORMAT, RESTORED_THROUGH, allArticleHistories, describeEdit, editsByFile, loginFromEmail, loginsFromBotMessage, parseLog,
} from "./lib/article-history.mjs";
import { aboutPage } from "./lib/about-page.mjs";

// "About this page": each article's changes since the restoration, from git (article-history.mjs),
// and what the card shows (about-page.mjs).

const sha = (n) => String(n).padStart(40, "0");
const commit = (n, subject, files, { body = "", email = "noreply@github.com", parents = [sha(n + 100), sha(n + 200)], date = "2026-12-03T11:41:20Z", hash = sha(n) } = {}) =>
  `\x1e${hash}\x1f${parents.join(" ")}\x1f${date}\x1f${email}\x1f${subject}\x1f${body}\x1d\n${files.map(([status, path]) => `${status}\t${path}`).join("\n")}\n`;
const A = (name) => `src/content/docs/wiki/${name}.md`;

test("the log format parses into commits with their files and status", () => {
  assert.match(LOG_FORMAT, /^%x1e%H%x1f%P%x1f%cI%x1f%ae%x1f%s%x1f%b%x1d$/);
  const [first] = parseLog(commit(1, "Merge pull request #241 from bisq-network/publish-patch-pr-239", [["M", A("bisq-2")], ["R100", `${A("old")}\t${A("new")}`]], { body: "Clarify Bisq2 role\n" }));
  assert.equal(first.sha, sha(1));
  assert.deepEqual(first.parents, [sha(101), sha(201)]);
  assert.equal(first.subject, "Merge pull request #241 from bisq-network/publish-patch-pr-239");
  assert.deepEqual([...first.files], [[A("bisq-2"), "M"], [A("new"), "R"]]);
});

test("the restoration, the cleanup and a file's creation are not edits", () => {
  const log = [
    commit(1, "Merge pull request #241 from bisq-network/publish-patch-pr-239", [["M", A("bisq-2")]]),
    commit(2, "Merge pull request #216 from hiciefte/cleanup/remove-migration-material", [["M", A("bisq-2")]], { hash: [...CLEANUP_COMMITS][1] }),
    commit(3, "Merge pull request #205 from hiciefte/docs/new-articles-stablecoin", [["A", A("stablecoin")]]),
    commit(4, "Merge pull request #167 from hiciefte/review/x", [["M", A("bisq-2")], ["M", "src/data/other.json"]]),
    commit(5, "Merge pull request #188 from hiciefte/ci/markdown-fidelity", [["M", A("bisq-2")]], { hash: RESTORED_THROUGH }),
    commit(6, "Restore original wiki wording for review", [["M", A("bisq-2")]]),
  ].join("");
  const byFile = editsByFile(parseLog(log));
  assert.deepEqual(byFile.get(A("bisq-2")).map((entry) => entry.subject.match(/#\d+/)[0]), ["#241", "#167"]);
  assert.equal(byFile.has(A("stablecoin")), false, "the pull request that added a file is not an edit of it");
  assert.equal(byFile.has("src/data/other.json"), false, "only articles");
  assert.equal(editsByFile(parseLog(commit(1, "x", [["M", A("bisq-2")]]))), undefined, "a shallow history that does not reach the restoration has no answer");
});

test("who made an edit is a GitHub login, from the fork, the editor branch, the bot's co-author or a no-reply address", () => {
  const parse = (subject, body = "", options = {}) => parseLog(commit(1, subject, [["M", A("x")]], { body, ...options }))[0];
  assert.deepEqual(describeEdit(parse("Merge pull request #167 from hiciefte/review/docs-p33", "Clarify Bisq 2 detached-signature verification\n")),
    { date: "2026-12-03T11:41:20Z", logins: ["hiciefte"], title: "Clarify Bisq 2 detached-signature verification", pull: 167, sha: sha(1) });
  assert.deepEqual(describeEdit(parse("Merge pull request #252 from bisq-network/suddenwhipvapor-patch-2", "Update bisq-2-wallet.md")).logins, ["suddenwhipvapor"]);
  const bot = parse("Merge pull request #241 from bisq-network/publish-patch-pr-239", "Clarify Bisq2 role");
  const messagesOfPull = () => [{ email: "41898282+github-actions[bot]@users.noreply.github.com", message: "Clarify Bisq2 role\n\nFrom #239 by @suddenwhipvapor, copied from abc.\n\nCo-authored-by: suddenwhipvapor <124399749+suddenwhipvapor@users.noreply.github.com>" }];
  assert.deepEqual(describeEdit(bot, { messagesOfPull }).logins, ["suddenwhipvapor"]);
  assert.deepEqual(loginsFromBotMessage("Publish X from issue #12\n\nText copied unchanged from issue #12, opened by pazza83."), ["pazza83"]);
  const other = parse("Merge pull request #9 from bisq-network/docs/branch", "A title");
  assert.deepEqual(describeEdit(other, { messagesOfPull: () => [{ email: "1+MwithM@users.noreply.github.com", message: "x" }, { email: "someone@example.org", message: "y" }] }).logins, ["MwithM"], "never a personal name or address");
  assert.deepEqual(describeEdit(parse("Fix a typo", "", { parents: [sha(9)], email: "5+HenrikJannsen@users.noreply.github.com" })), { date: "2026-12-03T11:41:20Z", logins: ["HenrikJannsen"], title: "Fix a typo", sha: sha(1) });
  assert.deepEqual(describeEdit(parse("Fix a typo", "", { parents: [sha(9)], email: "person@example.org" })).logins, []);
  assert.equal(loginFromEmail("124399749+suddenwhipvapor@users.noreply.github.com"), "suddenwhipvapor");
  assert.equal(loginFromEmail("takahiro@example.org"), undefined);
});

test("without git history the card says nothing about changes rather than something wrong", () => {
  const failing = () => { throw new Error("not a git repository"); };
  assert.deepEqual(allArticleHistories({ cwd: "/nowhere", git: failing }), { available: false, edits: new Map() });
  const shallow = () => commit(1, "Merge pull request #1 from x/y", [["M", A("x")]]);
  assert.equal(allArticleHistories({ cwd: "/shallow", git: shallow }).available, false);
});

const article = { slug: "bisq-2" };
const edits = [
  { date: "2026-12-03T11:41:20Z", logins: ["suddenwhipvapor"], title: "Clarify Bisq2 role", pull: 241, sha: sha(1) },
  { date: "2026-12-02T07:53:04Z", logins: ["hiciefte"], title: "Clarify Bisq 2 detached-signature verification", pull: 167, sha: sha(2) },
];

test("the card names the origin, the number of changes, the latest ones with who and the pull request, and the history", () => {
  const about = aboutPage({ article, history: () => ({ available: true, edits }) });
  assert.deepEqual(about, {
    origin: "Restored from the Bisq wiki snapshot of 18 Oct 2026",
    summary: "2 changes since, the latest on 3 Dec 2026",
    latest: [
      { date: "3 Dec 2026", who: "suddenwhipvapor", title: "Clarify Bisq2 role (#241)", href: "https://github.com/bisq-network/documentation/pull/241" },
      { date: "2 Dec 2026", who: "hiciefte", title: "Clarify Bisq 2 detached-signature verification (#167)", href: "https://github.com/bisq-network/documentation/pull/167" },
    ],
    rowLabel: "2 changes",
    historyHref: "https://github.com/bisq-network/documentation/commits/main/src/content/docs/wiki/bisq-2.md",
  });
  const many = aboutPage({ article, history: () => ({ available: true, edits: Array.from({ length: 8 }, () => edits[0]) }) });
  assert.equal(many.latest.length, 5, "at most five; the rest are in the history on GitHub");
  assert.equal(many.summary, "8 changes since, the latest on 3 Dec 2026");
});

test("unchanged, older and new articles, and a build without history", () => {
  assert.deepEqual(aboutPage({ article, history: () => ({ available: true, edits: [] }) }), {
    origin: "Restored from the Bisq wiki snapshot of 18 Oct 2026", summary: "No changes since", latest: [], rowLabel: "No changes",
    historyHref: "https://github.com/bisq-network/documentation/commits/main/src/content/docs/wiki/bisq-2.md",
  });
  assert.equal(aboutPage({ article: { slug: "emergency-multisig-payout-tool" }, history: () => ({ available: true, edits: [] }) }).origin, "Restored from an older copy of the Bisq wiki");
  const fresh = aboutPage({ newArticle: { added: "2026-11-18", file: "src/content/docs/wiki/stablecoin-payment-methods.md" }, history: () => ({ available: true, edits: [] }) });
  assert.equal(fresh.origin, "Written for this site, added 18 Nov 2026");
  const shallow = aboutPage({ article, history: () => ({ available: false, edits: [] }) });
  assert.deepEqual([shallow.summary, shallow.rowLabel, shallow.latest], [undefined, "History", []]);
  assert.equal(aboutPage({ history: () => ({ available: true, edits }) }), undefined, "no card on other pages");
});

test("on this repository's history, Bisq 2's edits are the two pull requests since the restoration", () => {
  const { available, edits: live } = allArticleHistories();
  if (!available) return; // a shallow clone: check.yml fetches the whole history
  const bisq2 = live.get(A("bisq-2")).map((entry) => entry.pull);
  assert.ok(bisq2.includes(241) && bisq2.includes(167), String(bisq2));
  assert.ok(!bisq2.includes(188) && !bisq2.includes(215) && !bisq2.includes(216), "no restoration or cleanup");
});
