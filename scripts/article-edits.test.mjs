import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { articleHistoryUrl, articleSourcePath } from "./lib/article-edits.mjs";

const sha256 = (text) => createHash("sha256").update(text).digest("hex");
const library = new URL("./lib/article-edits.mjs", import.meta.url).href;

// editedSinceRestoration keeps the records for the whole process, so each case runs in a fresh one.
const editedIn = (root, slug) => execFileSync(process.execPath, ["--input-type=module", "-e",
  `import { editedSinceRestoration } from ${JSON.stringify(library)}; console.log(editedSinceRestoration(${JSON.stringify(slug)}, ${JSON.stringify(root)}));`,
], { encoding: "utf8" }).trim() === "true";

// A repository of its own: restored records and articles made up here, so edits to the real articles never affect the test.
function repository(files) {
  const root = mkdtempSync(join(tmpdir(), "article-edits-"));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

test("an article counts as edited only when its file differs from the restored one", () => {
  const restored = "---\ntitle: \"Wallet\"\n---\n\nRestored text.\n";
  const historical = "---\ntitle: \"Moderator\"\n---\n\nHistorical text.\n";
  const records = {
    "migration/markdown-format.json": JSON.stringify({ schema_version: 1, items: [{ slug: "wallet", html_file_sha256: sha256("html"), markdown_file_sha256: sha256(restored) }] }),
    "migration/additional-articles.json": JSON.stringify({ items: [{ slug: "moderator", output_sha256: sha256(historical) }] }),
  };
  const unchanged = repository({ ...records, [articleSourcePath("wallet")]: restored, [articleSourcePath("moderator")]: historical, [articleSourcePath("new-article")]: "New.\n" });
  const changed = repository({ ...records, [articleSourcePath("wallet")]: `${restored}Changed.\n`, [articleSourcePath("moderator")]: "Changed.\n" });
  try {
    assert.equal(editedIn(unchanged, "wallet"), false, "a restored article as restored");
    assert.equal(editedIn(unchanged, "moderator"), false, "an additional historical article as restored");
    assert.equal(editedIn(unchanged, "new-article"), false, "a page with no restored record");
    assert.equal(editedIn(changed, "wallet"), true);
    assert.equal(editedIn(changed, "moderator"), true);
  } finally {
    rmSync(unchanged, { recursive: true, force: true });
    rmSync(changed, { recursive: true, force: true });
  }
});

test("the history link lists the changes to the article's file on main", () => {
  assert.equal(articleHistoryUrl("wallet"), "https://github.com/bisq-network/documentation/commits/main/src/content/docs/wiki/wallet.md");
});
