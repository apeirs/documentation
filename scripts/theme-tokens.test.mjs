// The site's colour and type tokens in src/styles/custom.css: bisq.network's neutral dark ground, text
// contrast in both themes, the toolbar colour, the light display weight and the metadata font.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const css = readFileSync("src/styles/custom.css", "utf8");
const config = readFileSync("astro.config.mjs", "utf8");

/** The custom properties of the first `selector { … }` rule in custom.css. */
function tokens(selector) {
  const start = css.indexOf(`${selector} {`);
  assert.notEqual(start, -1, `custom.css has a ${selector} rule`);
  const body = css.slice(start + selector.length + 2, css.indexOf("}", start));
  return Object.fromEntries([...body.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)].map((match) => [match[1], match[2].trim()]));
}
const dark = tokens(":root");
// The light theme overrides some tokens; the rest (accent, on-accent) come from :root.
const light = { ...dark, ...tokens(':root[data-theme="light"]') };

/** A CSS colour (#rgb, #rrggbb or oklch(L C h)) as 8-bit sRGB channels, as a browser paints it. */
function rgb(value) {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value);
  if (hex) {
    const digits = hex[1].length === 3 ? [...hex[1]].map((digit) => digit + digit) : hex[1].match(/../g);
    return digits.map((pair) => parseInt(pair, 16));
  }
  const oklch = /^oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)$/.exec(value);
  assert.ok(oklch, `${value} is #hex or oklch(L C h)`);
  const [L, C, h] = oklch.slice(1).map(Number);
  const a = C * Math.cos((h * Math.PI) / 180);
  const b = C * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const linear = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  return linear.map((channel) => {
    const x = Math.min(1, Math.max(0, channel));
    return Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055));
  });
}
const luminance = (channels) => {
  const [r, g, b] = channels.map((channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** WCAG 2 contrast ratio of two CSS colours. */
const contrast = (one, other) => {
  const [high, low] = [luminance(rgb(one)), luminance(rgb(other))].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
};
const hex = (value) => `#${rgb(value).map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;

test("the dark theme sits on bisq.network's neutral #151515 ground with a neutral grey ramp", () => {
  assert.equal(hex(dark["sl-color-bg"]), "#151515");
  for (const name of ["sl-color-bg", "sl-color-bg-nav", "sl-color-black"]) assert.equal(dark[name], "oklch(0.196 0 0)", name);
  assert.equal(dark["sl-color-bg-sidebar"], "oklch(0.222 0 0)");
  assert.equal(dark["bd-raised"], "oklch(0.239 0 0)");
  assert.equal(dark["sl-color-bg-inline-code"], "oklch(0.269 0 0)");
  assert.equal(dark["sl-color-hairline-light"], "oklch(0.293 0 0)");
  for (const name of ["sl-color-text", "sl-color-white"]) assert.equal(hex(dark[name]), "#f3f3f3", name);
  // Every grey keeps its role and lightness and loses the green tint: chroma 0.
  const greys = ["sl-color-bg", "sl-color-bg-nav", "sl-color-bg-sidebar", "bd-raised", "sl-color-bg-inline-code", "sl-color-hairline-light", "sl-color-hairline", "bd-control-line", "sl-color-white", "sl-color-text", "sl-color-black", ...[1, 2, 3, 4, 5, 6, 7].map((step) => `sl-color-gray-${step}`)];
  for (const name of greys) assert.match(dark[name], /^oklch\([\d.]+ 0 0\)$/, `--${name} is neutral`);
  // Green stays the accent: the fill, its hover and the text on it.
  assert.equal(dark["sl-color-accent"], "#25b135");
  assert.equal(dark["bd-on-accent"], "#0b2310");
});

test("text, links and controls keep their contrast on every surface in both themes", () => {
  for (const [theme, t] of [["dark", dark], ["light", light]]) {
    // Each ink on the surfaces it is used on: --sl-color-gray-6 fills note boxes and the search hint,
    // which hold text, links and gray-2; gray-3 sits on the page, the sidebar, cards and code bars.
    const surfaces = ["sl-color-bg", "sl-color-bg-sidebar", "bd-raised", "sl-color-bg-inline-code"];
    const uses = { "sl-color-text": [...surfaces, "sl-color-gray-6"], "sl-color-gray-2": [...surfaces, "sl-color-gray-6"], "sl-color-text-accent": [...surfaces, "sl-color-gray-6"], "sl-color-gray-3": surfaces };
    for (const [ink, on] of Object.entries(uses)) {
      for (const surface of on) {
        const ratio = contrast(t[ink], t[surface]);
        assert.ok(ratio >= 4.5, `${theme}: --${ink} on --${surface} is ${ratio.toFixed(2)}:1, below 4.5:1`);
      }
    }
    for (const fill of ["sl-color-accent", "bd-accent-hover"]) {
      assert.ok(contrast(t["bd-on-accent"], t[fill]) >= 4.5, `${theme}: --bd-on-accent on --${fill}`);
      assert.ok(contrast("#fff", t[fill]) < 4.5, "white on the accent stays unusable, so --bd-on-accent is the text on it");
    }
    // Field and button borders are a control's boundary (WCAG 1.4.11): at least 3:1 where controls sit.
    for (const surface of ["sl-color-bg", "sl-color-bg-sidebar", "bd-raised"]) {
      const ratio = contrast(t["bd-control-line"], t[surface]);
      assert.ok(ratio >= 3, `${theme}: --bd-control-line on --${surface} is ${ratio.toFixed(2)}:1, below 3:1`);
    }
  }
  assert.ok(contrast(dark["sl-color-text"], dark["sl-color-bg"]) >= 16, "dark text on the ground stays at about 16.5:1");
});

test("the browser toolbar takes each theme's page background", () => {
  for (const [scheme, t] of [["dark", dark], ["light", light]]) {
    const meta = new RegExp(`name: "theme-color", media: "\\(prefers-color-scheme: ${scheme}\\)", content: "(#[0-9a-f]{6})"`).exec(config)?.[1];
    assert.ok(meta, `astro.config.mjs has a ${scheme} theme-color`);
    const off = rgb(meta).map((channel, index) => Math.abs(channel - rgb(t["sl-color-bg"])[index]));
    assert.ok(Math.max(...off) <= 1, `${scheme} theme-color ${meta} is the page background ${hex(t["sl-color-bg"])}`);
  }
  assert.match(config, /prefers-color-scheme: dark\)", content: "#151515"/);
});

test("page titles and section headings are light, metadata is set in IBM Plex Mono", () => {
  const faces = [...css.matchAll(/@font-face \{ font-family: "([^"]+)"; src: url\("\.\.\/assets\/fonts\/([^"]+)"\) format\("woff2"\); font-style: normal; font-weight: (\d+); font-display: swap; \}/g)]
    .map(([, family, file, weight]) => `${family} ${weight} ${file}`);
  assert.deepEqual(faces, [
    "IBM Plex Sans 300 ibm-plex-sans-300.woff2",
    "IBM Plex Sans 400 ibm-plex-sans-regular.woff2",
    "IBM Plex Sans 500 ibm-plex-sans-500.woff2",
    "IBM Plex Sans 600 ibm-plex-sans-600.woff2",
    "IBM Plex Mono 400 ibm-plex-mono-regular.woff2",
  ]);
  for (const face of faces) assert.ok(existsSync(`src/assets/fonts/${face.split(" ").at(-1)}`), face);
  assert.equal((css.match(/@font-face/g) ?? []).length, faces.length, "every @font-face swaps and is listed here");
  assert.ok(existsSync("public/fonts/OFL-IBM-Plex-Mono.txt"), "Plex Mono ships with its licence");
  assert.match(readFileSync("public/fonts/OFL-IBM-Plex-Mono.txt", "utf8"), /SIL Open Font License, Version 1\.1/);
  // No font is preloaded: the metadata font is small text and may arrive after the first paint.
  assert.doesNotMatch(config, /rel: "preload"/);

  assert.match(css, /^h1 \{ letter-spacing: 0\.01em; font-weight: 300; \}$/m, "titles: 300 with +0.01em");
  assert.match(css, /^h1 \{ font-size: var\(--sl-text-h1\); font-weight: 300; \}$/m);
  assert.match(css, /^\.sl-markdown-content h2 \{ font-weight: 300; \}$/m, "section headings: 300");
  assert.match(css, /^\.wiki-recovered-article \.sl-heading-wrapper\.level-h2 \{ font-weight: 300; \}$/m, "the article h2 wrapper keeps the heading's weight");
  assert.match(css, /^\.sl-markdown-content :is\(h3, h4\) \{ font-weight: 600; \}$/m, "h3 and h4 stay 600");
  assert.doesNotMatch(css, /letter-spacing: -0\.02em/);

  assert.equal(dark["bd-font-meta"], '"IBM Plex Mono", var(--sl-font-system-mono)');
  assert.equal(dark["sl-font-mono"], "var(--sl-font-system-mono)", "code keeps the system monospace");
  // Metadata keeps the sizes it had, so the font adds no size to the type scale.
  const meta = /^:is\(([^)]*(?:\([^)]*\)[^)]*)*)\) \{ font-family: var\(--bd-font-meta\); \}$/m.exec(css)?.[1];
  assert.ok(meta, "one rule lists the metadata set in Plex Mono");
  for (const selector of [".home-topic-count", "[data-group-count]", "[data-filter-count]", ".bd-count", ".about-check-date"]) assert.ok(meta.includes(selector), selector);
  assert.doesNotMatch(meta, /code|pre|kbd/, "code is not metadata");
  assert.match(css, /^\.revision-stamp \{ font-family: var\(--bd-font-meta\);/m);
});

test("green fills mark the primary action and the reader's place, not product labels", () => {
  const chip = /^\.docs-chip\.product \{([^}]*)\}$/m.exec(css)?.[1];
  assert.ok(chip, "custom.css styles the product chip");
  assert.doesNotMatch(chip, /accent/, "a product label is not filled green");
  for (const primary of [/^a\.sl-link-button\.primary \{\n  background: var\(--sl-color-accent\);/m, /^\.sidebar-content a\[aria-current="page"\] \{[^}]*background: var\(--sl-color-accent-low\);/m]) assert.match(css, primary);
});
