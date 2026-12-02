// The site's colour tokens in src/styles/custom.css: bisq.network's neutral dark ground, text contrast in
// both themes and the toolbar colour.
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
