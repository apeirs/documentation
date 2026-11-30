import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import supplement from "../recovery-evidence/supplemental-media.json" with { type: "json" };
import articles from "../migration/articles.json" with { type: "json" };
import { articleImages } from "./lib/supplemental-media.mjs";

test("supplemental originals match their hashes and preserve baseline bytes", () => {
  assert.equal(supplement.items.length, 26);
  for (const item of [...supplement.items, ...supplement.linked_resources]) {
    const bytes = readFileSync(`public${item.asset_path}`);
    assert.equal(createHash("sha256").update(bytes).digest("hex"), item.sha256);
  }
});

test("articles show the full-size files in place of the thumbnails and gaps, keeping figure IDs", () => {
  for (const slug of ["account-limits", "failed-trades-reimbursement-of-trade-fees-and-miner-fees", "automatic-backup"]) {
    const article = articles.items.find((item) => item.slug === slug);
    const file = readFileSync(`src/content/docs/wiki/${slug}.md`, "utf8");
    const replaced = articleImages(article.image_occurrences).filter((image) => supplement.items.some((item) => item.canonical_filename === image.canonical_filename));
    assert.ok(replaced.length, slug);
    for (const image of replaced) {
      const figure = file.match(new RegExp(`<figure[^>]*id="${image.element_id}"[^>]*>[\\s\\S]*?<\\/figure>`))?.[0];
      assert.ok(figure?.includes(`../../${image.asset_path}`), `${slug} ${image.element_id}`);
      assert.ok(figure.includes("<img"));
      assert.equal(image.status, "original");
    }
    if (slug.startsWith("failed-trades")) assert.ok(file.includes("This shows where you can find your miner fees on a blockchain explorer such as mempool.space"));
  }
});
