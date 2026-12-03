import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { PublishRefusal } from "./lib/publish-article.mjs";
import {
  COMMAND, EDIT_BRANCH_PREFIX, EDIT_LABEL, checkEditFiles, copiedFrom, editCommitMessage, isAddedImage, isEditedArticle, isPublishCommand, notEditFiles,
} from "./lib/publish-edit.mjs";

// What /publish copies from a documentation reviewer's own pull request (publish-edit.mjs).

test("/publish is the comment's first line; more lines may follow, nothing else counts", () => {
  for (const body of ["/publish", "/publish\n", " /publish ", "/publish\r\nThanks, ready.", "﻿/publish"]) assert.ok(isPublishCommand(body), JSON.stringify(body));
  for (const body of ["", undefined, null, "/publisher", "/publish now", "please /publish", "Ready.\n/publish", "`/publish`", "/Publish"]) assert.ok(!isPublishCommand(body), JSON.stringify(body));
  assert.equal(COMMAND, "/publish");
});

const file = (filename, status = "modified") => ({ filename, status });
const wiki = (name, status) => file(`src/content/docs/wiki/${name}`, status);

test("changes to existing articles are copied, alone or with new images", () => {
  assert.equal(notEditFiles([wiki("wallet.md")]), undefined);
  assert.equal(notEditFiles([wiki("wallet.md"), wiki("zelle.md"), wiki("stablecoin-payment-methods.mdx")]), undefined);
  assert.equal(notEditFiles([wiki("wallet.md"), file("public/media/wiki/new-screen.png", "added"), file("public/media/Seed_words.JPG", "added")]), undefined);
  for (const name of readdirSync("src/content/docs/wiki").slice(0, 50)) assert.ok(isEditedArticle(wiki(name)), `${name} counts as an article`);
});

test("anything else is refused, with the files named", () => {
  const cases = [
    [[], "it changes no existing article"],
    [[file("public/media/wiki/new-screen.png", "added")], "it changes no existing article"],
    [[wiki("new-guide.md", "added")], "it also changes src/content/docs/wiki/new-guide.md (added)"],
    [[wiki("wallet.md", "removed")], "(removed)"],
    [[{ filename: "src/content/docs/wiki/wallet-2.md", previous_filename: "src/content/docs/wiki/wallet.md", status: "renamed" }], "(renamed)"],
    [[wiki("wallet.md"), wiki("sub/page.md")], "src/content/docs/wiki/sub/page.md (modified)"],
    [[wiki("wallet.md"), wiki("Wallet.md")], "Wallet.md"],
    [[wiki("wallet.md"), file("src/data/shared-values.yaml")], "src/data/shared-values.yaml (modified)"],
    [[wiki("wallet.md"), file("src/data/new-articles.json")], "new-articles.json"],
    [[wiki("wallet.md"), file(".github/CODEOWNERS")], ".github/CODEOWNERS"],
    [[wiki("wallet.md"), file(".github/workflows/pages.yml")], "pages.yml"],
    [[wiki("wallet.md"), file("scripts/lib/publish-edit.mjs")], "publish-edit.mjs"],
    [[wiki("wallet.md"), file("public/media/wiki/old.png")], "public/media/wiki/old.png (modified)"],
    [[wiki("wallet.md"), file("public/media/wiki/old.png", "removed")], "(removed)"],
    [[wiki("wallet.md"), file("public/media/wiki/drawing.svg", "added")], "drawing.svg (added)"],
    [[wiki("wallet.md"), file("public/media/../../src/data/x.png", "added")], "public/media/../../src/data/x.png"],
    [[wiki("wallet.md"), file("public/media/.hidden.png", "added")], ".hidden.png"],
    [[wiki("wallet.md"), file("public/robots.txt", "added")], "robots.txt"],
  ];
  for (const [files, words] of cases) {
    const reason = notEditFiles(files);
    assert.ok(reason?.includes(words), `${JSON.stringify(files)}: ${reason}`);
  }
  assert.ok(!isAddedImage(file("public/media/wiki/a.png", "modified")));
});

test("the refusal says what /publish copies and where a new article goes", () => {
  assert.doesNotThrow(() => checkEditFiles([wiki("wallet.md")]));
  assert.throws(() => checkEditFiles([wiki("wallet.md"), file("src/data/shared-values.yaml")]), (error) => {
    assert.ok(error instanceof PublishRefusal);
    assert.match(error.message, /^`\/publish` copies changes to existing articles in `src\/content\/docs\/wiki\/`, and new images in `public\/media\/`, and nothing else; it also changes src\/data\/shared-values\.yaml \(modified\)\. A new article goes through the Publish an article form; other files keep the normal review/);
    return true;
  });
});

test("the bot's commit keeps the title, names the commit it copied and the reviewer as co-author", () => {
  const sha = "c".repeat(40);
  const message = editCommitMessage({ title: "Wallet: link the seed backup article", number: 241, login: "pazza83", id: 12345, sha });
  assert.deepEqual(message, {
    headline: "Wallet: link the seed backup article",
    body: `From #241 by @pazza83, copied from ${sha}.\n\nCo-authored-by: pazza83 <12345+pazza83@users.noreply.github.com>`,
  });
  assert.equal(editCommitMessage({ title: "  Two\nlines  ", number: 1, login: "a", id: 1, sha }).headline, "Two lines");
  assert.equal(copiedFrom(`${message.headline}\n\n${message.body}`), sha, "the merge reads the copied commit back");
  for (const other of [undefined, "", "Merge branch 'main' into publish-patch-pr-241", "copied from c0ffee."]) assert.equal(copiedFrom(other), undefined, String(other));
});

test("the bot's branch falls under the All branches ruleset's *-patch-* exclusion, and gets the label of a changed article", () => {
  assert.match(`${EDIT_BRANCH_PREFIX}241`, /^[^/]*-patch-[^/]*$/);
  assert.equal(EDIT_BRANCH_PREFIX, "publish-patch-pr-");
  assert.equal(EDIT_LABEL, "wording-proposal");
});
