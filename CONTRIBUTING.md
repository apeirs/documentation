# Contributing to the Bisq documentation

This site is the Bisq wiki. Many articles still have the wording they had on the old wiki, so some describe older releases. Corrections are welcome: anyone can report a problem or propose new wording, a documentation reviewer approves each change to an article, and merging it publishes it.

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
| Documentation reviewers: [suddenwhipvapor](https://github.com/suddenwhipvapor), [pazza83](https://github.com/pazza83), [MwithM](https://github.com/MwithM) and [HenrikJannsen](https://github.com/HenrikJannsen) (team `documentation-reviewers`) | Review and approve changes to the articles. Review is for changes from outside the documentation reviewers: a reviewer's own new article ([the issue form](#publish-your-own-article)) or edit ([`/publish`](#publish-your-own-edit)) is approved by that reviewer. |
| Maintainers (the repository's administrators) | Start the checks for first-time contributors, review changes to the site, and merge. |

## Propose a change

Every article has a **Suggest an edit** button with two choices. Both open GitHub, where you need an account. What you contribute is published under [CC BY-SA 4.0](LICENSE.md). Issues and pull requests are public and stay visible: never include wallet seeds, private keys, payment details or private trade conversations.

### Describe the fix

**Suggest an edit → Describe the fix** opens the [Review an article](https://github.com/bisq-network/documentation/issues/new?template=article-review.yml) issue form with the article's address filled in, pointing at the section you are reading. Select the sentence first, and the form quotes it under "What you found", followed by "Suggested wording:" for yours. Selecting text in an article also shows **Suggest a fix** next to it, which does the same in one step. After selecting by touch it stays hidden, because the phone's own selection menu sits in that place; use the button there.

Choose the product you checked, write your wording, say how you know (a screen in the application, release notes, the code), and click **Create**. No Markdown is needed. A reviewer or maintainer turns the report into a pull request that names it.

Without the button, open the form directly and link the section yourself: the link button next to each heading gives its address.

### Edit it yourself

1. **Open the article's file.** **Suggest an edit → Edit it myself** opens it in GitHub's editor. If you cannot write to the repository, GitHub first offers to fork it: accept. (The article at `/wiki/<name>/` is the file `src/content/docs/wiki/<name>.md`, and `https://github.com/bisq-network/documentation/edit/main/src/content/docs/wiki/<name>.md` opens it, for example [the Wallet article](https://github.com/bisq-network/documentation/edit/main/src/content/docs/wiki/wallet.md).)
2. **Change only the wording.** Text, links, bold and italic, paragraphs and list items can change. Leave the rest as it is: the lines between the two `---` at the top, the "On this page" list, each heading with its `{#id}`, the `<span class="wiki-legacy-anchor" …>` lines, shared values written `{{Name}}` ([below](#shared-values)) and the HTML of figures. The restored text writes apostrophes as `\'`; leave those, and type a plain `'` in new text. Tables, code blocks, image descriptions and captions can change as well; mention it in the pull request, so the reviewer looks at them. A new section or image is more than a wording change: open an issue about it first, and [propose a new article](#propose-a-new-article) with its own form. **Preview** shows the result.
3. **Propose it.** Click **Commit changes…**. Reviewers and maintainers see "You can't commit to main because it is a protected branch": keep **Create a new branch for this commit and start a pull request** with GitHub's branch name (`<login>-patch-<n>`). Everyone else commits to their fork. Click **Propose changes**.
4. **Open the pull request.** On the next page, click **Create pull request** and fill in the template:
   - **Title:** describe the change plainly, for example "Wallet: link the seed backup article". It is how the change appears in the article's history.
   - **Description:** why the change is needed, the product and version, and the source you checked (release notes, the application's code or screens).

   Then click **Create pull request**. You don't need to set a label: GitHub adds `wording-proposal` once `check` has run, usually within a few minutes (workflow **Label pull requests**). CodeRabbit skips pull requests with that label and leaves the wording to the reviewers.

Keep one article, or a few closely related ones, per pull request. Documentation reviewers publish their own edit from here by commenting `/publish` on it: [Publish your own edit](#publish-your-own-edit).

### Shared values

Some text appears in many articles: trade limits, for example, or the list of Bisq's data directories. It is kept once, in [`src/data/shared-values.yaml`](src/data/shared-values.yaml), and an article shows it by its name in double braces, as the old wiki's templates did: `{{MaxTradeSizeBisq1}}`. Short values are written in that file; longer blocks are HTML files in `src/data/shared-blocks/`, and some take parameters after the name: `{{Run with command line options|[OPTIONS]}}`. The site's [Shared values](https://bisq.wiki/shared-values/) page lists every value with the articles that use it. Inside code (`` `{{Name}}` ``, `<code>`, code blocks) double braces stay as they are.

#### Change a value

1. On the [Shared values](https://bisq.wiki/shared-values/) page, find the value and click **Edit**. GitHub opens the list at its top; the page says on which line the entry is (or search for its name).
2. Change only what is between the quotes after `value:`. If you checked it against a source, set `checked:` to today's date (YYYY-MM-DD) and `source:` to the link.
3. Propose the change as for an article, and say in the pull request why and from which source.

The `check` job's summary then shows every sentence that uses the value, with the new value filled in and the old one next to it, so the reviewer can see that each still reads right. GitHub asks the documentation reviewers to review it.

#### Add a value

1. Click **Edit** on any value on the [Shared values](https://bisq.wiki/shared-values/) page.
2. At the top of the file is an example entry. Copy its five lines below the last entry that has a `value:`, remove the `#` at the start of each line, and fill in the quotes: a name in the style of the others (`MaxTradeSizeBisq1`), the value as readers should see it, and one line of description. `source:` and `checked:` are optional.
3. In the same pull request, write `{{TheName}}` in at least one article where the value belongs: `check` fails for an entry no article uses.

When a pull request types a figure by hand that equals a shared value, `check` adds a hint next to that line ("0.0624 BTC is the shared value MaxTradeSizeBisq1 … write {{MaxTradeSizeBisq1}} instead"). It never fails the check: if the figure means something else, leave it. A name that is not in the list fails the check and suggests the closest names.

### Propose a new article

An article the old wiki never had starts with the [Propose a new article](https://github.com/bisq-network/documentation/issues/new?template=new-article.yml) issue form, also linked from the site's [Help improve this documentation](https://bisq.wiki/review/) page: the title, the sidebar section it belongs in, who it helps and why it is needed, an outline or draft in plain text, and the sources it rests on. A documentation reviewer reads the proposal and says whether it fits. The article is then written in a pull request, by you or by a reviewer from your outline. A pull request that adds a file to `src/content/docs/wiki/` gets the `new-article` label by itself, and a documentation reviewer approves it there. How to write and list it: [Add a new article](#add-a-new-article).

### After you open the pull request

- Once `check` has run, GitHub labels it: `wording-proposal` for a changed article, `new-article` for an added one. On your first pull request that is after a maintainer has started the checks.
- On your first pull request to this repository, the checks start once a maintainer approves them.
- `check` should turn green. If it fails, open **Details**: the log names the problem, for example a link to a section that does not exist. Fix it with another edit (in **Files changed**, the file's **⋯** menu, **Edit file**), or ask in the pull request.
- GitHub asks the documentation reviewers for a review.
- Every further commit runs `check` again, and dismisses an approval given before it.
- Once a reviewer has accepted the change and a maintainer has merged it, it is live on bisq.wiki within a few minutes. The link at the end of the article, "Originally published on the Bisq wiki", leads to its history on GitHub, which lists the change.

### What makes a good proposal

For a focused correction, identify the article, affected product and version, the wording to change, and a supporting source or reproducible observation. Prefer immutable links to official application source, release notes or other primary material. Explain whether you inspected code, exercised the application, or both. Human review remains necessary, especially for payments, recovery and dispute instructions. Never perform a funded trade or irreversible operation merely to validate wording.

Preserve prerequisites and warnings, identify old interfaces in images, and do not include secrets, payment details or private trade conversations in public material. When changing a route or heading, check that old wiki links still reach it, including saved sections. Add only text and images you may publish under CC BY-SA 4.0: your own, or material whose licence allows it, with its source named. See [where the content comes from](README.md#where-the-content-comes-from).

### Change the site or tooling

Changes outside the articles (layout, scripts, workflows, these guides) are ordinary pull requests and get no label: CodeRabbit reviews them, and a maintainer reviews and merges them. A change to an image in `public/media/` also needs a documentation reviewer's approval. Like every pull request they must pass `check`; [run the checks locally](#run-the-checks-locally) first. Merging publishes them like any other change.

### Add a new article

A new article is one that was not in the old wiki, for example a guide to a feature added since. Documentation reviewers can publish one they wrote without these steps: [Publish your own article](#publish-your-own-article). It lives next to the recovered articles:

1. Write it as `src/content/docs/wiki/<name>.md`: a `title` and a `description` between the two `---` at the top, a `{#id}` after each heading, and the text between `<div class="wiki-recovered-article" lang="en">` and `</div>`, as in [Stablecoin payment methods](src/content/docs/wiki/stablecoin-payment-methods.md). Link to other articles with `../<name>/`.
2. List it in [`src/data/new-articles.json`](src/data/new-articles.json) with its `slug` (the `<name>`), `title`, sidebar section (`directory`, for example `trade`) and the date it is added (`added`). `check` fails for an article file that is not listed, and for a listed article whose file or title does not match.
3. Open a pull request. GitHub labels it `new-article` by itself. A documentation reviewer approves it in the pull request, as every change under `src/content/docs/wiki/`.

The page says it is a new article, not from the original wiki, and when it was added. A new article has no old wiki address; the recovered articles keep theirs.

### Publish your own article

For the documentation reviewers: publish a new article you wrote, with no branch or local copy.

1. Open the [Publish an article](https://github.com/bisq-network/documentation/issues/new?template=publish-article.yml) issue form. Give the title, the sidebar section and a one-sentence description, and paste the article in Markdown: only the text, without the lines between `---` at the top and without the `<div class="wiki-recovered-article">` container. Start each section with `## Heading`, and link to other articles with `../<name>/`.
2. Click **Create**. Within a minute a bot opens a pull request titled `New article: <title>` and links it in the issue. It copies your text unchanged and adds only the front matter and the container, a `{#id}` on each heading that has none (the pull request lists them), and the entry in `src/data/new-articles.json`. If something is wrong, for example the address is taken, the bot says why in the issue instead.
3. On the pull request, in either order: click **Approve workflows to run** in the box at the bottom, so `check` runs, and approve the pull request (**Review changes → Approve**). A pull request a workflow opened runs its checks only after that first click.
4. Once both are done and `check` is green, the pull request merges itself and starts the deployment. The article is live a few minutes later. The bot links the pull request in the issue and closes it. If it has not merged within half an hour of your approval, approve again.

To change the text before it is published, edit the issue: the bot updates the pull request, GitHub dismisses your approval, and both steps are needed again. Once it is published, change it like any other article.

Review is for changes from outside the documentation reviewers. A reviewer's own new article (this form) or edit ([`/publish`](#publish-your-own-edit)) is approved by that reviewer; GitHub does not let anyone approve a pull request they opened, so the bot opens it. Issues from anyone else get a pointer to [Propose a new article](#propose-a-new-article), and nothing is published.

For the maintainers: `.github/workflows/publish-article.yml` turns the issue into the pull request, `.github/workflows/publish-edit.yml` does the same for a `/publish` comment ([Publish your own edit](#publish-your-own-edit)), and `.github/workflows/publish-article-merge.yml` merges either after the approval and starts the deployment. All three run `main`'s scripts with the workflow's own token; none can approve a pull request or bypass a rule, and GitHub still requires a documentation reviewer's approval and a green `check`. Who may use the form and `/publish` is the list on the `/src/content/docs/wiki/` line of `.github/CODEOWNERS`. They need **Settings → Actions → General → Allow GitHub Actions to create and approve pull requests**. The bot's branches are called `publish-patch-issue-<number>` and `publish-patch-pr-<number>`: like the web editor's `<login>-patch-<n>` branches, they are outside the "All branches" ruleset, which accepts changes only through pull requests. After the merge, the merge workflow closes the issue or the reviewer's pull request (GitHub does not do it for a pull request the bot opened, despite its `Closes #<number>`) and deletes the bot's branch, and for an edit the reviewer's `<login>-patch-<n>` branch if it is in this repository and no other open pull request comes from it. If two published articles wait at the same time, the second one conflicts on `src/data/new-articles.json` once the first merges: resolve it on its pull request page (**Resolve conflicts**), and the reviewer approves again.

### Publish your own edit

For the documentation reviewers: publish a change you made to an existing article the same way, without waiting for another reviewer.

1. [Edit the article yourself](#edit-it-yourself) and open the pull request as usual (from GitHub's editor, or from a fork).
2. Comment `/publish` on it (the first line of the comment; you may write more below it). Within a minute a bot opens a pull request with the same title that copies your files, as they are in your latest commit, onto `main`, and links it in a comment. The commit names you as co-author, so the article's history shows who wrote the change. If something is wrong, the bot says why on your pull request instead.
3. On the bot's pull request, in either order: click **Approve workflows to run** in the box at the bottom, so `check` runs, and approve the pull request (**Review changes → Approve**).
4. Once both are done and `check` is green, it merges itself and starts the deployment. The change is live a few minutes later. The bot closes your pull request and, if its `<login>-patch-<n>` branch is in this repository, deletes the branch. If you pushed to your pull request after your last `/publish`, it stays open, and the bot says which commits are not published yet. If it has not merged within half an hour of your approval, approve again.

To change it before it is published, push to your pull request and comment `/publish` again: the bot updates its pull request, GitHub dismisses your approval, and both steps are needed again.

`/publish` copies only changes to existing articles in `src/content/docs/wiki/`, and new images in `public/media/`. It refuses, and says so:

- a pull request that also changes anything else, such as shared values (`src/data/shared-values.yaml`, `src/data/shared-blocks/`), the other data files the reviewers own, a new, removed or renamed article, workflows or scripts. Those keep the normal review; a new article goes through [the issue form](#publish-your-own-article);
- an article that `main` changed after your pull request started from it: copying your file would undo that change. Click **Update branch** on your pull request (or merge `main` into it) and comment `/publish` again;
- an image whose name `main` already has;
- a `/publish` from anyone but the pull request's author, or on someone else's pull request. Other people's changes are reviewed and approved as usual.

## Review and accept a change

For the documentation reviewers. GitHub asks for your review on every pull request that changes an article, and requires one approval from you or another reviewer before it can merge.

1. **Read** the change in **Files changed**. For a Markdown file, **Display the rich diff** in the file's header shows the rendered text. Check the change against the source its author cites.
2. **Discuss.** Comment on a line, or propose exact wording with **Add a suggestion** in the comment box. The author applies it with **Commit suggestion** or edits again.
3. **Approve.** When the wording is final, click **Review changes**, choose **Approve** and submit. A short comment such as "ACK" is enough. Your approval accepts the change, and a maintainer merges it.

If the pull request changes after you approved, GitHub dismisses your approval: look at the new commits and approve again. If a change should not be made, say why and submit the review with **Request changes**; a maintainer closes the pull request.

## Merge and publish

For the maintainers.

1. **Merge** once `check` is green and a documentation reviewer has approved. GitHub enforces both and allows only merge commits.
2. **Publishing follows by itself.** Every merge to `main` starts **Build and deploy documentation** (`.github/workflows/pages.yml`), which tests and builds `main` again and deploys it to the `github-pages` environment, which accepts no other branch. Runs go one at a time, and each builds `main` as it is when the run starts, so after a series of merges the last run publishes the newest `main`, whatever order the runs start in. If the build fails, the site keeps the previous version. Run the workflow by hand (**Actions → Build and deploy documentation → Run workflow** on `main`) only to publish again without a merge, for example after changing the site address, or to retry a run that failed for a reason outside the repository.
3. **Check the live article** a few minutes later. It shows the new wording, and the history its last line links to lists the change.

[PUBLISHING.md](PUBLISHING.md) has the deployment checklist.

### If something goes wrong

- **`check` fails.** Its log names the problem, usually a link to a page or section that does not exist or a heading that lost its `{#id}`. Fix it with another commit, or ask a maintainer.
- **The merge button stays grey after an approval.** The approval came before the last commit (approve again), or `check` is still running.
- **A conflict with `main`.** Another merged pull request changed the same lines. The author brings the branch up to date (**Update branch**, or merge `main` into it) and resolves the conflict; the reviewer then approves again.

### What the checks cover

`check` runs the tests and builds the whole site as it would be published: every article must render; links, images and section anchors must resolve, including the sections old wiki addresses point to; every article heading needs an explicit `{#id}`, unique on its page; no page may take an article's address; and no page may load the GSAP animation library up front (scripts get it from `src/scripts/motion.ts` when the reader acts; only the payment methods filter fetches its Flip plugin). Links from outside the site, such as saved links in support notes, are not checked, so keep a heading's `{#id}` when rewording it. It does not judge wording; that is the reviewers' decision. By the maintainers' decision, GitHub requires a documentation reviewer's approval for changes to the articles (`src/content/docs/wiki/**`) and their images (`public/media/**`); other changes (site code, scripts, styles) rely on the maintainers' review and on these checks.

## Run the checks locally

For anything beyond a single wording edit, run `npm ci`, `npm test`, and `npm run build`; check affected pages, images and links at desktop and narrow widths. Also check that the site works under a base path, as a fork's GitHub Pages preview would serve it:

```sh
DOCS_SITE=https://bisq-network.github.io DOCS_BASE=/documentation/ npm run build
```

The live site at bisq.wiki is served from the root; `DOCS_SITE=https://bisq.wiki npm run build` builds exactly that.

Building locally or opening a pull request publishes nothing; a merge to `main` does.

For a change to how the site looks, run `npm run design-check` after that build. It serves `dist/` at `/documentation/` and measures it in Chromium: accessibility problems axe finds (WCAG 2.2 AA) on the key pages and the search dialog, in light and dark, at 1440×900 and 390×844; how far down each article's first sentence starts on a phone; where the reading column starts; how many font sizes a page uses; layout shift on the home page; script loaded before search opens; and visible recovery markers. It writes `report.md`, `report.json` and screenshots to `tmp/design-check/` (ignored by git) and fails when a number is above its ceiling in `scripts/design-check-budget.json`. Lower a ceiling when a change improves a number. Raise one only for a deliberate trade-off that the pull request names and explains, never just to let a change pass. Compare with an earlier run with `npm run design-check -- --baseline <its report.json>`. The first time, install the browser with `npx playwright install chromium`.

## Wording proposals from the command line

Keep proposals small and article-by-article, retaining titles, structure, facts and procedural order. Open them as **ready for review**; the `wording-proposal` label is added automatically. When you open one from the command line, add the label right away (`gh pr create --label wording-proposal`), so it is there before CodeRabbit looks: the documentation reviewers review the wording, and CodeRabbit skips labelled pull requests.
