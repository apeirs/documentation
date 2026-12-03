import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
// yaml comes with Astro and Starlight.
import { parse } from "yaml";

const workflow = (name) => parse(readFileSync(`.github/workflows/${name}`, "utf8"));
const steps = (file) => Object.values(file.jobs).flatMap((job) => job.steps ?? []);

test("actions are GitHub's own, pinned to a full commit with the version alongside", () => {
  for (const name of ["label-pr.yml", "pages.yml", "check.yml", "publish-article.yml", "publish-article-merge.yml", "publish-edit.yml"]) {
    const text = readFileSync(`.github/workflows/${name}`, "utf8");
    const uses = [...text.matchAll(/^\s*(?:-\s+)?uses:\s*(\S+)(.*)$/gm)];
    assert.ok(uses.length, name);
    for (const [, action, rest] of uses) {
      assert.match(action, /^actions\/[\w-]+@[0-9a-f]{40}$/, `${name}: ${action}`);
      assert.match(rest, /^ # v\d+\.\d+\.\d+$/, `${name}: ${action} names its version`);
    }
  }
});

test("the label workflow runs after check, as it is on main, and runs no code from the pull request", () => {
  const file = workflow("label-pr.yml");
  // pull_request_target is blocked in public repositories by default since 2 Dec 2026.
  assert.deepEqual(file.on, { workflow_run: { workflows: [workflow("check.yml").name], types: ["completed"] } });
  assert.equal(workflow("check.yml").name, "Check documentation");
  assert.deepEqual(file.permissions, { contents: "read" }, "read-only by default");
  assert.deepEqual(Object.keys(file.jobs), ["label"]);
  assert.equal(file.jobs.label.if, "github.event.workflow_run.event == 'pull_request'");
  assert.deepEqual(file.jobs.label.permissions, { contents: "read", "pull-requests": "write" }, "only the label job writes, and only to pull requests");
  for (const step of steps(file)) {
    assert.equal(step.run, undefined, "no shell step");
    assert.doesNotMatch(step.uses ?? "", /checkout/, "no checkout");
    assert.match(step.uses, /^actions\/github-script@/);
    assert.doesNotMatch(step.with.script, /\$\{\{/, "no expressions in the script");
  }
});

const SHA = "a".repeat(40);
/**
 * Run the label workflow's script after `check` finished on pull request #7 with these files. For a
 * fork's pull request, GitHub's workflow_run payload names no pull request; the script finds it.
 */
async function labelsFor(files, present = [], { fork = false, openPulls } = {}) {
  const script = steps(workflow("label-pr.yml"))[0].with.script;
  const added = [];
  const listed = [];
  const github = {
    paginate: async (endpoint, options) => endpoint(options),
    rest: {
      pulls: {
        list: (options) => { listed.push(options.head); return openPulls ?? [{ number: 7, head: { sha: SHA } }]; },
        get: async ({ pull_number }) => { assert.equal(pull_number, 7); return { data: { number: 7, state: "open", labels: present.map((name) => ({ name })) } }; },
        listFiles: (options) => { assert.equal(options.pull_number, 7); return files; },
      },
      issues: { addLabels: async ({ issue_number, labels }) => { assert.equal(issue_number, 7); added.push(...labels); } },
    },
  };
  const run = {
    event: "pull_request", head_sha: SHA, head_branch: "someone-patch-1",
    head_repository: { owner: { login: fork ? "someone" : "bisq-network" } },
    pull_requests: fork ? [] : [{ number: 7 }],
  };
  const context = { repo: { owner: "bisq-network", repo: "documentation" }, payload: { workflow_run: run } };
  const core = { info() {} };
  await new (Object.getPrototypeOf(async () => {}).constructor)("github", "context", "core", script)(github, context, core);
  return { added, listed };
}

test("a fork's pull request is found by its branch and the commit check ran on", async () => {
  const wiki = [{ filename: "src/content/docs/wiki/wallet.md", status: "modified" }];
  const fork = await labelsFor(wiki, [], { fork: true, openPulls: [{ number: 9, head: { sha: "b".repeat(40) } }, { number: 7, head: { sha: SHA } }] });
  assert.deepEqual(fork, { added: ["wording-proposal"], listed: ["someone:someone-patch-1"] });
  const own = await labelsFor(wiki);
  assert.deepEqual(own, { added: ["wording-proposal"], listed: [] }, "a branch in this repository needs no search");
  const gone = await labelsFor(wiki, [], { fork: true, openPulls: [] });
  assert.deepEqual(gone.added, [], "no open pull request, no label");
});

test("a changed article is a wording proposal, an added one a new article", async () => {
  const wiki = (name) => `src/content/docs/wiki/${name}.md`;
  assert.deepEqual((await labelsFor([{ filename: wiki("wallet"), status: "modified" }])).added, ["wording-proposal"]);
  assert.deepEqual((await labelsFor([{ filename: wiki("stablecoins"), status: "added" }])).added, ["new-article"]);
  assert.deepEqual((await labelsFor([{ filename: wiki("wallet"), status: "modified" }, { filename: wiki("stablecoins"), status: "added" }])).added, ["wording-proposal", "new-article"]);
  assert.deepEqual((await labelsFor([{ filename: wiki("wallet-2"), previous_filename: wiki("wallet"), status: "renamed" }])).added, ["wording-proposal"]);
  assert.deepEqual((await labelsFor([{ filename: wiki("new"), previous_filename: "drafts/new.md", status: "renamed" }])).added, ["new-article"]);
  assert.deepEqual((await labelsFor([{ filename: wiki("wallet"), status: "removed" }])).added, []);
  assert.deepEqual((await labelsFor([{ filename: "src/data/wiki-articles.json", status: "added" }, { filename: "src/content/docs/review.md", status: "modified" }, { filename: "src/content/docs/wiki/sub/page.md", status: "added" }])).added, []);
  assert.deepEqual((await labelsFor([{ filename: wiki("wallet"), status: "modified" }], ["wording-proposal"])).added, [], "a label already there is not added again");
});

test("merging to main publishes the site; a manual run still does", () => {
  const file = workflow("pages.yml");
  assert.deepEqual(file.on.push, { branches: ["main"] });
  assert.ok("workflow_dispatch" in file.on);
  assert.deepEqual(file.permissions, { contents: "read" });
  assert.deepEqual(file.jobs.deploy.permissions, { pages: "write", "id-token": "write" }, "only the deploy job can publish");
  assert.equal(file.jobs.deploy.environment.name, "github-pages");
  const checkout = file.jobs.build.steps.find((step) => /actions\/checkout@/.test(step.uses ?? ""));
  assert.equal(checkout.with.ref, "main", "every run builds the newest main, whatever order runs start in");
  assert.equal(file.concurrency["cancel-in-progress"], false, "a running deployment finishes");
  assert.match(file.jobs.build.if, /github\.repository == 'bisq-network\/documentation'/);
  const run = steps(file).map((step) => step.run).filter(Boolean);
  assert.ok(run.includes("npm test") && run.includes("npm run build"), "the deployment tests and builds again");
});
