import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { containsFlip, containsGsap, dynamicImports, firstLoadScripts, laterScripts, pageScripts, staticImports } from "./lib/first-load-scripts.mjs";

const css = readFileSync("src/styles/custom.css", "utf8");
const motionFile = "src/scripts/motion.ts";
const motion = readFileSync(motionFile, "utf8");
const files = (dir) => readdirSync(dir).flatMap((name) => {
  const path = join(dir, name);
  return statSync(path).isDirectory() ? files(path) : [path];
});
const numbers = (list) => list.split(",").map(Number);

/** The --bd-ease-* curves and --bd-dur-* durations (ms) in custom.css's first :root rule. */
function cssTokens() {
  const start = css.indexOf(":root {");
  const root = css.slice(start, css.indexOf("}", start));
  const ease = Object.fromEntries([...root.matchAll(/--bd-ease-([a-z]+):\s*cubic-bezier\(([^)]*)\);/g)].map(([, name, list]) => [name, numbers(list)]));
  const dur = Object.fromEntries([...root.matchAll(/--bd-dur-([a-z]+):\s*(\d+)ms;/g)].map(([, name, ms]) => [name, Number(ms)]));
  return { ease, dur };
}

/** `ease` and `dur` as motion.ts writes them, read from its text (so the test runs on any Node version). */
function motionConstants() {
  const block = (name) => motion.match(new RegExp(`export const ${name} = \\{([\\s\\S]*?)\\};`))?.[1] ?? "";
  const ease = Object.fromEntries([...block("ease").matchAll(/(\w+): cubicBezier\(([^)]*)\)/g)].map(([, name, list]) => [name, numbers(list)]));
  const dur = Object.fromEntries([...block("dur").matchAll(/(\w+): ([\d.]+)/g)].map(([, name, seconds]) => [name, Math.round(Number(seconds) * 1000)]));
  return { ease, dur };
}

/** A point on a CSS cubic-bezier(x1, y1, x2, y2) curve at parameter s. */
const bezierAt = ([x1, y1, x2, y2], s) => {
  const at = (a, b) => 3 * (1 - s) * (1 - s) * s * a + 3 * (1 - s) * s * s * b + s * s * s;
  return { x: at(x1, x2), y: at(y1, y2) };
};

test("motion.ts has the CSS motion tokens: the same curves and durations", () => {
  const tokens = cssTokens();
  assert.deepEqual(Object.keys(tokens.ease).sort(), ["enter", "exit", "standard"]);
  assert.deepEqual(tokens.ease.exit, [0.3, 0, 0.8, 0.15], "--bd-ease-exit");
  assert.deepEqual(Object.keys(tokens.dur).sort(), ["base", "fast", "slow"]);
  assert.deepEqual(motionConstants(), tokens, "ease and dur in src/scripts/motion.ts (seconds there, ms here) equal custom.css");
});

// npm test passes --experimental-strip-types, so Node 22.12 to 22.17 import TypeScript too (later versions do by default).
test("motion.ts's eases follow the CSS curves, and its loaders fetch GSAP once", async () => {
  const { cubicBezier, dur, ease, loadFlip, loadGsap, reducedMotion } = await import(`../${motionFile}`);
  const tokens = cssTokens();
  for (const [name, points] of Object.entries(tokens.ease)) {
    assert.equal(ease[name](0), 0);
    assert.equal(ease[name](1), 1);
    for (let s = 0.05; s < 1; s += 0.05) {
      const { x, y } = bezierAt(points, s);
      assert.ok(Math.abs(ease[name](x) - y) < 1e-5, `ease.${name} at ${x.toFixed(3)}: ${ease[name](x)}, CSS ${y}`);
    }
  }
  assert.equal(cubicBezier(0, 0, 1, 1)(0.3).toFixed(6), "0.300000", "a straight curve is linear");
  for (const [name, ms] of Object.entries(tokens.dur)) assert.equal(Math.round(dur[name] * 1000), ms);

  const media = [];
  globalThis.matchMedia = (query) => { media.push(query); return { matches: media.length > 1 }; };
  try {
    assert.equal(reducedMotion(), false);
    assert.equal(reducedMotion(), true, "read again on every call");
    assert.deepEqual(media, ["(prefers-reduced-motion: reduce)", "(prefers-reduced-motion: reduce)"]);
  } finally { delete globalThis.matchMedia; }

  assert.equal(loadGsap(), loadGsap(), "one fetch, shared");
  const gsap = await loadGsap();
  assert.equal(gsap.version, "3.15.1");
  const tween = gsap.to({ x: 0 }, { x: 1, duration: dur.base, ease: ease.enter, paused: true });
  tween.progress(0.5);
  assert.ok(Math.abs(tween.targets()[0].x - ease.enter(0.5)) < 1e-5, "GSAP takes the eases as they are");
  assert.equal(loadFlip(), loadFlip());
  const loaded = await loadFlip();
  assert.equal(loaded.gsap, gsap);
  assert.equal(typeof loaded.Flip.getState, "function");
  assert.equal(typeof loaded.Flip.from, "function");
});

test("GSAP comes only through motion.ts, when called, and only its core and Flip", () => {
  const packageJson = JSON.parse(readFileSync("package.json", "utf8"));
  assert.equal(packageJson.dependencies.gsap, "3.15.1", "an exact version, like the other dependencies");
  const used = new Set();
  for (const file of files("src").filter((name) => /\.(?:astro|[cm]?[jt]sx?)$/.test(name))) {
    const code = readFileSync(file, "utf8");
    // Type positions (`import type`, `typeof import("gsap")`) load nothing.
    const staticGsap = [...code.matchAll(/(?:^|[\s;}])(?:import(?:\s*|\s+(?!type\s)[^;'"`]*?\bfrom\s*)|export\s+(?!type\s)[^;'"`]*?\bfrom\s*)["'](gsap(?:\/[^"']*)?)["']/g)];
    assert.deepEqual(staticGsap.map((match) => match[1]), [], `${file} imports GSAP statically, so it would load with the page`);
    for (const [, specifier] of code.matchAll(/(?<!typeof\s)\bimport\(\s*["'](gsap(?:\/[^"']*)?)["']\s*\)/g)) {
      assert.equal(file, motionFile, `${file} loads ${specifier} itself; use loadGsap() or loadFlip() from ${motionFile}`);
      used.add(specifier);
    }
  }
  // Not used on the site: ScrollTrigger, SplitText, Observer, CustomEase. A new plugin is a deliberate change here.
  assert.deepEqual([...used].sort(), ["gsap", "gsap/Flip"]);
});

test("a page's first load follows static imports, not import()", () => {
  assert.deepEqual(staticImports('import{t as e}from"./a.js";import"./b.js";export*from"./c.js";export{x as y}from\'./d.js\';import f,{g}from"./e.js";'
    + 'const l=()=>import(`./lazy.js`);import("./lazy2.js");new URL(import.meta.url);var s="import";'), ["./a.js", "./b.js", "./c.js", "./d.js", "./e.js"]);
  const html = '<head><link rel="modulepreload" href="/_astro/pre.js"><script type="module" src="/_astro/page.js"></script>'
    + '<script type="application/json" id="legacy-destination">{"x":"import\\"./no.js\\""}</script><script>var a=1</script>'
    + '<script type="module">import"/_astro/inline.js";addEventListener("click",()=>import("/_astro/later.js"))</script></head>';
  assert.deepEqual(pageScripts(html), {
    files: [{ src: "/_astro/page.js", module: true }, { src: "/_astro/pre.js", module: true }],
    inline: [{ code: "var a=1", module: false }, { code: 'import"/_astro/inline.js";addEventListener("click",()=>import("/_astro/later.js"))', module: true }],
  });

  const built = {
    "/_astro/page.js": 'import{t}from"./shared.js";document.onclick=()=>import("./motion.js").then((m)=>m.loadFlip());',
    "/_astro/pre.js": "",
    "/_astro/inline.js": 'import"./shared.js";',
    "/_astro/shared.js": "export const t=1;",
    "/_astro/motion.js": 'export const loadFlip=()=>Promise.all([import("./gsap.js"),import("./Flip.js")]);',
    "/_astro/later.js": 'import"./gsap.js";',
    "/_astro/gsap.js": readFileSync("node_modules/gsap/dist/gsap.min.js", "utf8"),
    "/_astro/Flip.js": readFileSync("node_modules/gsap/dist/Flip.min.js", "utf8"),
  };
  const walk = (files) => firstLoadScripts((url) => files[new URL(url).pathname] ?? null);
  const loaded = walk(built)(html, "https://local.invalid/guide/");
  assert.deepEqual(loaded.map(({ url }) => url.replace("https://local.invalid", "")),
    ["/guide/#inline-script-1", "/guide/#inline-script-2", "/_astro/inline.js", "/_astro/page.js", "/_astro/pre.js", "/_astro/shared.js"]);
  assert.ok(loaded.every(({ code }) => code !== null && !containsGsap(code)), "GSAP stays behind import()");

  const eager = walk({ ...built, "/_astro/shared.js": 'import"./motion.js";import{gsap}from"./gsap.js";export const t=gsap;' })(html, "https://local.invalid/guide/");
  assert.deepEqual(eager.filter(({ code }) => code && containsGsap(code)).map(({ url }) => new URL(url).pathname), ["/_astro/gsap.js"]);
  assert.equal(walk({})(html, "https://local.invalid/guide/").find(({ url }) => url.endsWith("/page.js")).code, null, "a missing file shows as null");
});

test("what a page can fetch later: its import() calls, followed to the end", () => {
  assert.deepEqual(dynamicImports('a=()=>import(`./gsap.js`);b=import("./Flip.js");c=import(\'/x.js\');d=import(name);e="import(\\"./no.js\\")";import"./static.js";'), ["./gsap.js", "./Flip.js", "/x.js"]);
  const built = {
    "/_astro/hub.js": 'import{t}from"./search.js";onclick=()=>t(()=>import(`./motion.js`));',
    "/_astro/search.js": 'export const t=(f)=>f();onfocus=()=>import("./results.js");',
    "/_astro/results.js": 'import{t}from"./search.js";',
    "/_astro/motion.js": 'import"./ease.js";export const loadFlip=()=>Promise.all([import("./gsap.js"),import("./Flip.js")]);',
    "/_astro/ease.js": "",
    "/_astro/gsap.js": readFileSync("node_modules/gsap/dist/gsap.min.js", "utf8"),
    "/_astro/Flip.js": readFileSync("node_modules/gsap/dist/Flip.min.js", "utf8"),
  };
  const read = (url) => built[new URL(url).pathname] ?? null;
  const html = '<script type="module" src="/_astro/hub.js"></script>';
  const later = laterScripts(read)(firstLoadScripts(read)(html, "https://local.invalid/browse/"));
  assert.deepEqual(later.map(({ url }) => new URL(url).pathname), ["/_astro/motion.js", "/_astro/results.js", "/_astro/ease.js", "/_astro/gsap.js", "/_astro/Flip.js"]);
  assert.deepEqual(later.filter(({ code }) => containsFlip(code)).map(({ url }) => new URL(url).pathname), ["/_astro/Flip.js"], "only the Flip file is Flip");
  for (const file of ["Flip.js", "dist/Flip.min.js"]) assert.ok(containsFlip(readFileSync(`node_modules/gsap/${file}`, "utf8")), file);
  for (const file of ["gsap-core.js", "CSSPlugin.js", "dist/gsap.min.js"]) assert.equal(containsFlip(readFileSync(`node_modules/gsap/${file}`, "utf8")), false, file);
});

test("the GSAP check knows GSAP, minified or not, and motion.ts is not GSAP", () => {
  for (const file of ["gsap-core.js", "CSSPlugin.js", "Flip.js", "dist/gsap.min.js", "dist/Flip.min.js"]) {
    assert.ok(containsGsap(readFileSync(`node_modules/gsap/${file}`, "utf8")), file);
  }
  assert.equal(containsGsap(motion), false, "importing motion.ts doesn't bring GSAP with it");
});
