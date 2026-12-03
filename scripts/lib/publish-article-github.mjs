// The GitHub side of publishing an article from an issue, run by actions/github-script:
// - publishFromIssue (.github/workflows/publish-article.yml): issue opened or edited → branch
//   publish-patch-issue-<n>, one commit with the article and the list, a pull request.
// - mergeApprovedArticle (.github/workflows/publish-article-merge.yml): an approval on that pull
//   request → wait for `check`, merge, start the deployment, close the issue, delete the branch.
//   It merges the bot's pull requests for a reviewer's own edit too (publish-patch-pr-<n>, opened by
//   `/publish`: publish-edit-github.mjs); then it closes the reviewer's pull request instead.
//
// Both workflows check out main and run this file from there; nothing from a pull request or an
// issue runs. Issue text is only read through the API and written into files through the API.
//
// Who may publish: the users on the /src/content/docs/wiki/ line of .github/CODEOWNERS. That only
// keeps other people's issues from opening pull requests. What protects the site is GitHub's rule
// on main: an article reaches main only with a documentation reviewer's approval and a green `check`.
// Neither workflow can approve, and neither has or adds a bypass.
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  ARTICLE_DIRECTORY, BRANCH_PREFIX, FORM_TITLE_PREFIX, MANIFEST, PublishRefusal,
  parseIssueForm, planArticle, publishers,
} from "./publish-article.mjs";
import { COMMAND, EDIT_BRANCH_PREFIX, copiedFrom, notEditFiles } from "./publish-edit.mjs";

export const BOT = "github-actions[bot]";
export const CHECK_WORKFLOW = "check.yml";
export const CHECK_JOB = "check";
export const PAGES_WORKFLOW = "pages.yml";
export const LABEL = "new-article";
export const WAIT_MINUTES = 30;
const BRANCH = new RegExp(`^(?:${BRANCH_PREFIX}|${EDIT_BRANCH_PREFIX})\\d+$`);
const ARTICLE = new RegExp(`^${ARTICLE_DIRECTORY.replaceAll("/", "\\/")}[a-z0-9]+(?:-[a-z0-9]+)*\\.md$`);

/** Main's files the plan needs, read from the checkout. */
export function readMain(root) {
  const read = (path) => readFileSync(join(root, path), "utf8");
  return {
    groups: JSON.parse(read("src/data/article-groups.json")).groups,
    recovered: JSON.parse(read("src/data/wiki-articles.json")).items,
    historical: JSON.parse(read("src/data/wiki-articles-historical.json")).items,
    manifestText: read(MANIFEST),
    files: readdirSync(join(root, ARTICLE_DIRECTORY)),
    codeowners: read(".github/CODEOWNERS"),
  };
}

export const short = (sha) => sha.slice(0, 7);
const decode = (content) => Buffer.from(content, "base64").toString("utf8");
export const runUrl = (context) => `${context.serverUrl}/${context.repo.owner}/${context.repo.repo}/actions/runs/${context.runId}`;
export const notFound = (error) => error?.status === 404;

/** What the reviewer does on the pull request, in either order. */
export const twoSteps = (where) => `${where}, in either order: click **Approve workflows to run** in the box at the bottom, so \`check\` runs, and approve the pull request (**Review changes → Approve**).`;

export function pullRequestBody(plan, { issue, author }) {
  const ids = plan.ids.length
    ? `\`{#id}\` on ${plan.ids.length === 1 ? "this heading, which had none" : `these ${plan.ids.length} headings, which had none`}: ${plan.ids.map(({ id }) => `\`${id}\``).join(", ")};`
    : "no heading ids (every heading had one);";
  return [
    `_Automated pull request, opened from #${issue} by the publish workflow._`,
    "",
    `Adds **${plan.title}** to ${plan.section}, at \`/wiki/${plan.slug}/\`. The article text is copied unchanged from #${issue} by @${author}. The bot added only:`,
    "",
    "- the front matter (title, address, description) and the article container;",
    `- ${ids}`,
    `- the entry in \`${MANIFEST}\`.`,
    "",
    `**To publish:** ${twoSteps("on this page")} It then merges itself once \`check\` is green, and the article is live on the site a few minutes later. If it has not merged within half an hour of your approval, approve again.`,
    "",
    `To change the text, edit #${issue}. The bot updates this pull request, and both steps are needed again.`,
    "",
    `Closes #${issue}`,
  ].join("\n");
}

/**
 * Turn an issue made with the "Publish an article" form into a pull request, or update that pull
 * request after the issue was edited. Comments on the issue with the outcome or the reason it did not.
 */
export async function publishFromIssue({ github, context, core, root = process.cwd(), main = readMain(root), mainSha, today = new Date().toISOString().slice(0, 10) }) {
  const { owner, repo } = context.repo;
  const number = context.payload.issue.number;
  const comment = (body) => github.rest.issues.createComment({ owner, repo, issue_number: number, body });
  const { data: issue } = await github.rest.issues.get({ owner, repo, issue_number: number });
  if (issue.state !== "open" || issue.pull_request || !issue.title.startsWith(FORM_TITLE_PREFIX)) {
    core.info("Not an open issue from the Publish an article form; nothing to do.");
    return;
  }
  const allowed = publishers(main.codeowners);
  const author = issue.user.login;
  const sender = context.payload.sender?.login ?? author;
  if (!allowed.has(author.toLowerCase()) || !allowed.has(sender.toLowerCase())) {
    core.info(`${author} (issue) or ${sender} (this ${context.payload.action}) is not on the ${ARTICLE_DIRECTORY} line of CODEOWNERS; nothing published.`);
    if (context.payload.action === "opened") {
      await comment(`This form is for the documentation reviewers, so nothing was published. To suggest an article, please use [Propose a new article](${context.serverUrl}/${owner}/${repo}/issues/new?template=new-article.yml).`);
    }
    return;
  }
  mainSha ??= execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim();
  const branch = `${BRANCH_PREFIX}${number}`;
  try {
    const fields = parseIssueForm(issue.body);
    let head = await github.rest.git.getRef({ owner, repo, ref: `heads/${branch}` }).then(({ data }) => data.object.sha, (error) => {
      if (notFound(error)) return undefined;
      throw error;
    });
    let previous;
    let plan;
    if (!head) {
      // Plan first, so a refused issue leaves no branch behind.
      plan = planArticle(fields, { main, today });
      await github.rest.git.createRef({ owner, repo, ref: `refs/heads/${branch}`, sha: mainSha });
      head = mainSha;
    } else {
      head = await upToDate({ github, owner, repo, branch, head, mainSha });
      previous = await ownArticle({ github, owner, repo, head, mainManifest: JSON.parse(main.manifestText) });
      plan = planArticle(fields, { main, today, previous });
    }
    const current = async (path) => github.rest.repos.getContent({ owner, repo, path, ref: head }).then(({ data }) => decode(data.content), (error) => {
      if (notFound(error)) return undefined;
      throw error;
    });
    const changed = Boolean(plan.removed) || (await current(plan.path)) !== plan.contents || (await current(MANIFEST)) !== plan.manifest;
    if (changed) {
      const { createCommitOnBranch } = await github.graphql(
        "mutation($input: CreateCommitOnBranchInput!) { createCommitOnBranch(input: $input) { commit { oid } } }",
        {
          input: {
            branch: { repositoryNameWithOwner: `${owner}/${repo}`, branchName: branch },
            expectedHeadOid: head,
            message: {
              headline: `${previous ? "Update" : "Publish"} ${plan.title} from issue #${number}`,
              body: `Text copied unchanged from issue #${number}, opened by ${author}.`,
            },
            fileChanges: {
              additions: [plan.path, MANIFEST].map((path) => ({ path, contents: Buffer.from(path === MANIFEST ? plan.manifest : plan.contents).toString("base64") })),
              deletions: plan.removed ? [{ path: plan.removed }] : [],
            },
          },
        },
      );
      head = createCommitOnBranch.commit.oid;
    }
    const title = `New article: ${plan.title}`;
    const body = pullRequestBody(plan, { issue: number, author });
    const [open] = await github.paginate(github.rest.pulls.list, { owner, repo, state: "open", head: `${owner}:${branch}`, base: "main", per_page: 100 });
    if (!open) {
      const { data: pull } = await github.rest.pulls.create({ owner, repo, title, body, head: branch, base: "main", draft: false });
      await github.rest.issues.addLabels({ owner, repo, issue_number: pull.number, labels: [LABEL] });
      await comment(`Opened #${pull.number} with this article. ${twoSteps(`On #${pull.number}`)} It then merges itself once \`check\` is green, and the article is live a few minutes later. To change the text, edit this issue.`);
      core.info(`Opened #${pull.number} at ${short(head)}.`);
      return;
    }
    if (open.title !== title || open.body !== body) await github.rest.pulls.update({ owner, repo, pull_number: open.number, title, body });
    if (changed) {
      await comment(`Updated #${open.number} with your edit (\`${short(head)}\`). Both steps are needed again on #${open.number}: **Approve workflows to run**, and approve the pull request.`);
      core.info(`Updated #${open.number} at ${short(head)}.`);
    } else {
      core.info(`#${open.number} already has this text; nothing committed.`);
    }
  } catch (error) {
    if (error instanceof PublishRefusal) {
      await comment(`Not published: ${error.message} Edit this issue to try again.`);
      core.notice(error.message);
      return;
    }
    await comment(`Publishing failed: ${error.status ? `GitHub answered ${error.status}, ` : ""}${error.message}. A maintainer can look at the run: ${runUrl(context)}`);
    throw error;
  }
}

/** Bring the branch up to date with main's checked-out commit, with a merge commit GitHub makes. Returns the new head. */
async function upToDate({ github, owner, repo, branch, head, mainSha }) {
  const { data: comparison } = await github.rest.repos.compareCommitsWithBasehead({ owner, repo, basehead: `${mainSha}...${head}` });
  if (comparison.behind_by === 0) return head;
  try {
    const { data } = await github.rest.repos.merge({ owner, repo, base: branch, head: mainSha, commit_message: `Merge main into ${branch}` });
    return data?.sha ?? head;
  } catch (error) {
    if (error.status === 409) {
      throw new PublishRefusal(`The pull request's branch cannot be brought up to date with main: another change on main, most likely another new article, changed the same lines of ${MANIFEST}. A maintainer resolves the conflict on the pull request page (Resolve conflicts), or closes the pull request and this issue so you can open a new one.`);
    }
    throw new PublishRefusal(`GitHub refused to bring the pull request's branch up to date with main (${error.status ?? "error"}: ${error.message}). A maintainer needs to look at it.`);
  }
}

/** This issue's article on its branch: the entry the branch's list has and main's has not. */
async function ownArticle({ github, owner, repo, head, mainManifest }) {
  const onMain = new Set(mainManifest.items.map((item) => item.slug));
  const { data } = await github.rest.repos.getContent({ owner, repo, path: MANIFEST, ref: head });
  const own = JSON.parse(decode(data.content)).items.filter((item) => !onMain.has(item.slug));
  if (own.length > 1) throw new Error(`the branch lists ${own.length} new articles; expected one`);
  return own[0] && { slug: own[0].slug, added: own[0].added };
}

/** Why this pull request is not one the publish workflow opened, or undefined. */
export function notPublishPull(pull, { owner, repo }) {
  if (pull.state !== "open") return `it is ${pull.state}`;
  if (pull.user?.login !== BOT) return `it was opened by ${pull.user?.login}, not ${BOT}`;
  if (pull.base?.ref !== "main") return `it targets ${pull.base?.ref}, not main`;
  if (pull.head?.repo?.full_name !== `${owner}/${repo}`) return "its branch is in another repository";
  if (!BRANCH.test(pull.head?.ref ?? "")) return `its branch ${pull.head?.ref} is not ${BRANCH_PREFIX}<number> or ${EDIT_BRANCH_PREFIX}<number>`;
  return undefined;
}

/** Whether the bot's branch publishes an issue's new article or a reviewer's edit, and that issue's or pull request's number. */
export function publishSource(ref) {
  const edit = ref.startsWith(EDIT_BRANCH_PREFIX);
  return { edit, number: Number(ref.slice((edit ? EDIT_BRANCH_PREFIX : BRANCH_PREFIX).length)) };
}

/** A branch GitHub's web editor made in this repository (<login>-patch-<n>), which the merge may delete. */
const EDITOR_BRANCH = /^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?-patch-\d+$/;

/** Why these changed files are not exactly one new article and the list, or undefined. */
export function notArticleFiles(files) {
  const names = files.map((file) => `${file.filename} (${file.status})`).sort();
  const article = files.filter((file) => ARTICLE.test(file.filename) && file.status === "added");
  const list = files.filter((file) => file.filename === MANIFEST && file.status === "modified");
  return files.length === 2 && article.length === 1 && list.length === 1 ? undefined : `it changes ${names.join(", ") || "nothing"}`;
}

/** True when the latest approve-or-reject review of some reviewer approves this commit. */
export function approvedAt(reviews, sha) {
  const latest = new Map();
  for (const review of reviews) {
    if (["APPROVED", "CHANGES_REQUESTED", "DISMISSED"].includes(review.state?.toUpperCase())) latest.set(review.user?.login, review);
  }
  return [...latest.values()].some((review) => review.state.toUpperCase() === "APPROVED" && review.commit_id === sha);
}

/**
 * `check` for this commit, as the required check sees it: the latest run of check.yml from a
 * `pull_request` event (only such runs count for the pull request; dispatched runs don't).
 * "waiting" while it waits for "Approve workflows to run", is queued or runs; then "success" or "failure".
 */
export async function checkState({ github, owner, repo, sha, branch }) {
  const { data } = await github.rest.actions.listWorkflowRuns({ owner, repo, workflow_id: CHECK_WORKFLOW, head_sha: sha, event: "pull_request", per_page: 20 });
  const run = data.workflow_runs.filter((candidate) => candidate.head_sha === sha && candidate.head_branch === branch)
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))[0];
  if (!run || run.status !== "completed" || run.conclusion === "action_required") return { state: "waiting", run };
  if (run.conclusion !== "success") return { state: "failure", run, conclusion: run.conclusion };
  const jobs = await github.paginate(github.rest.actions.listJobsForWorkflowRun, { owner, repo, run_id: run.id, per_page: 100 });
  const conclusion = jobs.find((candidate) => candidate.name === CHECK_JOB)?.conclusion ?? "missing";
  return { state: conclusion === "success" ? "success" : "failure", run, conclusion };
}

/**
 * After an approval on a pull request the publish workflow (or `/publish`) opened: wait for `check` (up to
 * WAIT_MINUTES), re-check everything, merge pinned to the approved commit and start the deployment.
 * GitHub still decides whether the merge is allowed (a documentation reviewer's approval, `check`).
 */
export async function mergeApprovedArticle({ github, context, core, sleep = (ms) => new Promise((done) => setTimeout(done, ms)), now = Date.now, waitMinutes = WAIT_MINUTES, pollSeconds = 30 }) {
  const { owner, repo } = context.repo;
  const number = context.payload.pull_request.number;
  if (context.payload.review?.state?.toUpperCase() !== "APPROVED") {
    core.info("Not an approval; nothing to do.");
    return;
  }
  const comments = async () => github.paginate(github.rest.issues.listComments, { owner, repo, issue_number: number, per_page: 100 });
  const commentOnce = async (marker, body) => {
    if ((await comments()).some((entry) => entry.user?.login === BOT && entry.body?.includes(marker))) return;
    await github.rest.issues.createComment({ owner, repo, issue_number: number, body });
  };
  const deadline = now() + waitMinutes * 60_000;
  let checkedFilesAt;
  for (;;) {
    const { data: pull } = await github.rest.pulls.get({ owner, repo, pull_number: number });
    const sha = pull.head.sha;
    const reason = notPublishPull(pull, { owner, repo });
    if (reason) {
      core.info(`#${number} is not a publish pull request to merge: ${reason}.`);
      return;
    }
    const source = publishSource(pull.head.ref);
    if (checkedFilesAt !== sha) {
      const files = await github.paginate(github.rest.pulls.listFiles, { owner, repo, pull_number: number, per_page: 100 });
      const wrongFiles = source.edit ? notEditFiles(files) : notArticleFiles(files);
      if (wrongFiles) {
        core.info(`#${number} is not only ${source.edit ? "an edit of existing articles" : "a new article"}: ${wrongFiles}.`);
        return;
      }
      checkedFilesAt = sha;
    }
    const reviews = await github.paginate(github.rest.pulls.listReviews, { owner, repo, pull_number: number, per_page: 100 });
    if (!approvedAt(reviews, sha)) {
      core.info(`#${number} has no approval on its head ${short(sha)}; nothing to do.`);
      return;
    }
    const { state, run, conclusion } = await checkState({ github, owner, repo, sha, branch: pull.head.ref });
    if (state === "failure") {
      const fix = source.edit
        ? `To fix it, push the fix to #${source.number} and comment \`${COMMAND}\` there again`
        : "To fix the text, edit the issue";
      await commentOnce(`did not pass on \`${short(sha)}\``, `Not merged: \`check\` did not pass on \`${short(sha)}\` (${conclusion}). Its log names the problem: ${run.html_url}. ${fix}; the pull request is updated, and both steps are needed again.`);
      core.info(`check ${conclusion} on ${short(sha)}; not merged.`);
      return;
    }
    if (state === "success") {
      let merged;
      try {
        ({ data: merged } = await github.rest.pulls.merge({ owner, repo, pull_number: number, sha, merge_method: "merge" }));
      } catch (error) {
        // For example an approval from someone outside the documentation reviewers, or a conflict with main.
        // The pull request and the issue stay open, so say so on the pull request and fail the run.
        await commentOnce(`refused to merge \`${short(sha)}\``, `Not merged: GitHub refused to merge \`${short(sha)}\` (${error.status ?? "error"}: ${error.message}). A maintainer needs to look at this pull request and, if it is correct, merge it by hand.`);
        core.setFailed(`GitHub did not merge #${number} at ${short(sha)}: ${error.status ? `${error.status} ` : ""}${error.message}`);
        return;
      }
      try {
        await github.rest.actions.createWorkflowDispatch({ owner, repo, workflow_id: PAGES_WORKFLOW, ref: "main" });
      } catch (error) {
        core.warning(`Merged #${number} as ${short(merged.sha)}, but ${PAGES_WORKFLOW} did not start: ${error.status ?? ""} ${error.message}`.trim());
        await github.rest.issues.createComment({ owner, repo, issue_number: number, body: `Merged as \`${short(merged.sha)}\`, but the deployment did not start. A maintainer runs **Actions → Build and deploy documentation → Run workflow** on main.` });
        return;
      }
      await github.rest.issues.createComment({ owner, repo, issue_number: number, body: `Merged as \`${short(merged.sha)}\` and publishing: the ${source.edit ? "change" : "article"} is live on the site in a few minutes.` });
      core.info(`Merged #${number} at ${short(sha)} as ${short(merged.sha)}; started ${PAGES_WORKFLOW} on main.`);
      // GitHub does not close the issue for "Closes #n" in a pull request the bot opened, so the bot
      // does; for an edit it closes the reviewer's pull request. The number is in the branch name.
      // Best effort only.
      const { number: origin } = source;
      const published = `Published in #${number} (\`${short(merged.sha)}\`).`;
      let reviewerBranch;
      try {
        if (source.edit) {
          // Close the reviewer's pull request only if its head is still the commit the bot copied: a
          // push after /publish holds changes this merge did not publish, so they stay open.
          const { data: original } = await github.rest.pulls.get({ owner, repo, pull_number: origin });
          const commits = await github.paginate(github.rest.pulls.listCommits, { owner, repo, pull_number: number, per_page: 100 });
          const copied = commits.map((entry) => copiedFrom(entry.commit?.message)).filter(Boolean).at(-1);
          if (copied && original.head?.sha === copied) {
            await github.rest.issues.createComment({ owner, repo, issue_number: origin, body: published });
            if (original.state === "open") await github.rest.pulls.update({ owner, repo, pull_number: origin, state: "closed" });
            if (original.head?.repo?.full_name === `${owner}/${repo}` && EDITOR_BRANCH.test(original.head.ref ?? "")) reviewerBranch = original.head.ref;
            core.info(`Closed #${origin}.`);
          } else {
            await github.rest.issues.createComment({ owner, repo, issue_number: origin, body: `${published} It holds this pull request as of \`${copied ? short(copied) : "an earlier commit"}\`; the commits after that, up to \`${short(original.head?.sha ?? "unknown")}\`, are not published. Comment \`${COMMAND}\` again to publish them, or close this pull request.` });
            core.info(`Kept #${origin} open: its head ${short(original.head?.sha ?? "unknown")} is not the copied ${copied ? short(copied) : "commit"}.`);
          }
        } else {
          await github.rest.issues.createComment({ owner, repo, issue_number: origin, body: published });
          await github.rest.issues.update({ owner, repo, issue_number: origin, state: "closed", state_reason: "completed" });
          core.info(`Closed #${origin}.`);
        }
      } catch (error) {
        core.warning(`Could not comment on or close #${origin}: ${error.status ?? ""} ${error.message}`.trim());
      }
      // The branch is outside the "All branches" ruleset, so it can go. Best effort only.
      try {
        await github.rest.git.deleteRef({ owner, repo, ref: `heads/${pull.head.ref}` });
        core.info(`Deleted ${pull.head.ref}.`);
      } catch (error) {
        core.warning(`Could not delete ${pull.head.ref}: ${error.status ?? ""} ${error.message}`.trim());
      }
      // The reviewer's own <login>-patch-<n> branch goes too, if it is in this repository (a fork's
      // branch is the fork owner's) and no other open pull request comes from it. Best effort only.
      if (reviewerBranch) {
        try {
          const others = await github.paginate(github.rest.pulls.list, { owner, repo, state: "open", head: `${owner}:${reviewerBranch}`, per_page: 100 });
          if (others.some((other) => other.number !== origin)) {
            core.info(`Kept ${reviewerBranch}: another open pull request comes from it.`);
          } else {
            await github.rest.git.deleteRef({ owner, repo, ref: `heads/${reviewerBranch}` });
            core.info(`Deleted ${reviewerBranch}.`);
          }
        } catch (error) {
          core.warning(`Could not delete ${reviewerBranch}: ${error.status ?? ""} ${error.message}`.trim());
        }
      }
      return;
    }
    if (now() >= deadline) {
      await commentOnce(`not finished on \`${short(sha)}\``, `Not merged yet: \`check\` has not finished on \`${short(sha)}\` within ${waitMinutes} minutes of the approval. If **Approve workflows to run** is still shown at the bottom of this page, click it. Once \`check\` is green, approve again to merge.`);
      core.info(`check still ${run ? `${run.status}/${run.conclusion ?? "-"}` : "not started"} on ${short(sha)} after ${waitMinutes} minutes.`);
      return;
    }
    await sleep(pollSeconds * 1000);
  }
}
