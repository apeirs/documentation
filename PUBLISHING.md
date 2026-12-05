# Publish the documentation

The site is published at [bisq.wiki](https://bisq.wiki/) from [bisq-network/documentation](https://github.com/bisq-network/documentation). GitHub Actions builds and deploys `main` after every merge; check the workflow result and live pages to establish what is deployed.

Before publication, review the exact changes, the source preservation checks and the licensing and attribution status, against the checked-in source and the [contributor guidance](CONTRIBUTING.md).

## Publish source updates

Changes reach `main` only through pull requests: `main` accepts no direct push, and a pull request merges only with a green `check`, as a merge commit, and, when it changes an article or an image in `public/media/`, with a documentation reviewer's approval. [CONTRIBUTING.md](CONTRIBUTING.md#how-a-change-reaches-the-site) describes each step. Merging also deploys the change: whatever reaches `main` is published.

## Deploy the website

1. In **Settings → Pages**, **GitHub Actions** is the publishing source (set once).
2. Every push to `main`, which means every merged pull request, runs **Build and deploy documentation** (`.github/workflows/pages.yml`). It tests and builds `main` again and deploys it; the `github-pages` environment accepts deployments from `main` only. Runs go one at a time, and each builds `main` as it is when the run starts, not the commit that started it, so the last run publishes the newest `main` whatever order the runs start in. If the build fails, the site keeps its previous version.
3. To publish again without a merge, for example after changing the site address below or to retry a run that failed for a reason outside the repository, open **Actions → Build and deploy documentation → Run workflow** and run it on `main`.
4. Check the build and deployment results. Verify the live homepage, search, restored article and image, an old wiki-title link, and a multi-source guide compatibility page.

## Site address

The site is served at `https://bisq.wiki/`, the original wiki's domain, so saved wiki links such as `bisq.wiki/Last_resort_restore#Import_raw_data_from_backup` reach their article and section. Three settings make this work, and they change together:

- The repository variables `DOCS_SITE=https://bisq.wiki` and `DOCS_BASE=/` (**Settings → Secrets and variables → Actions → Variables**). Both workflows read them; without them they build for `https://bisq-network.github.io` at `/documentation/`.
- The custom domain `bisq.wiki` under **Settings → Pages**, with **Enforce HTTPS**. The domain is verified for the bisq-network organization, so no other account can claim it. GitHub redirects `bisq-network.github.io/documentation/` links to the same path on bisq.wiki.
- The domain's DNS, held outside this repository, points `bisq.wiki` at GitHub Pages.

Articles are published at `bisq.wiki/<name>/`, at the top of the site as the wiki's own pages were. From 18 November 2026 until December 2026 they were at `bisq.wiki/wiki/<name>/`; those addresses still lead to the article and section (`scripts/lib/article-routes.mjs`). A wiki title that differs from an article's address only in letter case, such as `bisq.wiki/Zelle` next to `bisq.wiki/zelle/`, has its page written as a file, `Zelle.html`, which GitHub Pages serves at `/Zelle` (`scripts/lib/old-addresses.mjs`).

Set the custom domain only while the DNS points at GitHub Pages; otherwise GitHub sends visitors to an address that does not answer. After changing any of these, run the deployment workflow by hand and check old wiki links on the live site.

References: [GitHub Pages custom workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages), [manual workflow execution](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow).
