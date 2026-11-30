# Contributing to the Bisq documentation

This site reproduces the Bisq wiki as it was recovered in October 2026 and checked against the wiki's full backup of 19 October 2026. Articles keep the wiki's last wording, so some describe older releases. Corrections are welcome: anyone can report a problem or propose new wording, a documentation reviewer approves each change to an article, and merging it publishes it.

## How a change reaches the site

1. **Propose.** On an article, **Suggest an edit** offers two ways: [describe the fix](#describe-the-fix) in an issue, or [edit it yourself](#edit-it-yourself) in GitHub's editor and open a pull request. An article the wiki never had starts as a [proposal](#propose-a-new-article).
2. **Label.** GitHub labels the pull request by itself: `wording-proposal` when it changes an article, `new-article` when it adds one.
3. **Check.** GitHub runs `check` on the pull request: the tests and a full build of the site.
4. **Review.** A documentation reviewer reads the change and settles the final wording with its author.
5. **Approve.** The reviewer [approves](#review-and-accept-a-change) the pull request. That approval accepts the change; nothing else is needed.
6. **Merge.** A maintainer [merges](#merge-and-publish) the pull request.
7. **Publish.** Merging publishes: the deployment workflow runs on every change to `main`, tests and builds the site again, and deploys it within a few minutes. GitHub lets a change to an article reach `main` only with a green `check` and a documentation reviewer's approval.

| Who | Does what |
| --- | --- |
| Anyone with a GitHub account | Reports problems, proposes wording changes and new articles. |
| Documentation reviewers: [suddenwhipvapor](https://github.com/suddenwhipvapor) and [pazza83](https://github.com/pazza83) (team `documentation-reviewers`) | Review and approve changes to the articles. Nobody approves their own change (GitHub does not allow it), so a change by one reviewer is approved by the other. |
| Maintainers (the repository's administrators) | Start the checks for first-time contributors, review changes to the site, and merge. |

## Propose a change

Every article has a **Suggest an edit** button with two choices. Both open GitHub, where you need an account. Issues and pull requests are public and stay visible: never include wallet seeds, private keys, payment details or private trade conversations.

### Describe the fix

**Suggest an edit → Describe the fix** opens the [Review an article](https://github.com/bisq-network/documentation/issues/new?template=article-review.yml) issue form with the article's address filled in, pointing at the section you are reading. Select the sentence first, and the form quotes it under "What you found", followed by "Suggested wording:" for yours. Selecting text in an article also shows **Suggest a fix** next to it, which does the same in one step. After selecting by touch it stays hidden, because the phone's own selection menu sits in that place; use the button there.

Choose the product you checked, write your wording, say how you know (a screen in the application, release notes, the code), and click **Create**. No Markdown is needed. A reviewer or maintainer turns the report into a pull request that names it.

Without the button, open the form directly and link the section yourself: the link button next to each heading gives its address.

### Edit it yourself

1. **Open the article's file.** **Suggest an edit → Edit it myself** opens it in GitHub's editor. If you cannot write to the repository, GitHub first offers to fork it: accept. (The article at `/wiki/<name>/` is the file `src/content/docs/wiki/<name>.md`, and `https://github.com/bisq-network/documentation/edit/main/src/content/docs/wiki/<name>.md` opens it, for example [the Wallet article](https://github.com/bisq-network/documentation/edit/main/src/content/docs/wiki/wallet.md).)
2. **Change only the wording.** Text, links, bold and italic, paragraphs and list items can change. Leave the rest as it is: the lines between the two `---` at the top, the "On this page" list, each heading with its `{#id}`, the `<span class="wiki-legacy-anchor" …>` lines, shared values written `{{Name}}` ([below](#change-a-shared-value)) and the HTML of figures. The restored text writes apostrophes as `\'`; leave those, and type a plain `'` in new text. Tables, code blocks, image descriptions and captions can change as well; mention it in the pull request, so the reviewer looks at them. A new section or image is more than a wording change: open an issue about it first, and [propose a new article](#propose-a-new-article) with its own form. **Preview** shows the result.
3. **Propose it.** Click **Commit changes…**. Reviewers and maintainers see "You can't commit to main because it is a protected branch": keep **Create a new branch for this commit and start a pull request** with GitHub's branch name (`<login>-patch-<n>`). Everyone else commits to their fork. Click **Propose changes**.
4. **Open the pull request.** On the next page, click **Create pull request** and fill in the template:
   - **Title:** describe the change plainly, for example "Wallet: link the seed backup article". It is how the change appears in the article's history.
   - **Description:** why the change is needed, the product and version, and the source you checked (release notes, the application's code or screens).

   Then click **Create pull request**. You don't need to set a label: GitHub adds `wording-proposal` within a minute (workflow **Label pull requests**). CodeRabbit skips pull requests with that label and leaves the wording to the reviewers.

Keep one article, or a few closely related ones, per pull request.

### Change a shared value

Some text appears in many articles: trade limits, for example, or the list of Bisq's data directories. It is kept once, in [`src/data/shared-values.yaml`](src/data/shared-values.yaml), and an article shows it by its name in double braces, as the old wiki's templates did: `{{MaxTradeSizeBisq1}}`. Short values are written in that file; longer blocks are HTML files in `src/data/shared-blocks/`, and some take parameters after the name: `{{Run with command line options|[OPTIONS]}}`.

To change a value, edit its entry in GitHub's editor, as you would an article, and say in the pull request why and from which source. The change reaches every article that uses it; the `check` log lists them under "Shared values", and GitHub asks the documentation reviewers to review it. To show a value in another place, write its name the same way. `check` fails for a name that is not in the list, a wrong number of parameters, or an entry that no article uses. Inside code (`` `{{Name}}` ``, `<code>`, code blocks) double braces stay as they are.

### Propose a new article

An article the old wiki never had starts with the [Propose a new article](https://github.com/bisq-network/documentation/issues/new?template=new-article.yml) issue form, also linked from the site's [Help improve this documentation](https://bisq.wiki/review/) page: the title, the sidebar section it belongs in, who it helps and why it is needed, an outline or draft in plain text, and the sources it rests on. A documentation reviewer reads the proposal and says whether it fits. The article is then written in a pull request, by you or by a reviewer from your outline. A pull request that adds a file to `src/content/docs/wiki/` gets the `new-article` label by itself, and a documentation reviewer approves it there. The site lists such articles once it supports articles written after the recovery (pull request #205); until then a proposal waits in its issue.

### After you open the pull request

- Within a minute GitHub labels it: `wording-proposal` for a changed article, `new-article` for an added one. The label is added even before the checks run.
- On your first pull request to this repository, the checks start once a maintainer approves them.
- `check` should turn green. If it fails, open **Details**: the log names the problem, for example a link to a section that does not exist. Fix it with another edit (in **Files changed**, the file's **⋯** menu, **Edit file**), or ask in the pull request.
- GitHub asks both documentation reviewers for a review.
- Every further commit runs `check` again, and dismisses an approval given before it.
- Once a reviewer has accepted the change and a maintainer has merged it, it is live on bisq.wiki within a few minutes, and the article says "Edited after restoration", with a link to its history on GitHub.

### What makes a good proposal

For a focused correction, identify the article, affected product and version, the wording to change, and a supporting source or reproducible observation. Prefer immutable links to official application source, release notes or other primary material. Explain whether you inspected code, exercised the application, or both. Human review remains necessary, especially for payments, recovery and dispute instructions. Never perform a funded trade or irreversible operation merely to validate wording.

The original source and available revision metadata remain in `public/wiki-source/`; preserve them when editing a main article. The 98 prior AI-edited guides and their comparison index under `review/` are available as review material, not live main documentation. Avoid treating an AI rewrite as an authoritative source.

Preserve prerequisites and warnings, identify old interfaces in images, and do not include secrets, payment details or private trade conversations in public material. When changing a route or heading, check the corresponding wiki-title and earlier-guide compatibility links, including saved sections. Content and media reuse terms and full authorship remain unresolved; see [CONTENT-SOURCES.md](CONTENT-SOURCES.md).

### Change the site or tooling

Changes outside the articles (layout, scripts, workflows, these guides) are ordinary pull requests and get no label: CodeRabbit reviews them, and a maintainer reviews and merges them. A change under `migration/` or to an image in `public/media/` also needs a documentation reviewer's approval. Like every pull request they must pass `check`; [run the checks locally](#run-the-checks-locally) first. Merging publishes them like any other change.

## Review and accept a change

For the documentation reviewers. GitHub asks for your review on every pull request that changes an article, and requires one approval from you or the other reviewer before it can merge.

1. **Read** the change in **Files changed**. For a Markdown file, **Display the rich diff** in the file's header shows the rendered text. Check the change against the source its author cites.
2. **Discuss.** Comment on a line, or propose exact wording with **Add a suggestion** in the comment box. The author applies it with **Commit suggestion** or edits again.
3. **Approve.** When the wording is final, click **Review changes**, choose **Approve** and submit. A short comment such as "ACK" is enough. Your approval accepts the change, and a maintainer merges it.

If the pull request changes after you approved, GitHub dismisses your approval: look at the new commits and approve again. If a change should not be made, say why and submit the review with **Request changes**; a maintainer closes the pull request.

## Merge and publish

For the maintainers.

1. **Merge** once `check` is green and a documentation reviewer has approved. GitHub enforces both and allows only merge commits.
2. **Publishing follows by itself.** Every merge to `main` starts **Build and deploy documentation** (`.github/workflows/pages.yml`), which tests and builds `main` again and deploys it to the `github-pages` environment, which accepts no other branch. Runs go one at a time, and each builds `main` as it is when the run starts, so after a series of merges the last run publishes the newest `main`, whatever order the runs start in. If the build fails, the site keeps the previous version. Run the workflow by hand (**Actions → Build and deploy documentation → Run workflow** on `main`) only to publish again without a merge, for example after changing the site address, or to retry a run that failed for a reason outside the repository.
3. **Check the live article** a few minutes later. It shows the new wording, and its title row says "Edited after restoration", linking to the article's history on GitHub.

[PUBLISHING.md](PUBLISHING.md) has the deployment checklist.

### If something goes wrong

- **`check` fails.** Its log names the problem, usually a link to a page or section that does not exist or a heading that lost its `{#id}`. Fix it with another commit, or ask a maintainer.
- **The merge button stays grey after an approval.** The approval came before the last commit (approve again), or `check` is still running.
- **A conflict with `main`.** Another merged pull request changed the same lines. The author brings the branch up to date (**Update branch**, or merge `main` into it) and resolves the conflict; the reviewer then approves again.

### What the checks cover

`check` runs the tests and builds the whole site as it would be published: every article must render; links, images and section anchors must resolve, including the sections old wiki addresses point to; every article heading needs an explicit `{#id}`, unique on its page; and no page may take an article's address. Links from outside the site, such as saved links in support notes, are not checked, so keep a heading's `{#id}` when rewording it. It does not judge wording; that is the reviewers' decision. By the maintainers' decision, GitHub requires a documentation reviewer's approval for changes to `src/content/docs/wiki/**`, `migration/**` and `public/media/**` (the articles' images); other changes (site code, scripts, styles) rely on the maintainers' review and on these checks.

## Run the checks locally

For anything beyond a single wording edit, run `npm ci`, `npm test`, and `npm run build`; check affected pages, images and links at desktop and narrow widths. Also check that the site works under a base path, as a fork's GitHub Pages preview would serve it:

```sh
DOCS_SITE=https://bisq-network.github.io DOCS_BASE=/documentation/ npm run build
```

The live site at bisq.wiki is served from the root; `DOCS_SITE=https://bisq.wiki npm run build` builds exactly that.

Building locally or opening a pull request publishes nothing; a merge to `main` does.

For a change to how the site looks, run `npm run design-check` after that build. It serves `dist/` at `/documentation/` and measures it in Chromium: accessibility problems axe finds (WCAG 2.2 AA) on the key pages and the search dialog, in light and dark, at 1440×900 and 390×844; how far down each article's first sentence starts on a phone; where the reading column starts; how many font sizes a page uses; layout shift on the home page; script loaded before search opens; and visible recovery markers. It writes `report.md`, `report.json` and screenshots to `tmp/design-check/` (ignored by git) and fails when a number is above its ceiling in `scripts/design-check-budget.json`. Lower a ceiling when a change improves a number. Raise one only for a deliberate trade-off that the pull request names and explains, never just to let a change pass. Compare with an earlier run with `npm run design-check -- --baseline <its report.json>`. The first time, install the browser with `npx playwright install chromium`.

## Compare a wiki backup

To see what a full wiki backup changes, run one command on it, in whatever form it arrived: a folder, an archive (`.tar`, `.tar.gz`, `.tar.bz2`, `.zip`, or `.7z` with 7-Zip installed) or a MediaWiki XML export (plain, `.gz` or `.bz2`).

```sh
npm run compare-backup -- ~/Downloads/bisq-wiki-backup.tar.gz --open
```

It finds the XML export and the `images/` folder, unpacks archives into a temporary folder outside the repository and removes it afterwards, then writes `report.html` to `tmp/wiki-backup-intake/` (ignored by git), with `REPORT.md`, `report.json` and `newer-revisions.jsonl`. The report shows each article the backup changed, word by word; the gaps in our articles the backup can fill; the articles and images we do not have; and redirects and templates. It holds public wiki data only: anonymous editors are counted, never listed. A database dump is never opened; if the backup has nothing else, the command explains how to export the pages, for example with `sh scripts/sql-dump-to-xml.sh` and Docker. If the backup holds several different XML exports, the command lists them and asks you to choose one with `--xml <name>`; `--images <name>` picks between images folders. Unpacking stops at 20 GB; raise that with `--max-unpacked 40G` only for a backup that really is larger. Never commit the report or any part of the backup. [INTAKE.md](INTAKE.md) describes how to act on the results.

The wiki operator's full backup of 19 October 2026 was compared on 20 November 2026: every original article was identical to its latest revision there, and the backup had no page the site lacks. [Source recovery](https://bisq.wiki/recovery-status/) has the details; `src/data/backup-check.json` records the result per article.

## Wording-only review batches

Keep proposals small and article-by-article, retaining titles, structure, facts and procedural order. Open them as **ready for review**; the `wording-proposal` label is added automatically. When you open one from the command line, add the label right away (`gh pr create --label wording-proposal`), so it is there before CodeRabbit looks: the documentation reviewers review the wording, and CodeRabbit skips labelled pull requests. The earlier AI edition in `review/ai-edited/` can inform a proposal, but is not a replacement to apply wholesale.

The articles are Markdown, converted from the restored HTML without changing the page. The restored HTML stays in `migration/restored-articles/` for comparison.
