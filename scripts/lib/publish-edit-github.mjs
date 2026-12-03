// `/publish` on a documentation reviewer's own pull request, run by actions/github-script from
// .github/workflows/publish-edit.yml (issue_comment). An edit then takes the route a reviewer's new
// article takes (publish-article-github.mjs): the bot copies the changed files onto main in a pull
// request of its own (branch publish-patch-pr-<n>), the reviewer approves it, and
// publish-article-merge.yml merges it once `check` is green and closes the reviewer's pull request.
//
// The workflow checks out main and runs this file from there; nothing from the pull request runs. Its
// files are read through the API as blobs, pinned to the head commit the run saw, and written into
// the bot's commit through the API.
//
// Who may publish: the author of the pull request, when they are on the /src/content/docs/wiki/ line
// of main's .github/CODEOWNERS (as for the Publish an article form). What protects the site is
// GitHub's rule on main: a change reaches main only with a documentation reviewer's approval and a
// green `check`. Neither workflow can approve, and neither has or adds a bypass.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ARTICLE_DIRECTORY, PublishRefusal, publishers } from "./publish-article.mjs";
import { BOT, notFound, runUrl, short, twoSteps } from "./publish-article-github.mjs";
import {
  COMMAND, EDIT_BRANCH_PREFIX, EDIT_LABEL, checkEditFiles, editCommitMessage, isAddedImage, isEditedArticle, isPublishCommand,
} from "./publish-edit.mjs";

const refuse = (message) => { throw new PublishRefusal(message); };

export function editPullRequestBody({ number, login, sha, files }) {
  return [
    `_Automated pull request, opened from #${number} by the publish workflow after @${login} commented \`${COMMAND}\` there._`,
    "",
    `Copies the change of #${number} by @${login}, as of \`${sha}\`, onto main. The bot copied these files unchanged and added nothing:`,
    "",
    ...files.map((file) => `- \`${file.filename}\`${isAddedImage(file) ? " (new image)" : ""}`),
    "",
    `**To publish:** ${twoSteps("on this page")} It then merges itself once \`check\` is green, and the change is live on the site a few minutes later. If it has not merged within half an hour of your approval, approve again.`,
    "",
    `To change it, push to #${number} and comment \`${COMMAND}\` there again. The bot updates this pull request, and both steps are needed again. #${number} is closed when this pull request merges.`,
  ].join("\n");
}

/** The blob of a file on a commit, or undefined where the file does not exist. */
async function blobAt({ github, owner, repo, path, ref }) {
  return github.rest.repos.getContent({ owner, repo, path, ref }).then(({ data }) => data.sha, (error) => {
    if (notFound(error)) return undefined;
    throw error;
  });
}

/** A blob's contents in base64, as createCommitOnBranch takes them. */
async function base64Blob({ github, owner, repo, sha }) {
  const { data } = await github.rest.git.getBlob({ owner, repo, file_sha: sha });
  return data.encoding === "base64" ? data.content.replace(/\s+/g, "") : Buffer.from(data.content, "utf8").toString("base64");
}

/**
 * Copy a documentation reviewer's own pull request onto main in a pull request the bot opens, or
 * update that pull request after a later `/publish`. Says on the reviewer's pull request what it did,
 * or why it did not.
 */
export async function publishEditFromComment({ github, context, core, root = process.cwd(), codeowners, mainSha }) {
  const { owner, repo } = context.repo;
  const { issue, comment: request } = context.payload;
  if (!issue?.pull_request || !isPublishCommand(request?.body)) {
    core.info(`Not a ${COMMAND} comment on a pull request; nothing to do.`);
    return;
  }
  const number = issue.number;
  const say = (body) => github.rest.issues.createComment({ owner, repo, issue_number: number, body });
  const allowed = publishers(codeowners ?? readFileSync(join(root, ".github/CODEOWNERS"), "utf8"));
  const commenter = request.user?.login ?? "";
  if (!allowed.has(commenter.toLowerCase())) {
    // Anyone may comment; only the reviewers' own edits are published, and nobody else gets a reply.
    core.info(`${commenter} is not on the ${ARTICLE_DIRECTORY} line of CODEOWNERS; nothing published.`);
    return;
  }
  const { data: pull } = await github.rest.pulls.get({ owner, repo, pull_number: number });
  const author = pull.user?.login ?? "";
  if (author.toLowerCase() !== commenter.toLowerCase()) {
    await say(`\`${COMMAND}\` publishes a documentation reviewer's own edit, so nothing was published. A change from anyone else is reviewed and approved on its pull request, as usual.`);
    core.info(`${commenter} is not the author of #${number} (${author}); nothing published.`);
    return;
  }
  const branch = `${EDIT_BRANCH_PREFIX}${number}`;
  try {
    if (pull.state !== "open") refuse("this pull request is closed.");
    if (author === BOT || (pull.head?.ref ?? "").startsWith("publish-patch-")) refuse("this pull request is the bot's own.");
    if (pull.base?.ref !== "main") refuse(`this pull request targets \`${pull.base?.ref}\`, not \`main\`.`);
    mainSha ??= execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim();
    // Everything below is pinned to the head commit read here: a push during the run changes nothing.
    const sha = pull.head.sha;
    const { data: comparison } = await github.rest.repos.compareCommitsWithBasehead({ owner, repo, basehead: `${mainSha}...${sha}`, per_page: 100 });
    const files = comparison.files ?? [];
    if (files.length >= 300) refuse("it changes too many files to copy.");
    checkEditFiles(files);
    // Copying whole files would undo a change main got after the pull request started from it.
    const base = comparison.merge_base_commit.sha;
    for (const file of files) {
      const onMain = await blobAt({ github, owner, repo, path: file.filename, ref: mainSha });
      if (isEditedArticle(file) && onMain !== (await blobAt({ github, owner, repo, path: file.filename, ref: base }))) {
        refuse(`main changed \`${file.filename}\` since you started. Click **Update branch** on this pull request (or merge main into it), then comment \`${COMMAND}\` again.`);
      }
      if (isAddedImage(file) && onMain !== undefined) {
        refuse(`main already has \`${file.filename}\`. Give the new image another name, then comment \`${COMMAND}\` again.`);
      }
    }

    const existing = await github.rest.git.getRef({ owner, repo, ref: `heads/${branch}` }).then(({ data }) => data.object.sha, (error) => {
      if (notFound(error)) return undefined;
      throw error;
    });
    const [open] = await github.paginate(github.rest.pulls.list, { owner, repo, state: "open", head: `${owner}:${branch}`, base: "main", per_page: 100 });
    if (open && existing && open.body?.includes(`\`${sha}\``)) {
      const { data: commit } = await github.rest.git.getCommit({ owner, repo, commit_sha: existing });
      if (commit.parents.length === 1 && commit.parents[0].sha === mainSha) {
        await say(`#${open.number} already has \`${short(sha)}\` on the current main; nothing to update.`);
        core.info(`#${open.number} already has ${short(sha)}; nothing committed.`);
        return;
      }
    }
    // Start the bot's branch at main, or reset it there: one commit on top of main, so its diff is
    // exactly the copied files. A reset dismisses an approval, as a new commit would.
    if (existing) await github.rest.git.updateRef({ owner, repo, ref: `heads/${branch}`, sha: mainSha, force: true });
    else await github.rest.git.createRef({ owner, repo, ref: `refs/heads/${branch}`, sha: mainSha });
    const additions = [];
    for (const file of files) additions.push({ path: file.filename, contents: await base64Blob({ github, owner, repo, sha: file.sha }) });
    const { createCommitOnBranch } = await github.graphql(
      "mutation($input: CreateCommitOnBranchInput!) { createCommitOnBranch(input: $input) { commit { oid } } }",
      {
        input: {
          branch: { repositoryNameWithOwner: `${owner}/${repo}`, branchName: branch },
          expectedHeadOid: mainSha,
          message: editCommitMessage({ title: pull.title, number, login: author, id: pull.user.id, sha }),
          fileChanges: { additions, deletions: [] },
        },
      },
    );
    const head = createCommitOnBranch.commit.oid;
    const title = pull.title;
    const body = editPullRequestBody({ number, login: author, sha, files });
    if (!open) {
      const { data: created } = await github.rest.pulls.create({ owner, repo, title, body, head: branch, base: "main", draft: false });
      await github.rest.issues.addLabels({ owner, repo, issue_number: created.number, labels: [EDIT_LABEL] });
      await say(`Continued in #${created.number}. ${twoSteps(`On #${created.number}`)} It then merges itself once \`check\` is green. Push more changes here and comment \`${COMMAND}\` again; this pull request closes when #${created.number} merges.`);
      core.info(`Opened #${created.number} at ${short(head)} with ${short(sha)} of #${number}.`);
      return;
    }
    if (open.title !== title || open.body !== body) await github.rest.pulls.update({ owner, repo, pull_number: open.number, title, body });
    await say(`Updated #${open.number} with \`${short(sha)}\`. Both steps are needed again on #${open.number}: **Approve workflows to run**, and approve the pull request.`);
    core.info(`Updated #${open.number} at ${short(head)} with ${short(sha)} of #${number}.`);
  } catch (error) {
    if (error instanceof PublishRefusal) {
      await say(`Not published: ${error.message}`);
      core.notice(error.message);
      return;
    }
    await say(`Publishing failed: ${error.status ? `GitHub answered ${error.status}, ` : ""}${error.message}. A maintainer can look at the run: ${runUrl(context)}`);
    throw error;
  }
}
