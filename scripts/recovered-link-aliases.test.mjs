import test from "node:test";
import assert from "node:assert/strict";
import { resolveArchivedRedirects } from "./lib/archived-redirects.mjs";
import { buildRecoveredAliasRoutes, recoveredAliases, validateRecoveredAliases } from "./lib/recovered-link-aliases.mjs";
import { buildPublicLegacyRoutes, resolveLegacyDestination } from "./lib/legacy-routes.mjs";
import { loadIntegration } from "./lib/documentation.mjs";

test("target article and any exact fragment must exist", () => {
  validateRecoveredAliases();
  assert.ok(recoveredAliases.every((alias) => alias.evidence));
  assert.throws(() => validateRecoveredAliases([{ name: "TransferWise", target: "/wise/#not-a-section", evidence: "test" }]), /Missing exact alias fragment/);
  assert.throws(() => validateRecoveredAliases([{ name: "TransferWise", target: "/nonexistent/", evidence: "test" }]));
  assert.throws(() => validateRecoveredAliases([{ name: "TransferWise", target: "/wiki/wise/", evidence: "test" }]), /Invalid recovered alias/, "an article's address is /<slug>/");
});

test("legacy alias preserves known original fragments and base", () => {
  const articles = loadIntegration();
  const originals = buildPublicLegacyRoutes(articles);
  const aliases = buildRecoveredAliasRoutes(articles, originals);
  const wise = aliases.find((entry) => entry.path === "TransferWise");
  assert.equal(resolveLegacyDestination({ ...wise, base: "/bisq-docs/" }), "/bisq-docs/wise/");
  assert.equal(resolveLegacyDestination({ ...wise, base: "/bisq-docs/" }, "#Setting_up_a_Wise_Account"), "/bisq-docs/wise/#setting-up-a-wise-account");
  assert.equal(resolveLegacyDestination(wise, "#not-a-known-section"), null);
});

test("archive redirect chains follow exact first-letter case and reject cycles", () => {
  const articles = [{ title: "Final", route: "/final/", headings: [{ anchor: "section", legacy_id: "Section" }] }];
  const make = (source_title, target_title, target_fragment = null) => ({ source_title, target_title, target_fragment, is_pure_redirect: true, has_substantive_trailing_body: false });
  const records = [make("First", "Second"), make("Second", "Final", "Section")];
  const result = resolveArchivedRedirects(articles, records);
  assert.equal(result.resolved.find(x => x.name === "First").target, "/final/#section");
  assert.deepEqual(resolveArchivedRedirects(articles, [make("First", "fINAL")]).unresolved, ["First"]);
  assert.throws(() => resolveArchivedRedirects(articles, [make("First", "Second"), make("Second", "First")]), /redirect cycle/);
  assert.deepEqual(resolveArchivedRedirects(articles, [make("First", "Final", "absent")]).unresolved, ["First"]);
});

test("substantive redirect tails keep their article routes and archived title redirects", () => {
  const articles = loadIntegration();
  const legacy = buildPublicLegacyRoutes(articles);
  const aliases = buildRecoveredAliasRoutes(articles, legacy);
  const bitcointalk = aliases.find((entry) => entry.path === "Bitcointalk_Moderator");
  const china = aliases.find((entry) => entry.path === "在中国运行Bisq_(Running_Bisq_in_China)");
  assert.equal(bitcointalk?.target, "/community-manager/");
  assert.equal(china?.target, "/running-bisq-in-china/");
  assert.ok(articles.some((article) => article.route === "/bitcointalk-moderator/"));
  assert.ok(articles.some((article) => article.route === "/running-bisq-in-china-sstap/"));
});

