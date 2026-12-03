# Bisq documentation

The Bisq wiki, published at [bisq.wiki](https://bisq.wiki/): articles on Bisq 1, Bisq 2, payment methods, the DAO and contributing. Old wiki links, including links to a section, still lead to the right article.

## Change an article

1. **Propose.** Every article has **Suggest an edit**: describe the fix in an issue, or edit the article in GitHub's editor and open a pull request. The site's [contribute page](https://bisq.wiki/review/) has the forms for reporting a problem and proposing a new article.
2. **Approve.** A documentation reviewer reads the change and approves the pull request.
3. **Merge.** A maintainer merges it, and the site is published again within a few minutes.

Text that several articles share, such as trade limits, is kept once in [`src/data/shared-values.yaml`](src/data/shared-values.yaml) and shown in an article as `{{Name}}`, as on the old wiki; changing it there changes every article that uses it. The site's [Shared values](https://bisq.wiki/shared-values/) page lists them with the articles that use each.

[CONTRIBUTING.md](CONTRIBUTING.md) explains each step, the checks, and how to review.

## Run locally

Use Node 22.12 or newer:

```sh
npm ci
npm test
npm run build
npm run preview
```

The site is built in `dist/`. `DOCS_SITE=https://bisq.wiki npm run build` builds exactly what bisq.wiki serves. [PUBLISHING.md](PUBLISHING.md) describes publishing and the site address.

## Where the content comes from

The articles began as the Bisq wiki. They were recovered in October 2026 from a snapshot of 18 October 2026, and three older pages from other sources. On 20 November 2026 they were compared with the wiki operator's full backup of 19 October 2026, and every article from the snapshot matched its latest revision there. Each article ends with a link to its history on GitHub, which starts with the recovered version.

Two questions are still open: who wrote each article, and under which terms the wiki's text and images may be reused. The full backup holds each article's complete list of editors, which has not been published, and the wiki's content licence was not recovered. Do not assume that the Bisq software licence covers the wiki's text or images. The IBM Plex Sans and IBM Plex Mono fonts keep their SIL Open Font License (`public/fonts/OFL.txt` and `public/fonts/OFL-IBM-Plex-Mono.txt`), and the Bisq logo its own terms.

The recovery records were removed once the recovery was finished: the restored HTML and raw wikitext of every article, the conversion, hash and repair records, the image provenance, the backup comparison tools, and the AI-edited guides of the November 2026 preview. They stay in the history: commit [`a2fab57`](https://github.com/bisq-network/documentation/tree/a2fab5715eb97a82dbb028afecc67f4360595ad5), which wrote the recovery's repairs into the articles, has all of them.
