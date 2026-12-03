import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
// yaml comes with Astro and Starlight.
import { parse } from "yaml";
import { BOT, mergeApprovedArticle } from "./lib/publish-article-github.mjs";
import { publishEditFromComment } from "./lib/publish-edit-github.mjs";
import { CODEOWNERS } from "./publish-article-fixtures.mjs";

// /publish on a reviewer's own pull request (publish-edit.yml and publish-edit-github.mjs), and the
// merge of the bot's pull request it opens (publish-article-merge.yml). The reviewers are the
// fixture's (publish-article-fixtures.mjs): Reviewer-One and reviewer-two.

const workflow = (name) => parse(readFileSync(`.github/workflows/${name}`, "utf8"));

test("the /publish workflow runs main's script on /publish comments on pull requests, with no shell step and no comment in expressions", () => {
  const file = workflow("publish-edit.yml");
  assert.deepEqual(file.on, { issue_comment: { types: ["created"] } });
  assert.deepEqual(file.permissions, { contents: "read" });
  assert.deepEqual(Object.keys(file.jobs), ["publish"]);
  const job = file.jobs.publish;
  assert.deepEqual(job.permissions, { contents: "write", issues: "write", "pull-requests": "write" });
  // Every comment with /publish reaches the script, which applies the same rule as its tests (isPublishCommand).
  assert.equal(job.if, "github.event.issue.pull_request && contains(github.event.comment.body, '/publish')");
  assert.deepEqual(file.concurrency, { group: "publish-edit-${{ github.event.issue.number }}", "cancel-in-progress": false });
  // A skipped job reports success; a job named `check` would count as the required check.
  assert.notEqual(job.name ?? "publish", "check");
  const [checkout, script, ...rest] = job.steps;
  assert.deepEqual(rest, []);
  assert.match(checkout.uses, /^actions\/checkout@/);
  assert.deepEqual(checkout.with, { ref: "main", "persist-credentials": false }, "main, never the pull request");
  assert.match(script.uses, /^actions\/github-script@/);
  assert.equal(script.run, undefined);
  assert.doesNotMatch(script.with.script, /\$\{\{/, "no expressions in the script");
  assert.match(script.with.script, /import\(`\$\{process\.env\.GITHUB_WORKSPACE\}\/scripts\/lib\/publish-edit-github\.mjs`\)/);
  const text = readFileSync(".github/workflows/publish-edit.yml", "utf8");
  assert.doesNotMatch(text, /\$\{\{[^}]*comment\.body/, "the comment is never interpolated");
  assert.doesNotMatch(text, /pull_request_target|refs\/pull|head\.sha|head\.ref/, "nothing checks out the pull request");
});

test("the merge workflow starts for the bot's edit branches too", () => {
  const condition = workflow("publish-article-merge.yml").jobs.merge.if;
  for (const part of ["startsWith(github.event.pull_request.head.ref, 'publish-patch-issue-')", "startsWith(github.event.pull_request.head.ref, 'publish-patch-pr-')", `github.event.pull_request.user.login == '${BOT}'`, "github.event.pull_request.head.repo.full_name == github.repository"]) {
    assert.ok(condition.includes(part), part);
  }
});

// ---------- /publish against a fake GitHub ----------

const owner = "bisq-network";
const repo = "documentation";
const MAIN_SHA = "a".repeat(40);
const BASE_SHA = "b".repeat(40);
const HEAD_SHA = "c".repeat(40);
const blobId = (text) => createHash("sha1").update(text).digest("hex");
const httpError = (status, message) => Object.assign(new Error(message), { status });
const WALLET = "src/content/docs/wiki/wallet.md";
const ZELLE = "src/content/docs/wiki/zelle.md";
const IMAGE = "public/media/wiki/new-screen.png";
const IMAGE_BYTES = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 1, 2, 3]);

/** main, the merge base and the reviewer's head commit as files; blobs by id. */
function repository({ mainChanges = {} } = {}) {
  const base = { [WALLET]: "Wallet before.\n", [ZELLE]: "Zelle before.\n" };
  const main = { ...base, "src/data/other.json": "{}\n", ...mainChanges };
  const head = { ...base, [WALLET]: "Wallet, edited by the reviewer.\n", [IMAGE]: IMAGE_BYTES };
  const blobs = new Map();
  const ids = (files) => Object.fromEntries(Object.entries(files).map(([path, contents]) => {
    const id = blobId(contents);
    blobs.set(id, Buffer.from(contents));
    return [path, id];
  }));
  return { commits: new Map([[MAIN_SHA, ids(main)], [BASE_SHA, ids(base)], [HEAD_SHA, ids(head)]]), blobs };
}
const changed = (repoState, paths) => paths.map((path) => ({ filename: path, status: path === IMAGE ? "added" : "modified", sha: repoState.commits.get(HEAD_SHA)[path] }));

function fakeGitHub({ pull = reviewerPull(), files, mainChanges, botBranch, openPulls = [], createError } = {}) {
  const state = repository({ mainChanges });
  const compared = files ?? changed(state, [WALLET, IMAGE]);
  const log = [];
  const branches = new Map(botBranch ? [["publish-patch-pr-41", botBranch.sha]] : []);
  const parents = new Map(botBranch ? [[botBranch.sha, botBranch.parent]] : []);
  let count = 0;
  const github = {
    paginate: async (method, params) => (await method(params)).data,
    graphql: async (_query, { input }) => {
      assert.equal(branches.get(input.branch.branchName), input.expectedHeadOid, "commits on the head it set");
      const oid = String(++count).padStart(40, "d");
      branches.set(input.branch.branchName, oid);
      log.push(["commit", { ...input.message, files: Object.fromEntries(input.fileChanges.additions.map(({ path, contents }) => [path, Buffer.from(contents, "base64")])), deletions: input.fileChanges.deletions }]);
      return { createCommitOnBranch: { commit: { oid } } };
    },
    rest: {
      pulls: {
        get: async ({ pull_number }) => { assert.equal(pull_number, 41); return { data: pull }; },
        list: async ({ head, state: wanted }) => { assert.equal(head, `${owner}:publish-patch-pr-41`); assert.equal(wanted, "open"); return { data: openPulls }; },
        create: async (params) => { if (createError) throw createError; log.push(["pull", params]); return { data: { number: 60 } }; },
        update: async ({ pull_number, title, body }) => { log.push(["update", pull_number, title, body]); },
      },
      repos: {
        compareCommitsWithBasehead: async ({ basehead }) => {
          assert.equal(basehead, `${MAIN_SHA}...${HEAD_SHA}`, "pinned to the head commit it read");
          return { data: { merge_base_commit: { sha: BASE_SHA }, files: compared } };
        },
        getContent: async ({ path, ref }) => {
          const id = state.commits.get(ref)?.[path];
          if (!id) throw httpError(404, "Not Found");
          return { data: { sha: id } };
        },
      },
      git: {
        getBlob: async ({ file_sha }) => ({ data: { encoding: "base64", content: state.blobs.get(file_sha).toString("base64").replace(/(.{4})/g, "$1\n") } }),
        getRef: async ({ ref }) => {
          const sha = branches.get(ref.replace(/^heads\//, ""));
          if (!sha) throw httpError(404, "Not Found");
          return { data: { object: { sha } } };
        },
        getCommit: async ({ commit_sha }) => ({ data: { parents: [{ sha: parents.get(commit_sha) }] } }),
        createRef: async ({ ref, sha }) => { log.push(["branch", ref, sha]); branches.set(ref.replace(/^refs\/heads\//, ""), sha); },
        updateRef: async ({ ref, sha, force }) => { log.push(["reset", ref, sha, force]); branches.set(ref.replace(/^heads\//, ""), sha); },
      },
      issues: {
        createComment: async ({ issue_number, body }) => { log.push(["comment", issue_number, body]); },
        addLabels: async ({ issue_number, labels }) => { log.push(["label", issue_number, labels]); },
      },
    },
  };
  return { github, log, state };
}

function reviewerPull(changes = {}) {
  return {
    number: 41, state: "open", title: "Wallet: say where the backup goes", user: { login: "Reviewer-One", id: 4242 },
    base: { ref: "main" }, head: { sha: HEAD_SHA, ref: "Reviewer-One-patch-1", repo: { full_name: `${owner}/${repo}` } }, ...changes,
  };
}
const core = () => {
  const messages = [];
  return { messages, info: (text) => messages.push(text), notice: (text) => messages.push(text), warning: (text) => messages.push(`warning: ${text}`) };
};
const commentContext = ({ body = "/publish", login = "reviewer-one", pullRequest = true } = {}) => ({
  repo: { owner, repo }, serverUrl: "https://github.com", runId: 8,
  payload: { action: "created", issue: { number: 41, ...(pullRequest ? { pull_request: { url: "…" } } : {}) }, comment: { body, user: { login } } },
});
const publish = (fake, context = commentContext()) => publishEditFromComment({ github: fake.github, context, core: core(), codeowners: CODEOWNERS, mainSha: MAIN_SHA });
const kinds = (log) => log.map(([kind]) => kind);

test("a reviewer's /publish on their own pull request becomes a branch from main, one commit with the head's files, a labelled pull request and a comment", async () => {
  const fake = fakeGitHub();
  await publish(fake);
  assert.deepEqual(kinds(fake.log), ["branch", "commit", "pull", "label", "comment"]);
  assert.deepEqual(fake.log[0], ["branch", "refs/heads/publish-patch-pr-41", MAIN_SHA]);
  const commit = fake.log[1][1];
  assert.equal(commit.headline, "Wallet: say where the backup goes");
  assert.equal(commit.body, `From #41 by @Reviewer-One, copied from ${HEAD_SHA}.\n\nCo-authored-by: Reviewer-One <4242+Reviewer-One@users.noreply.github.com>`);
  assert.deepEqual(Object.keys(commit.files), [WALLET, IMAGE]);
  assert.equal(commit.files[WALLET].toString(), "Wallet, edited by the reviewer.\n");
  assert.deepEqual(commit.files[IMAGE], IMAGE_BYTES, "binary files are copied byte for byte");
  assert.deepEqual(commit.deletions, []);
  const pull = fake.log[2][1];
  assert.deepEqual([pull.title, pull.head, pull.base, pull.draft], ["Wallet: say where the backup goes", "publish-patch-pr-41", "main", false]);
  for (const words of ["_Automated pull request, opened from #41", "after @Reviewer-One commented `/publish`", `as of \`${HEAD_SHA}\``, `\`${WALLET}\``, `\`${IMAGE}\` (new image)`, "Approve workflows to run", "in either order", "push to #41 and comment `/publish` there again", "#41 is closed when this pull request merges"]) {
    assert.ok(pull.body.includes(words), words);
  }
  assert.deepEqual(fake.log[3], ["label", 60, ["wording-proposal"]]);
  assert.match(fake.log[4][2], /^Continued in #60\. On #60, in either order: click \*\*Approve workflows to run\*\*.*Push more changes here and comment `\/publish` again; this pull request closes when #60 merges\.$/);
});

test("a later /publish resets the bot's branch to main, commits the new head and asks for both steps again", async () => {
  const fake = fakeGitHub({ botBranch: { sha: "e".repeat(40), parent: MAIN_SHA }, openPulls: [{ number: 60, title: "Old title", body: `as of \`${"9".repeat(40)}\`` }] });
  await publish(fake);
  assert.deepEqual(kinds(fake.log), ["reset", "commit", "update", "comment"]);
  assert.deepEqual(fake.log[0], ["reset", "heads/publish-patch-pr-41", MAIN_SHA, true]);
  assert.equal(fake.log[2][2], "Wallet: say where the backup goes");
  assert.ok(fake.log[2][3].includes(HEAD_SHA));
  assert.match(fake.log[3][2], /^Updated #60 with `ccccccc`\. Both steps are needed again on #60/);
});

test("/publish again with nothing new says so and commits nothing; once main moved, it recommits", async () => {
  const same = { number: 60, title: "Wallet: say where the backup goes", body: `as of \`${HEAD_SHA}\`` };
  const fake = fakeGitHub({ botBranch: { sha: "e".repeat(40), parent: MAIN_SHA }, openPulls: [same] });
  await publish(fake);
  assert.deepEqual(fake.log, [["comment", 41, "#60 already has `ccccccc` on the current main; nothing to update."]]);
  const moved = fakeGitHub({ botBranch: { sha: "e".repeat(40), parent: "f".repeat(40) }, openPulls: [same] });
  await publish(moved);
  assert.deepEqual(kinds(moved.log), ["reset", "commit", "update", "comment"]);
});

test("only the pull request's author, on the reviewers' line, publishes it", async () => {
  const stranger = fakeGitHub();
  await publish(stranger, commentContext({ login: "someone" }));
  assert.deepEqual(stranger.log, [], "no reply to people outside the reviewers");
  const otherReviewer = fakeGitHub();
  await publish(otherReviewer, commentContext({ login: "reviewer-two" }));
  assert.deepEqual(kinds(otherReviewer.log), ["comment"]);
  assert.equal(otherReviewer.log[0][2], "`/publish` publishes a documentation reviewer's own edit, so nothing was published. A change from anyone else is reviewed and approved on its pull request, as usual.");
  const notAReviewer = fakeGitHub({ pull: reviewerPull({ user: { login: "someone", id: 1 } }) });
  await publish(notAReviewer, commentContext({ login: "someone" }));
  assert.deepEqual(notAReviewer.log, [], "an author outside the reviewers gets nothing");
});

test("other comments, and comments on issues, do nothing", async () => {
  for (const context of [commentContext({ body: "/publisher" }), commentContext({ body: "LGTM\n/publish" }), commentContext({ pullRequest: false })]) {
    const fake = fakeGitHub();
    await publish(fake, context);
    assert.deepEqual(fake.log, []);
  }
});

test("a pull request /publish does not copy is refused on it, with the reason, and leaves no branch", async () => {
  const cases = [
    [{ pull: reviewerPull({ state: "closed" }) }, "Not published: this pull request is closed."],
    [{ pull: reviewerPull({ base: { ref: "other" } }) }, "Not published: this pull request targets `other`, not `main`."],
    [{ pull: reviewerPull({ head: { sha: HEAD_SHA, ref: "publish-patch-issue-12", repo: { full_name: `${owner}/${repo}` } } }) }, "Not published: this pull request is the bot's own."],
    [{ files: [{ filename: WALLET, status: "modified", sha: "1" }, { filename: "src/data/shared-values.yaml", status: "modified", sha: "2" }] }, "it also changes src/data/shared-values.yaml (modified)"],
    [{ files: [{ filename: "src/content/docs/wiki/new-guide.md", status: "added", sha: "1" }] }, "A new article goes through the Publish an article form"],
    [{ mainChanges: { [WALLET]: "Wallet, changed on main meanwhile.\n" } }, `Not published: main changed \`${WALLET}\` since you started. Click **Update branch** on this pull request (or merge main into it), then comment \`/publish\` again.`],
    [{ mainChanges: { [IMAGE]: "another image" } }, `Not published: main already has \`${IMAGE}\`.`],
  ];
  for (const [options, words] of cases) {
    const fake = fakeGitHub(options);
    await publish(fake);
    assert.deepEqual(kinds(fake.log), ["comment"], words);
    assert.ok(fake.log[0][2].includes(words), `${words}\n${fake.log[0][2]}`);
  }
  const unrelated = fakeGitHub({ mainChanges: { [ZELLE]: "Zelle, changed on main.\n" } });
  await publish(unrelated);
  assert.deepEqual(kinds(unrelated.log), ["branch", "commit", "pull", "label", "comment"], "main's change to another article is no reason to refuse");
  assert.deepEqual(Object.keys(unrelated.log[1][1].files), [WALLET, IMAGE], "and it is not copied back");
});

test("a failing API call is explained on the pull request with the run's address", async () => {
  const fake = fakeGitHub({ createError: httpError(403, "GitHub Actions is not permitted to create or approve pull requests.") });
  await assert.rejects(publish(fake), /not permitted/);
  assert.match(fake.log.at(-1)[2], /^Publishing failed: GitHub answered 403, GitHub Actions is not permitted.*actions\/runs\/8$/);
});

// ---------- Merging the bot's pull request for an edit ----------

const BOT_HEAD = "e".repeat(40);
const editPull = (changes = {}) => ({
  number: 60, state: "open", user: { login: BOT }, base: { ref: "main" },
  head: { sha: BOT_HEAD, ref: "publish-patch-pr-41", repo: { full_name: `${owner}/${repo}` } }, ...changes,
});
const editFiles = [{ filename: WALLET, status: "modified" }, { filename: IMAGE, status: "added" }];

function fakeMerge({ pull = editPull(), files = editFiles, original = reviewerPull(), copied = HEAD_SHA, others = [{ number: 41 }], runs = [{ id: 9, status: "completed", conclusion: "success", head_sha: BOT_HEAD, head_branch: "publish-patch-pr-41", created_at: "2026-12-03T10:00:00Z", html_url: "https://github.com/x/runs/9" }], deleteError } = {}) {
  const log = [];
  const github = {
    paginate: async (method, params) => (await method(params)).data,
    rest: {
      pulls: {
        get: async ({ pull_number }) => ({ data: pull_number === 60 ? pull : original }),
        list: async ({ head, state }) => { assert.equal(state, "open"); log.push(["list", head]); return { data: others }; },
        listFiles: async () => ({ data: files }),
        listCommits: async () => ({ data: [{ sha: BOT_HEAD, commit: { message: `Wallet: say where the backup goes\n\nFrom #41 by @Reviewer-One, copied from ${copied}.\n\nCo-authored-by: Reviewer-One <4242+Reviewer-One@users.noreply.github.com>` } }] }),
        listReviews: async () => ({ data: [{ user: { login: "Reviewer-One" }, state: "APPROVED", commit_id: BOT_HEAD }] }),
        merge: async (params) => { log.push(["merge", params.pull_number, params.sha]); return { data: { sha: "f".repeat(40) } }; },
        update: async ({ pull_number, state }) => { log.push(["close", pull_number, state]); },
      },
      actions: {
        listWorkflowRuns: async () => ({ data: { workflow_runs: runs } }),
        listJobsForWorkflowRun: async () => ({ data: [{ name: "check", conclusion: "success" }] }),
        createWorkflowDispatch: async ({ workflow_id }) => { log.push(["dispatch", workflow_id]); },
      },
      git: {
        deleteRef: async ({ ref }) => {
          if (deleteError && ref !== "heads/publish-patch-pr-41") throw deleteError;
          log.push(["delete", ref]);
        },
      },
      issues: {
        listComments: async () => ({ data: [] }),
        createComment: async ({ issue_number, body }) => { log.push(["comment", issue_number, body]); },
        update: async () => { throw new Error("an edit closes the pull request, not an issue"); },
      },
    },
  };
  return { github, log };
}
const merge = async (fake) => {
  const log = core();
  await mergeApprovedArticle({ github: fake.github, context: { repo: { owner, repo }, payload: { review: { state: "approved" }, pull_request: { number: 60 } } }, core: log, waitMinutes: 1, pollSeconds: 60, now: () => 0, sleep: async () => {} });
  return log.messages;
};

test("an approved edit merges pinned, deploys, closes the reviewer's pull request and deletes both branches", async () => {
  const fake = fakeMerge();
  await merge(fake);
  assert.deepEqual(fake.log, [
    ["merge", 60, BOT_HEAD],
    ["dispatch", "pages.yml"],
    ["comment", 60, "Merged as `fffffff` and publishing: the change is live on the site in a few minutes."],
    ["comment", 41, "Published in #60 (`fffffff`)."],
    ["close", 41, "closed"],
    ["delete", "heads/publish-patch-pr-41"],
    ["list", `${owner}:Reviewer-One-patch-1`],
    ["delete", "heads/Reviewer-One-patch-1"],
  ]);
});

test("the reviewer's branch stays when it is a fork's, another open pull request uses it, or it is not an editor branch; a failed delete only warns", async () => {
  for (const [options, label] of [
    [{ original: reviewerPull({ head: { sha: HEAD_SHA, ref: "Reviewer-One-patch-1", repo: { full_name: "Reviewer-One/documentation" } } }) }, "fork"],
    [{ others: [{ number: 41 }, { number: 77 }] }, "used by #77"],
    [{ original: reviewerPull({ head: { sha: HEAD_SHA, ref: "docs/wallet", repo: { full_name: `${owner}/${repo}` } } }) }, "not <login>-patch-<n>"],
    [{ original: reviewerPull({ head: { sha: HEAD_SHA, ref: "main", repo: { full_name: `${owner}/${repo}` } } }) }, "main"],
  ]) {
    const fake = fakeMerge(options);
    await merge(fake);
    assert.deepEqual(fake.log.filter(([kind]) => kind === "delete"), [["delete", "heads/publish-patch-pr-41"]], label);
  }
  const failing = fakeMerge({ deleteError: httpError(422, "Reference does not exist") });
  const messages = await merge(failing);
  assert.ok(messages.includes("warning: Could not delete Reviewer-One-patch-1: 422 Reference does not exist"));
});

test("an edit pull request that changes anything else is not merged, and a failed check points back to /publish", async () => {
  for (const files of [[...editFiles, { filename: "src/data/shared-values.yaml", status: "modified" }], [{ filename: "src/content/docs/wiki/new.md", status: "added" }, { filename: "src/data/new-articles.json", status: "modified" }], [{ filename: IMAGE, status: "added" }]]) {
    const fake = fakeMerge({ files });
    await merge(fake);
    assert.deepEqual(fake.log, [], JSON.stringify(files));
  }
  const failed = fakeMerge({ runs: [{ id: 9, status: "completed", conclusion: "failure", head_sha: BOT_HEAD, head_branch: "publish-patch-pr-41", created_at: "2026-12-03T10:00:00Z", html_url: "https://github.com/x/runs/9" }] });
  await merge(failed);
  assert.deepEqual(kinds(failed.log), ["comment"]);
  assert.match(failed.log[0][2], /^Not merged: `check` did not pass on `eeeeeee` \(failure\)\..* To fix it, push the fix to #41 and comment `\/publish` there again; the pull request is updated, and both steps are needed again\.$/);
});

test("a reviewer's pull request with commits after the copied one stays open, keeps its branch and says what is not published", async () => {
  const moved = fakeMerge({ original: reviewerPull({ head: { sha: "9".repeat(40), ref: "Reviewer-One-patch-1", repo: { full_name: `${owner}/${repo}` } } }) });
  await merge(moved);
  assert.deepEqual(moved.log.map(([kind]) => kind), ["merge", "dispatch", "comment", "comment", "delete"], "no close, and only the bot's branch is deleted");
  assert.deepEqual(moved.log.at(-1), ["delete", "heads/publish-patch-pr-41"]);
  assert.equal(moved.log[3][1], 41);
  assert.equal(moved.log[3][2], "Published in #60 (`fffffff`). It holds this pull request as of `ccccccc`; the commits after that, up to `9999999`, are not published. Comment `/publish` again to publish them, or close this pull request.");
  const unknown = fakeMerge({ copied: "not-a-sha" });
  await merge(unknown);
  assert.ok(!unknown.log.some(([kind]) => kind === "close"), "without the copied commit in the message, nothing is closed");
  assert.match(unknown.log.find(([kind, number]) => kind === "comment" && number === 41)[2], /as of `an earlier commit`/);
});
