import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
// yaml comes with Astro and Starlight.
import { parse } from "yaml";
import { BRANCH_PREFIX, FORM_FIELDS, FORM_TITLE_PREFIX, MANIFEST, parseIssueForm, planArticle } from "./lib/publish-article.mjs";
import { BOT, approvedAt, mergeApprovedArticle, notArticleFiles, publishFromIssue, readMain } from "./lib/publish-article-github.mjs";
import { CODEOWNERS, MODEL_ENTRY, PUBLISHED_ENTRY, mainWith } from "./publish-article-fixtures.mjs";

// The two workflows that publish an article from an issue, and their script against a fake GitHub.
// Main's list already has an article an earlier issue published; the reviewers are the fixture's
// (publish-article-fixtures.mjs), not whoever the live CODEOWNERS names.
const main = mainWith({ items: [MODEL_ENTRY, PUBLISHED_ENTRY] });
const TODAY = "2026-12-02";
const SAMPLE = "Intro.\n\n## How it works\n\nText.\n\n### Seller's checklist\n\n- Check.\n\n## How it works\n\nAgain.\n\n## Fees {#fees}\n\nNone.";
const formBody = ({ title = "Paying with gift cards", section = "Trading", description = "How to pay for bitcoin with a gift card.", text = SAMPLE } = {}) =>
  [`### ${FORM_FIELDS.title}`, "", title, "", `### ${FORM_FIELDS.section}`, "", section, "", `### ${FORM_FIELDS.description}`, "", description, "", `### ${FORM_FIELDS.text}`, "", text].join("\n");
const plan = (fields = {}) => planArticle(parseIssueForm(formBody(fields)), { main, today: TODAY });

const workflow = (name) => parse(readFileSync(`.github/workflows/${name}`, "utf8"));
const steps = (file) => Object.values(file.jobs).flatMap((job) => job.steps ?? []);

test("the publish workflow runs main's script on form issues, with no shell step and no issue text in expressions", () => {
  const file = workflow("publish-article.yml");
  assert.deepEqual(file.on, { issues: { types: ["opened", "edited"] } });
  assert.deepEqual(file.permissions, { contents: "read" });
  assert.deepEqual(Object.keys(file.jobs), ["publish"]);
  assert.deepEqual(file.jobs.publish.permissions, { contents: "write", issues: "write", "pull-requests": "write" });
  assert.equal(file.jobs.publish.if, `startsWith(github.event.issue.title, '${FORM_TITLE_PREFIX.trim()}')`);
  assert.deepEqual(file.concurrency, { group: "publish-article-${{ github.event.issue.number }}", "cancel-in-progress": false });
});

test("the merge workflow starts on approvals of the bot's pull requests and runs main's script", () => {
  const file = workflow("publish-article-merge.yml");
  assert.deepEqual(file.on, { pull_request_review: { types: ["submitted"] } });
  assert.deepEqual(file.permissions, { contents: "read" });
  assert.deepEqual(Object.keys(file.jobs), ["merge"]);
  assert.deepEqual(file.jobs.merge.permissions, { actions: "write", contents: "write", issues: "write", "pull-requests": "write" });
  for (const condition of ["github.event.review.state == 'approved'", "startsWith(github.event.pull_request.head.ref, 'publish-patch-issue-')", "github.event.pull_request.head.repo.full_name == github.repository", `github.event.pull_request.user.login == '${BOT}'`]) {
    assert.ok(file.jobs.merge.if.includes(condition), condition);
  }
  assert.equal(file.concurrency["cancel-in-progress"], false);
});

test("both workflows check out main only, have no shell step and no job named check", () => {
  for (const name of ["publish-article.yml", "publish-article-merge.yml"]) {
    const file = workflow(name);
    // A skipped job reports success; a job named `check` would count as the required check.
    for (const [id, job] of Object.entries(file.jobs)) assert.notEqual(job.name ?? id, "check", name);
    const [checkout, script, ...rest] = steps(file);
    assert.deepEqual(rest, [], name);
    assert.match(checkout.uses, /^actions\/checkout@/);
    assert.deepEqual(checkout.with, { ref: "main", "persist-credentials": false }, name);
    assert.match(script.uses, /^actions\/github-script@/);
    assert.equal(script.run, undefined);
    assert.doesNotMatch(script.with.script, /\$\{\{/, `${name}: no expressions in the script`);
    assert.match(script.with.script, /import\(`\$\{process\.env\.GITHUB_WORKSPACE\}\/scripts\/lib\/publish-article-github\.mjs`\)/);
  }
});

// ---------- The publish workflow's script against a fake GitHub ----------

const MAIN_SHA = "a".repeat(40);
const owner = "bisq-network";
const repo = "documentation";
const httpError = (status, message) => Object.assign(new Error(message), { status });

function fakeGitHub({ issue, branch, behindBy = 0, mergeError, openPulls = [], createError } = {}) {
  const log = [];
  const commits = new Map([[MAIN_SHA, new Map([[MANIFEST, main.manifestText]])]]);
  const branches = new Map();
  if (branch) {
    commits.set(branch.sha, branch.files);
    branches.set("publish-patch-issue-12", branch.sha);
  }
  let count = 0;
  const github = {
    paginate: async (method, params) => (await method(params)).data,
    graphql: async (_query, { input }) => {
      assert.equal(branches.get(input.branch.branchName), input.expectedHeadOid, "commits on the head it read");
      const files = new Map(commits.get(input.expectedHeadOid));
      for (const { path, contents } of input.fileChanges.additions) files.set(path, Buffer.from(contents, "base64").toString("utf8"));
      for (const { path } of input.fileChanges.deletions) files.delete(path);
      const oid = String(++count).padStart(40, "c");
      commits.set(oid, files);
      branches.set(input.branch.branchName, oid);
      log.push(["commit", { ...input.message, additions: input.fileChanges.additions.map(({ path }) => path), deletions: input.fileChanges.deletions.map(({ path }) => path) }]);
      return { createCommitOnBranch: { commit: { oid } } };
    },
    rest: {
      issues: {
        get: async ({ issue_number }) => { assert.equal(issue_number, 12); return { data: issue }; },
        createComment: async ({ issue_number, body }) => { log.push(["comment", issue_number, body]); },
        addLabels: async ({ issue_number, labels }) => { log.push(["label", issue_number, labels]); },
      },
      git: {
        getRef: async ({ ref }) => {
          const sha = branches.get(ref.replace(/^heads\//, ""));
          if (!sha) throw httpError(404, "Not Found");
          return { data: { object: { sha } } };
        },
        createRef: async ({ ref, sha }) => { log.push(["branch", ref, sha]); branches.set(ref.replace(/^refs\/heads\//, ""), sha); },
      },
      repos: {
        compareCommitsWithBasehead: async ({ basehead }) => { assert.equal(basehead, `${MAIN_SHA}...${branches.get("publish-patch-issue-12")}`); return { data: { behind_by: behindBy } }; },
        merge: async ({ base, head }) => {
          log.push(["merge", base, head]);
          if (mergeError) throw mergeError;
          const oid = "d".repeat(40);
          commits.set(oid, commits.get(branches.get(base)));
          branches.set(base, oid);
          return { status: 201, data: { sha: oid } };
        },
        getContent: async ({ path, ref }) => {
          const text = commits.get(ref)?.get(path);
          if (text === undefined) throw httpError(404, "Not Found");
          return { data: { content: Buffer.from(text).toString("base64") } };
        },
      },
      pulls: {
        list: async ({ head, state }) => { assert.equal(head, `${owner}:publish-patch-issue-12`); assert.equal(state, "open"); return { data: openPulls }; },
        create: async (params) => {
          if (createError) throw createError;
          log.push(["pull", params]);
          return { data: { number: 50 } };
        },
        update: async ({ pull_number, title }) => { log.push(["update", pull_number, title]); },
      },
    },
  };
  return { github, log, commits, branches };
}

const core = () => {
  const messages = [];
  return { messages, info: (text) => messages.push(text), notice: (text) => messages.push(text), warning: (text) => messages.push(`warning: ${text}`), setFailed: (text) => messages.push(`failed: ${text}`) };
};
const issue = (fields = {}, user = "reviewer-one") => ({ number: 12, state: "open", title: `${FORM_TITLE_PREFIX}Paying with gift cards`, user: { login: user }, body: formBody(fields) });
const issueContext = (action, sender = "reviewer-one") => ({ repo: { owner, repo }, payload: { action, issue: { number: 12 }, sender: { login: sender } }, serverUrl: "https://github.com", runId: 7 });
const publish = (fake, action = "opened", sender, onMain = main) => publishFromIssue({ github: fake.github, context: issueContext(action, sender), core: core(), main: onMain, mainSha: MAIN_SHA, today: TODAY });
const kinds = (log) => log.map(([kind]) => kind);

test("a reviewer's new issue becomes a branch, one commit, a labelled pull request and a comment", async () => {
  const fake = fakeGitHub({ issue: issue() });
  await publish(fake);
  assert.deepEqual(kinds(fake.log), ["branch", "commit", "pull", "label", "comment"]);
  assert.deepEqual(fake.log[0], ["branch", "refs/heads/publish-patch-issue-12", MAIN_SHA]);
  assert.deepEqual(fake.log[1][1], {
    headline: "Publish Paying with gift cards from issue #12",
    body: "Text copied unchanged from issue #12, opened by reviewer-one.",
    additions: ["src/content/docs/wiki/paying-with-gift-cards.md", MANIFEST],
    deletions: [],
  });
  const files = fake.commits.get(fake.branches.get("publish-patch-issue-12"));
  assert.equal(files.get("src/content/docs/wiki/paying-with-gift-cards.md"), plan().contents);
  assert.equal(files.get(MANIFEST), plan().manifest);
  const pull = fake.log[2][1];
  assert.equal(pull.title, "New article: Paying with gift cards");
  assert.deepEqual([pull.head, pull.base, pull.draft], ["publish-patch-issue-12", "main", false]);
  for (const words of ["_Automated pull request", "copied unchanged from #12 by @reviewer-one", "`how-it-works`, `sellers-checklist`, `how-it-works-2`", "Approve workflows to run", "in either order", "edit #12", "Closes #12"]) {
    assert.ok(pull.body.includes(words), words);
  }
  assert.deepEqual(fake.log[3], ["label", 50, ["new-article"]]);
  assert.match(fake.log[4][2], /^Opened #50 with this article\. On #50, in either order: click \*\*Approve workflows to run\*\*/);
});

test("readMain reads what the plan needs from the checkout", () => {
  const live = readMain(process.cwd());
  assert.deepEqual(Object.keys(live).sort(), ["codeowners", "files", "groups", "historical", "manifestText", "recovered"]);
  for (const { slug } of JSON.parse(live.manifestText).items) assert.ok(live.files.includes(`${slug}.md`), slug);
  assert.ok(live.codeowners.includes("/src/content/docs/wiki/"));
});

test("who may publish follows the CODEOWNERS that main has", async () => {
  const other = mainWith({ items: [MODEL_ENTRY, PUBLISHED_ENTRY], codeowners: CODEOWNERS.replace("@Reviewer-One @reviewer-two", "@new-reviewer") });
  const before = fakeGitHub({ issue: issue() });
  await publish(before, "opened", undefined, other);
  assert.deepEqual(kinds(before.log), ["comment"], "reviewer-one is no longer on the list");
  const after = fakeGitHub({ issue: issue({}, "new-reviewer") });
  await publish(after, "opened", "new-reviewer", other);
  assert.deepEqual(kinds(after.log), ["branch", "commit", "pull", "label", "comment"]);
});

test("someone else's issue gets one comment pointing to Propose a new article, and an edit by someone else does nothing", async () => {
  const fake = fakeGitHub({ issue: issue({}, "someone") });
  await publish(fake, "opened", "someone");
  assert.deepEqual(kinds(fake.log), ["comment"]);
  assert.match(fake.log[0][2], /for the documentation reviewers.*\(https:\/\/github\.com\/bisq-network\/documentation\/issues\/new\?template=new-article\.yml\)/);
  const edited = fakeGitHub({ issue: issue() });
  await publish(edited, "edited", "a-maintainer");
  assert.deepEqual(edited.log, []);
  const closed = fakeGitHub({ issue: { ...issue(), state: "closed" } });
  await publish(closed, "edited");
  assert.deepEqual(closed.log, []);
});

test("a refused issue gets the reason and no branch", async () => {
  const fake = fakeGitHub({ issue: issue({ text: "---\ntitle: X\n---\nText" }) });
  await publish(fake);
  assert.deepEqual(kinds(fake.log), ["comment"]);
  assert.match(fake.log[0][2], /^Not published: The article text starts with front matter.* Edit this issue to try again\.$/);
});

/** The branch as the first run left it. */
const published = () => {
  const first = plan();
  return { sha: "b".repeat(40), files: new Map([[MANIFEST, first.manifest], [first.path, first.contents]]) };
};
const openPull = () => ({ number: 50, title: "New article: Paying with gift cards", body: "" });

test("an edit with the same text commits nothing and says nothing", async () => {
  const fake = fakeGitHub({ issue: issue(), branch: published(), openPulls: [{ ...openPull(), body: undefined }] });
  await publish(fake, "edited");
  assert.deepEqual(kinds(fake.log), ["update"], "only the pull request's text is refreshed");
  const again = fakeGitHub({ issue: issue(), branch: published(), openPulls: [] });
  await publish(again, "edited");
  assert.deepEqual(kinds(again.log), ["pull", "label", "comment"], "a closed pull request is opened again");
});

test("an edit after main moved merges main in first, then commits the new text and asks for both steps again", async () => {
  const fake = fakeGitHub({ issue: issue({ text: `${SAMPLE}\n\nOne more line.` }), branch: published(), behindBy: 2, openPulls: [openPull()] });
  await publish(fake, "edited");
  assert.deepEqual(kinds(fake.log), ["merge", "commit", "update", "comment"]);
  assert.deepEqual(fake.log[0], ["merge", "publish-patch-issue-12", MAIN_SHA]);
  assert.equal(fake.log[1][1].headline, "Update Paying with gift cards from issue #12");
  assert.match(fake.log[3][2], /^Updated #50 with your edit \(`c{7}`\)\. Both steps are needed again/);
});

test("a new title moves the article to its new address and keeps the date it was added", async () => {
  const branch = published();
  branch.files.set(MANIFEST, branch.files.get(MANIFEST).replace(TODAY, "2026-11-30"));
  const fake = fakeGitHub({ issue: issue({ title: "Gift cards" }), branch, openPulls: [openPull()] });
  await publish(fake, "edited");
  assert.deepEqual(fake.log[0][1].deletions, ["src/content/docs/wiki/paying-with-gift-cards.md"]);
  assert.deepEqual(fake.log[0][1].additions, ["src/content/docs/wiki/gift-cards.md", MANIFEST]);
  const files = fake.commits.get(fake.branches.get("publish-patch-issue-12"));
  assert.deepEqual(JSON.parse(files.get(MANIFEST)).items.at(-1), { slug: "gift-cards", title: "Gift cards", directory: "trade", added: "2026-11-30" });
  assert.deepEqual(fake.log[1], ["update", 50, "New article: Gift cards"]);
});

test("a branch that cannot take main's changes, or a failing API call, is explained on the issue", async () => {
  const conflict = fakeGitHub({ issue: issue(), branch: published(), behindBy: 1, mergeError: httpError(409, "Merge conflict"), openPulls: [openPull()] });
  await publish(conflict, "edited");
  assert.deepEqual(kinds(conflict.log), ["merge", "comment"]);
  assert.match(conflict.log[1][2], /^Not published: The pull request's branch cannot be brought up to date with main.*Resolve conflicts/);
  const refused = fakeGitHub({ issue: issue(), branch: published(), behindBy: 1, mergeError: httpError(422, "Commits must have verified signatures."), openPulls: [openPull()] });
  await publish(refused, "edited");
  assert.match(refused.log[1][2], /GitHub refused to bring the pull request's branch up to date with main \(422: Commits must have verified signatures\.\)/);
  const failing = fakeGitHub({ issue: issue(), createError: httpError(403, "GitHub Actions is not permitted to create or approve pull requests.") });
  await assert.rejects(publish(failing), /not permitted/);
  assert.match(failing.log.at(-1)[2], /^Publishing failed: GitHub answered 403, GitHub Actions is not permitted.*actions\/runs\/7$/);
});

// ---------- The merge workflow's script against a fake GitHub ----------

const HEAD = "e".repeat(40);
const botPull = (changes = {}) => ({
  number: 50, state: "open", user: { login: BOT }, base: { ref: "main" },
  head: { sha: HEAD, ref: "publish-patch-issue-12", repo: { full_name: `${owner}/${repo}` } }, ...changes,
});
const articleFiles = [{ filename: "src/content/docs/wiki/paying-with-gift-cards.md", status: "added" }, { filename: MANIFEST, status: "modified" }];
const approval = (sha = HEAD, login = "reviewer-two", state = "APPROVED") => ({ user: { login }, state, commit_id: sha });
const run = (status, conclusion, event = "pull_request") => ({ id: 9, status, conclusion, event, head_sha: HEAD, head_branch: "publish-patch-issue-12", created_at: "2026-12-02T10:00:00Z", html_url: "https://github.com/bisq-network/documentation/actions/runs/9" });

function fakeMerge({ pull = botPull(), files = articleFiles, reviews = [approval()], runs = [[run("completed", "success")]], job = "success", mergeError, dispatchError, deleteError, closeError, comments = [] } = {}) {
  const log = [];
  let poll = 0;
  const github = {
    paginate: async (method, params) => (await method(params)).data,
    rest: {
      pulls: {
        get: async () => ({ data: pull }),
        listFiles: async () => ({ data: files }),
        listReviews: async () => ({ data: reviews }),
        merge: async (params) => {
          log.push(["merge", params]);
          if (mergeError) throw mergeError;
          return { data: { sha: "f".repeat(40), merged: true } };
        },
      },
      actions: {
        listWorkflowRuns: async (params) => {
          assert.deepEqual([params.workflow_id, params.head_sha, params.event], ["check.yml", HEAD, "pull_request"]);
          return { data: { workflow_runs: runs[Math.min(poll++, runs.length - 1)] } };
        },
        listJobsForWorkflowRun: async () => ({ data: [{ name: "check", conclusion: job }] }),
        createWorkflowDispatch: async (params) => {
          if (dispatchError) throw dispatchError;
          log.push(["dispatch", params.workflow_id, params.ref]);
        },
      },
      git: {
        deleteRef: async ({ ref }) => {
          if (deleteError) throw deleteError;
          log.push(["delete", ref]);
        },
      },
      issues: {
        listComments: async () => ({ data: comments }),
        createComment: async ({ issue_number, body }) => {
          log.push(["comment", issue_number, body]);
          if (issue_number === 50) comments.push({ user: { login: BOT }, body });
        },
        update: async ({ issue_number, state, state_reason }) => {
          if (closeError) throw closeError;
          log.push(["close", issue_number, state, state_reason]);
        },
      },
    },
  };
  return { github, log, comments };
}
const reviewContext = (state = "approved") => ({ repo: { owner, repo }, payload: { review: { state, commit_id: HEAD }, pull_request: { number: 50 } } });
const merge = async (fake, { state, minutes = 30 } = {}) => {
  let clock = 0;
  const sleeps = [];
  const log = core();
  await mergeApprovedArticle({
    github: fake.github, context: reviewContext(state), core: log, waitMinutes: minutes, pollSeconds: 60,
    now: () => clock, sleep: async (ms) => { sleeps.push(ms); clock += ms; },
  });
  return { sleeps, messages: log.messages };
};

test("an approval with a green check merges the approved commit and starts the deployment", async () => {
  const fake = fakeMerge();
  await merge(fake);
  assert.deepEqual(fake.log, [
    ["merge", { owner, repo, pull_number: 50, sha: HEAD, merge_method: "merge" }],
    ["dispatch", "pages.yml", "main"],
    ["comment", 50, "Merged as `fffffff` and publishing: the article is live on the site in a few minutes."],
    ["comment", 12, "Published in #50 (`fffffff`)."],
    ["close", 12, "closed", "completed"],
    ["delete", "heads/publish-patch-issue-12"],
  ]);
});

test("either order: the approval waits for check to be approved and to finish", async () => {
  const fake = fakeMerge({ runs: [[], [run("completed", "action_required")], [run("in_progress", null)], [run("completed", "success")]] });
  const { sleeps } = await merge(fake);
  assert.deepEqual(sleeps, [60000, 60000, 60000]);
  assert.deepEqual(fake.log.map(([kind]) => kind), ["merge", "dispatch", "comment", "comment", "close", "delete"]);
});

test("check that keeps waiting is reported once, with what to do", async () => {
  const fake = fakeMerge({ runs: [[run("completed", "action_required")]] });
  await merge(fake, { minutes: 3 });
  await merge(fake, { minutes: 3 });
  assert.deepEqual(fake.log.map(([kind]) => kind), ["comment"]);
  assert.match(fake.log[0][2], /^Not merged yet: `check` has not finished on `eeeeeee` within 3 minutes of the approval\. If \*\*Approve workflows to run\*\* is still shown.*approve again to merge\.$/);
});

test("a failed check is reported once and nothing merges", async () => {
  const fake = fakeMerge({ runs: [[run("completed", "failure")]] });
  await merge(fake);
  await merge(fake);
  assert.deepEqual(fake.log.map(([kind]) => kind), ["comment"]);
  assert.match(fake.log[0][2], /^Not merged: `check` did not pass on `eeeeeee` \(failure\)\. Its log names the problem: https:\/\/github\.com\/.*\/runs\/9\./);
  const failedJob = fakeMerge({ job: "failure" });
  await merge(failedJob);
  assert.deepEqual(failedJob.log.map(([kind]) => kind), ["comment"]);
  assert.match(failedJob.log[0][2], /did not pass on `eeeeeee` \(failure\)/, "the job's result when the run's differs");
});

test("only the bot's article pull requests with an approval on their head merge", async () => {
  const cases = [
    fakeMerge({ pull: botPull({ user: { login: "someone" } }) }),
    fakeMerge({ pull: botPull({ head: { sha: HEAD, ref: "publish-patch-issue-12", repo: { full_name: "someone/documentation" } } }) }),
    fakeMerge({ pull: botPull({ head: { sha: HEAD, ref: "docs/other", repo: { full_name: `${owner}/${repo}` } } }) }),
    fakeMerge({ pull: botPull({ base: { ref: "other" } }) }),
    fakeMerge({ pull: botPull({ state: "closed" }) }),
    fakeMerge({ files: [...articleFiles, { filename: ".github/workflows/pages.yml", status: "modified" }] }),
    fakeMerge({ files: [{ filename: "src/content/docs/wiki/zelle.md", status: "modified" }, articleFiles[1]] }),
    fakeMerge({ files: [articleFiles[0]] }),
    fakeMerge({ reviews: [approval("1".repeat(40))] }),
    fakeMerge({ reviews: [approval(), approval(HEAD, "reviewer-two", "CHANGES_REQUESTED")] }),
    fakeMerge({ reviews: [approval(HEAD, "reviewer-two", "DISMISSED")] }),
  ];
  for (const [index, fake] of cases.entries()) {
    await merge(fake);
    assert.deepEqual(fake.log, [], `case ${index}`);
  }
  const commented = fakeMerge();
  await merge(commented, { state: "commented" });
  assert.deepEqual(commented.log, []);
  assert.equal(notArticleFiles(articleFiles), undefined);
  assert.ok(approvedAt([approval(HEAD, "reviewer-two", "CHANGES_REQUESTED"), approval()], HEAD), "a later approval counts");
});

test("the branch is deleted only after the merge and the deployment's start, and a failed delete only warns", async () => {
  const kept = fakeMerge({ deleteError: httpError(422, "Reference does not exist") });
  const { messages } = await merge(kept);
  assert.deepEqual(kept.log.map(([kind]) => kind), ["merge", "dispatch", "comment", "comment", "close"]);
  assert.match(messages.at(-1), /^warning: Could not delete publish-patch-issue-12: 422 Reference does not exist$/);
  const undeployed = fakeMerge({ dispatchError: httpError(500, "Server Error") });
  const result = await merge(undeployed);
  assert.deepEqual(undeployed.log.map(([kind]) => kind), ["merge", "comment"]);
  assert.match(undeployed.log[1][2], /^Merged as `fffffff`, but the deployment did not start\. A maintainer runs \*\*Actions → Build and deploy documentation → Run workflow\*\* on main\.$/);
  assert.match(result.messages.at(-1), /^warning: Merged #50 as fffffff, but pages\.yml did not start: 500 Server Error$/);
});

test("the issue is closed after the merge, and a failure to close it only warns", async () => {
  const open = fakeMerge({ closeError: httpError(403, "Resource not accessible by integration") });
  const { messages } = await merge(open);
  assert.deepEqual(open.log.map(([kind]) => kind), ["merge", "dispatch", "comment", "comment", "delete"], "the deployment and the branch go ahead");
  assert.deepEqual(open.log[3], ["comment", 12, "Published in #50 (`fffffff`)."]);
  assert.ok(messages.includes("warning: Could not comment on or close #12: 403 Resource not accessible by integration"));
  const issueNumber = fakeMerge({
    pull: botPull({ head: { sha: HEAD, ref: "publish-patch-issue-345", repo: { full_name: `${owner}/${repo}` } } }),
    runs: [[{ ...run("completed", "success"), head_branch: "publish-patch-issue-345" }]],
  });
  await merge(issueNumber);
  assert.deepEqual(issueNumber.log.filter(([kind]) => kind === "close"), [["close", 345, "closed", "completed"]], "the number comes from the branch name");
});

test("the bot's branch name falls under the All branches ruleset's *-patch-* exclusion", () => {
  // A ruleset's * does not match "/", so the name has none.
  assert.match(`${BRANCH_PREFIX}12`, /^[^/]*-patch-[^/]*$/);
  assert.equal(BRANCH_PREFIX, "publish-patch-issue-");
});

test("a merge GitHub refuses is reported once on the pull request, fails the run, and nothing is deployed", async () => {
  const fake = fakeMerge({ mergeError: httpError(405, "At least 1 approving review is required by reviewers with write access.") });
  const { messages } = await merge(fake);
  assert.deepEqual(fake.log.map(([kind]) => kind), ["merge", "comment"], "the issue is left as it is");
  assert.equal(fake.log[1][1], 50, "the comment goes on the pull request");
  assert.match(fake.log[1][2], /^Not merged: GitHub refused to merge `eeeeeee` \(405: At least 1 approving review is required by reviewers with write access\.\)\. A maintainer needs to look at this pull request and, if it is correct, merge it by hand\.$/);
  assert.match(messages.at(-1), /^failed: GitHub did not merge #50 at eeeeeee: 405 At least 1 approving review/);
  await merge(fake);
  assert.deepEqual(fake.log.map(([kind]) => kind), ["merge", "comment", "merge"], "a second refusal of the same commit adds no second comment");
});
