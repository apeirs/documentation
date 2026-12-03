import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { gzipSync } from "node:zlib";
import { sections } from "./lib/documentation.mjs";
import { inlineDrawing } from "../src/drawings/drawing.mjs";

// The line drawings in src/drawings/ and the contract a redraw keeps (src/drawings/drawing.mjs).
const dir = "src/drawings";
const read = (name) => readFileSync(`${dir}/${name}.svg`, "utf8");
const names = readdirSync(dir).filter((file) => file.endsWith(".svg")).map((file) => file.slice(0, -4)).sort();
const topics = sections.map((section) => `topic-${section.directory}`);
const hero = "hero-network";

// The files are flat: one tag per element, attributes in double quotes.
const attributes = (text) => Object.fromEntries([...text.matchAll(/([\w:-]+)="([^"]*)"/g)].map(([, name, value]) => [name, value]));
const parse = (source) => {
  const [root, ...parts] = [...source.replace(/<!--[\s\S]*?-->/g, "").matchAll(/<([A-Za-z]+)\b([^>]*?)\/?>/g)]
    .map(([, tag, text]) => ({ tag, attrs: attributes(text) }));
  return { root, parts: parts.map((part) => ({ ...part, classes: (part.attrs.class ?? "").split(/\s+/).filter(Boolean) })) };
};
const stagger = (parts, className) => parts.filter((part) => part.classes.includes(className)).map((part) => part.attrs.style);
const inOrder = (count) => Array.from({ length: count }, (_, index) => `--i:${index}`);

test("every home topic has a drawing, and every drawing is a topic's or the hero's", () => {
  assert.equal(topics.length, 10);
  assert.deepEqual(names, [...topics, hero].sort());
});

test("each topic drawing is at most 3 KB, and the hero at most 3 KB gzipped", () => {
  for (const name of topics) {
    const bytes = Buffer.byteLength(read(name));
    assert.ok(bytes <= 3072, `${name}.svg is ${bytes} bytes`);
  }
  // The hero (placed with the home page's hero) is 6.3 KB as a file; this is what a page carries.
  const gzipped = gzipSync(read(hero)).length;
  assert.ok(gzipped <= 3072, `${hero}.svg is ${gzipped} bytes gzipped`);
});

test("the drawings keep the classes, grid and line contract a redraw keeps", () => {
  for (const name of names) {
    const source = read(name);
    const { root, parts } = parse(source);
    assert.equal(root.tag, "svg", `${name}: one <svg> root`);
    assert.ok(root.attrs.class.split(" ").includes("bd-ill"), `${name}: root class bd-ill`);
    assert.equal(root.attrs["aria-hidden"], "true", `${name} is decorative`);
    const size = name === hero ? [500, 440] : [96, 96];
    assert.equal(root.attrs.viewBox, `0 0 ${size.join(" ")}`, `${name}: grid`);
    assert.deepEqual([root.attrs.width, root.attrs.height], size.map(String), `${name}: intrinsic size, so it takes its room before CSS`);
    // Inline in a page: no title or label (decorative), no ids (they would repeat), nothing active.
    assert.doesNotMatch(source, /<(?:title|desc|script|style|image|foreignObject|use|a)\b|\s(?:id|href|xlink:href|on\w+)=/i, `${name}: plain drawing`);
    for (const part of parts) {
      const where = `${name}: <${part.tag} class="${part.attrs.class ?? ""}">`;
      // Every part is coloured by a class, so both themes reach it.
      assert.ok(part.classes.some((item) => ["bd-ill-shape", "bd-ill-line", "bd-ill-dot", "bd-net-ring"].includes(item)), `${where} has a drawing class`);
      // Presentation attributes give the dark look when the file is used as <img>.
      if (part.classes.includes("bd-ill-shape")) assert.deepEqual([part.attrs.fill, part.attrs.stroke], ["#0a0a0a", "#25b135"], where);
      if (part.classes.includes("bd-ill-dot")) assert.equal(part.attrs.fill, "#25b135", where);
      if (part.classes.includes("bd-ill-line")) {
        assert.deepEqual([part.attrs.fill, part.attrs.stroke], ["none", "#25b135"], where);
        assert.equal(part.attrs.pathLength, "1", `${where}: one dash covers it`);
      }
    }
    // Each animated set staggers by --i, in file order from 0.
    const sets = name === hero ? ["bd-net-meridian", "bd-net-link", "bd-net-node"] : ["bd-ill-line"];
    for (const set of sets) {
      const values = stagger(parts, set);
      assert.deepEqual(values, inOrder(values.length), `${name}: --i of .${set}`);
    }
  }
  // The hero draws its sphere, meridians and links, then shows the nodes, the ring and "your node".
  const { parts } = parse(read(hero));
  for (const set of ["bd-net-sphere", "bd-net-meridian", "bd-net-link", "bd-net-node", "bd-net-ring", "bd-net-you"]) {
    assert.ok(parts.some((part) => part.classes.includes(set)), `the hero has .${set}`);
  }
  for (const part of parts.filter((item) => item.classes.some((set) => ["bd-net-sphere", "bd-net-meridian", "bd-net-link"].includes(set)))) {
    assert.equal(part.attrs.pathLength, "1", `hero <${part.tag} class="${part.attrs.class}"> draws`);
  }
});

test("a drawing goes into a page decorative, without comments, with the classes asked for", () => {
  const svg = inlineDrawing(read("topic-wallet"), { className: "home-topic-drawing" });
  assert.match(svg, /^<svg [^>]*class="bd-ill bd-ill-wallet home-topic-drawing"/);
  assert.equal(svg.match(/aria-hidden="true"/g).length, 1);
  assert.doesNotMatch(svg, /<!--|>\s+</);
  assert.ok(svg.endsWith("</svg>"));
  // Without a class to add, the file's own classes stay as they are.
  assert.match(inlineDrawing(read("topic-dao")), /^<svg [^>]*class="bd-ill bd-ill-dao"[^>]* aria-hidden="true" focusable="false">/);
  // A redraw that names itself is still decorative here: the topic's name is the link's text.
  const named = inlineDrawing('<svg viewBox="0 0 96 96" role="img" aria-label="A wallet"><title>Wallet</title><path class="bd-ill-line" d="M0 0"/></svg>', { className: "x" });
  assert.equal(named, '<svg class="x" viewBox="0 0 96 96" aria-hidden="true" focusable="false"><path class="bd-ill-line" d="M0 0"/></svg>');
  assert.throws(() => inlineDrawing("<p>not a drawing</p>"), /starts with its <svg> element/);
});

test("the drawings are themed: dark silhouette and accent line, white paper and the light accent", () => {
  const css = readFileSync("src/styles/drawings.css", "utf8");
  const block = (selector) => css.match(new RegExp(`^${selector.replace(/[[\]]/g, "\\$&")} \\{([^}]*)\\}`, "m"))?.[1] ?? "";
  assert.match(block(":root"), /--bd-ill-fill: #0a0a0a;[\s\S]*--bd-ill-line: #25b135;/);
  assert.match(block(':root[data-theme="light"]'), /--bd-ill-fill: #fff;[\s\S]*--bd-ill-line: #147628;/);
  assert.match(css, /\.bd-ill \.bd-ill-shape \{ fill: var\(--bd-ill-fill\); stroke: var\(--bd-ill-line\); \}/);
  assert.match(readFileSync("src/components/Drawing.astro", "utf8"), /import "\.\.\/styles\/drawings\.css";/);
});
