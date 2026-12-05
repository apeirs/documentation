import { readFileSync } from "node:fs";
import { readFile, readdir, stat } from "node:fs/promises";
import { join, resolve, sep } from "node:path";
import { collectGuides, loadIntegration, newArticles } from "./lib/documentation.mjs";
import { containsFlip, containsGsap, firstLoadScripts, laterScripts } from "./lib/first-load-scripts.mjs";
import { validateRecoveredAliases } from "./lib/recovered-link-aliases.mjs";
import { oldAddresses } from "./lib/old-addresses.mjs";

const root = resolve(process.env.DOCS_DIST || "dist");
const base = `/${(process.env.DOCS_BASE || "/").replace(/^\/+|\/+$/g, "")}`.replace(/^\/$/, "");
const failures = [];
const files = [];
async function walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) await walk(path);
    else if (path.endsWith(".html")) files.push(path);
  }
}
await walk(root);
const documents = new Map();
for (const file of files) documents.set(file, await readFile(file, "utf8"));
const fileForRoute = (route) => join(root, decodeURIComponent(new URL(route, "https://local.invalid").pathname).slice(1), "index.html");
async function documentForRoute(route) {
  const file = fileForRoute(route);
  try { return documents.get(file) ?? await readFile(file, "utf8"); }
  catch { return null; }
}
function decodeAttribute(value) {
  return value.replace(/&#(x[0-9a-f]+|[0-9]+);/gi, (_, n) => String.fromCodePoint(n[0].toLowerCase() === "x" ? parseInt(n.slice(1), 16) : Number(n)))
    .replaceAll("&quot;", '"').replaceAll("&apos;", "'").replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&");
}
function idsFrom(html) {
  return [...html.matchAll(/<[a-z][^>]*>/gi)].flatMap((tag) => {
    const id = tag[0].match(/\sid=["']([^"']+)["']/);
    return id ? [decodeAttribute(id[1])] : [];
  });
}
for (const [file, html] of documents) {
  const ids = idsFrom(html);
  if (new Set(ids).size !== ids.length) failures.push(`${file}: duplicate element ID`);
  if ([...html.matchAll(/<h1(?:\s|>)/gi)].length !== 1) failures.push(`${file}: expected one page H1`);
  for (const match of html.matchAll(/\b(?:href|src)=(["'])(.*?)\1/g)) {
    const href = decodeAttribute(match[2]);
    if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(href)) continue;
    const url = new URL(href, `https://local.invalid${base}/${file.slice(root.length + 1).replace(/index\.html$/, "")}`);
    if (base && !(url.pathname === base || url.pathname.startsWith(`${base}/`))) {
      failures.push(`${file}: link outside configured base: ${href}`); continue;
    }
    const path = decodeURIComponent(url.pathname.slice(base.length));
    let target = resolve(root, `.${path}`);
    if (!(target === root || target.startsWith(root + sep))) { failures.push(`${file}: invalid path ${href}`); continue; }
    try { if ((await stat(target)).isDirectory()) target = join(target, "index.html"); }
    catch { failures.push(`${file}: missing ${href}`); continue; }
    if (url.hash) {
      try {
        const targetHtml = documents.get(target) ?? await readFile(target, "utf8");
        const id = decodeURIComponent(url.hash.slice(1));
        if (!idsFrom(targetHtml).includes(id)) failures.push(`${file}: missing fragment ${href}`);
      } catch { failures.push(`${file}: missing ${href}`); }
    }
  }
}
// GSAP loads only when a reader acts (loadGsap() and loadFlip() in src/scripts/motion.ts): no page
// may run it, or fetch it through a static import, on load. Its Flip plugin is for the payment
// methods filter: only pages with that filter may fetch it, later.
const readScript = (url) => {
  const { pathname } = new URL(url);
  const target = resolve(root, `.${decodeURIComponent(pathname.slice(base.length))}`);
  if (!pathname.startsWith(`${base}/`) || !target.startsWith(root + sep)) return null;
  try { return readFileSync(target, "utf8"); } catch { return null; }
};
const scriptOnLoad = firstLoadScripts(readScript);
const scriptLater = laterScripts(readScript);
const scriptProblems = new Map();
let pagesWithScripts = 0;
for (const [file, html] of documents) {
  const page = file.slice(root.length + 1).split(sep).join("/");
  const scripts = scriptOnLoad(html, `https://local.invalid${base}/${page.replace(/index\.html$/, "")}`);
  if (scripts.length) pagesWithScripts += 1;
  for (const { url, code } of scripts) {
    const name = new URL(url).pathname + new URL(url).hash;
    const problem = code === null ? `loads ${name}, which is not in the build`
      : containsGsap(code) ? `loads GSAP up front in ${name}; get it with loadGsap() or loadFlip() from src/scripts/motion.ts when the reader acts` : null;
    if (problem) scriptProblems.set(problem, [...scriptProblems.get(problem) ?? [], page]);
  }
  const flip = scriptLater(scripts).some(({ code }) => code !== null && containsFlip(code));
  const filter = /\sdata-pm-hub[\s>=]/.test(html);
  const problem = flip && !filter ? "can fetch GSAP's Flip, which only the payment methods filter uses"
    : filter && !flip ? "has the payment methods filter, but its scripts no longer fetch GSAP's Flip" : null;
  if (problem) scriptProblems.set(problem, [...scriptProblems.get(problem) ?? [], page]);
}
for (const [problem, pages] of scriptProblems) failures.push(`${pages.length} page(s), such as ${pages[0]}: ${problem}`);
if (!pagesWithScripts) failures.push("no page loads any script, so the check for GSAP on load saw nothing");
const migration = loadIntegration();
const guides = collectGuides();
const searchable = new Set(["index.html", ...guides.map((guide) => `${guide.route.slice(1)}index.html`)]);
for (const [file, html] of documents) {
  const path = file.slice(root.length + 1).split(sep).join("/");
  const indexed = /<main\b[^>]*\bdata-pagefind-body(?:\s|=|>)/i.test(html);
  if (indexed !== searchable.has(path)) failures.push(`unexpected search scope for ${path}`);
}
for (const path of searchable) if (!documents.has(join(root, path))) failures.push(`missing searchable page ${path}`);
const count = Object.values(JSON.parse(await readFile(join(root, "pagefind/pagefind-entry.json"), "utf8")).languages || {}).reduce((n, language) => n + language.page_count, 0);
if (count !== searchable.size) failures.push(`search index contains ${count} pages; expected ${searchable.size}`);
for (const article of migration) {
  const html = await documentForRoute(article.target);
  const fragment = article.target.split("#")[1];
  if (!html || (fragment && !idsFrom(html).includes(fragment))) failures.push(`invalid integrated destination for ${article.title}: ${article.target}`);
  if (html && !/<main\b[^>]*\bdata-pagefind-body(?:\s|=|>)/i.test(html)) failures.push(`destination not searchable: ${article.title}`);
}
// The home title's words are spans (src/components/PageTitle.astro); the heading keeps the id
// "_top" and reads as the page's title. No other page splits its title.
const homeFile = join(root, "index.html");
const homeTitle = documents.get(homeFile)?.match(/<h1\b([^>]*)>([\s\S]*?)<\/h1>/i);
const tabTitle = documents.get(homeFile)?.match(/<title>([^<]*) \| Bisq documentation<\/title>/)?.[1];
if (!homeTitle || !/\sid="_top"/.test(homeTitle[1]) || !/<span class="bd-word" style="--i:0">/.test(homeTitle[2]) || decodeAttribute(homeTitle[2].replace(/<[^>]*>/g, "")) !== decodeAttribute(tabTitle ?? "")) failures.push("home page: the title is not its words in spans under id _top, reading as the page title");
for (const [file, html] of documents) if (file !== homeFile && html.includes('class="bd-word"')) failures.push(`${file}: splits its title into words`);
validateRecoveredAliases();
// Every old address has its page (scripts/lib/old-addresses.mjs): a folder, or a file (Zelle.html)
// where the address differs from an article's only in letter case.
const legacy = oldAddresses({ articles: migration, published: [...migration, ...newArticles] });
for (const route of legacy) {
  const html = route.file
    ? await readFile(join(root, `${route.path}.html`), "utf8").catch(() => null)
    : await documentForRoute(`/${route.path}/`);
  if (!html || !html.includes('id="legacy-destination"') || !html.includes("data-pagefind-ignore")) failures.push(`missing compatibility route: ${route.path}`);
  if (html) {
    const json = html.match(/<script[^>]*id="legacy-destination"[^>]*>([\s\S]*?)<\/script>/)?.[1];
    try {
      const config = JSON.parse(json);
      if (config.target !== route.target || config.base !== base || config.autoRedirect !== (route.autoRedirect ?? true) || Boolean(config.keepHash) !== Boolean(route.keepHash)) failures.push(`wrong compatibility destination: ${route.path}`);
      for (const target of new Set([route.target, ...Object.values(config.fragments), ...(route.choices || []).map((choice) => choice.target), ...(route.fragmentChoices || []).flatMap((section) => section.targets.map((choice) => choice.target))])) {
        const content = await documentForRoute(target);
        const fragment = target.split("#")[1];
        if (!content || (fragment && !idsFrom(content).includes(fragment))) failures.push(`invalid legacy fragment destination ${route.path}: ${target}`);
      }
    } catch { failures.push(`invalid compatibility data: ${route.path}`); }
  }
}
if (failures.length) { console.error([...new Set(failures)].join("\n")); process.exitCode = 1; }
else console.log(`Checked ${documents.size} HTML pages, ${guides.length} searchable articles, ${legacy.length} old addresses, links and fragments, and that no page loads GSAP up front and only the payment methods filter fetches its Flip plugin.`);
