import test from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { articleHistoryUrl, articleSourcePath } from "./lib/article-edits.mjs";

// editedSinceRestoration caches the records per process, so each case runs in a fresh one.
const editedIn = async (root, slug) => {
  const { execFileSync } = await import("node:child_process");
  const script = `import { editedSinceRestoration } from ${JSON.stringify(new URL("./lib/article-edits.mjs", import.meta.url).href)}; console.log(editedSinceRestoration(${JSON.stringify(slug)}, ${JSON.stringify(root)}));`;
  return execFileSync(process.execPath, ["--input-type=module", "-e", script], { encoding: "utf8" }).trim() === "true";
};

test("an article counts as edited only when its file differs from the restored one", async () => {
  const root = mkdtempSync(join(tmpdir(), "article-edits-"));
  try {
    for (const path of ["migration/markdown-format.json", "migration/additional-articles.json", articleSourcePath("wallet"), articleSourcePath("bitcointalk-moderator")]) {
      cpSync(path, join(root, path), { recursive: true });
    }
    assert.equal(await editedIn(root, "wallet"), false, "the restored file");
    assert.equal(await editedIn(root, "bitcointalk-moderator"), false, "an additional historical article as restored");
    assert.equal(await editedIn(root, "stablecoin-payment-methods"), false, "a page with no restored record");
    writeFileSync(join(root, articleSourcePath("wallet")), `${readFileSync(articleSourcePath("wallet"), "utf8")}\nChanged.\n`);
    writeFileSync(join(root, articleSourcePath("bitcointalk-moderator")), "Changed.\n");
    assert.equal(await editedIn(root, "wallet"), true);
    assert.equal(await editedIn(root, "bitcointalk-moderator"), true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("the history link lists the changes to the article's file on main", () => {
  assert.equal(articleHistoryUrl("wallet"), "https://github.com/bisq-network/documentation/commits/main/src/content/docs/wiki/wallet.md");
});
