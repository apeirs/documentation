// The site's colour and type tokens in src/styles/custom.css: bisq.network's neutral dark ground, the light
// palette, the shared focus, hover and shadow tokens, text contrast in both themes, the toolbar colour, the
// type scale, the light display weight and the metadata font.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";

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
    assert.equal(meta, hex(t["sl-color-bg"]), `${scheme} theme-color is the page background`);
  }
  assert.match(config, /prefers-color-scheme: dark\)", content: "#151515"/);
  assert.match(config, /prefers-color-scheme: light\)", content: "#fbfdfb"/);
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
  for (const selector of [".home-topic-count", "[data-group-count]", "[data-filter-count]", ".bd-count", ".about-change-date", ".about-change-who"]) assert.ok(meta.includes(selector), selector);
  assert.doesNotMatch(meta, /code|pre|kbd/, "code is not metadata");
  assert.match(css, /^\.revision-stamp \{ font-family: var\(--bd-font-meta\);/m);
});

test("green fills mark the primary action and the reader's place, not product labels", () => {
  const chip = /^\.docs-chip\.product \{([^}]*)\}$/m.exec(css)?.[1];
  assert.ok(chip, "custom.css styles the product chip");
  assert.doesNotMatch(chip, /accent/, "a product label is not filled green");
  assert.match(css, /^a\.sl-link-button\.primary \{\n  background: var\(--sl-color-accent\);/m);
  // The reader's place: the current article's dot in the topic rail (src/styles/frame.css).
  const frame = readFileSync("src/styles/frame.css", "utf8");
  assert.match(frame, /^  --bd-frame-dot: var\(--sl-color-accent\);$/m);
  assert.match(frame, /^\.frame-rail-list a\[aria-current\]::before \{[^}]*background: var\(--bd-frame-dot\);/m);
});

/** The site's own style sources: the stylesheets and the <style> blocks of components and pages. */
const styleSources = ["src/styles", "src/components", "src/pages"].flatMap((dir) =>
  readdirSync(dir, { recursive: true }).filter((file) => /\.(css|astro)$/.test(file)).map((file) => [`${dir}/${file}`, readFileSync(`${dir}/${file}`, "utf8")]));

test("the light theme takes the design's light palette as written", () => {
  for (const name of ["sl-color-bg", "sl-color-bg-nav", "sl-color-black"]) assert.equal(light[name], "#fbfdfb", `ground: --${name}`);
  assert.equal(light["bd-raised"], "#ffffff", "raised");
  assert.equal(light["sl-color-hairline-light"], "#dce1dc", "hairline");
  for (const name of ["sl-color-text", "sl-color-white"]) assert.equal(light[name], "#1a201b", `text: --${name}`);
  assert.equal(light["sl-color-gray-2"], "#4b524c", "muted");
  assert.equal(light["sl-color-text-accent"], "#147628", "green text: links, kickers, focus");
  assert.equal(light["bd-warn-ink"], "#6e4108", "caution ink");
  assert.equal(light["bd-warn-bg"], "#fff2d6", "caution ground");
  // The green fill is the same in both themes and always carries --bd-on-accent; as text it would be 2.8:1.
  assert.equal(light["sl-color-accent"], "#25b135");
  assert.equal(light["bd-on-accent"], "#0b2310");
  assert.ok(contrast(light["sl-color-accent"], light["bd-raised"]) < 3, "#25b135 on white is too faint for text");
  for (const [file, source] of styleSources) {
    assert.doesNotMatch(source, /(?<![-\w])color:\s*var\(--sl-color-accent\)/, `${file} sets text in the green fill`);
  }
});

test("focus ring, hover band and raised shadow are shared tokens, set for each theme", () => {
  const own = tokens(':root[data-theme="light"]');
  for (const name of ["bd-focus-ring", "bd-hover-band", "bd-shadow-raised"]) {
    assert.ok(dark[name], `:root defines --${name}`);
    assert.ok(own[name], `the light theme sets its own --${name}`);
  }
  assert.equal(dark["bd-focus-ring"], "#52d360");
  assert.equal(light["bd-focus-ring"], "#147628");
  assert.equal(dark["bd-hover-band"], "#1f1f1f");
  assert.equal(light["bd-hover-band"], "#f3f7f3");
  assert.equal(dark["bd-shadow-raised"], "0 1px 0 oklch(1 0 0 / 0.04) inset, 0 0.75rem 1.75rem oklch(0 0 0 / 0.4)");
  assert.equal(light["bd-shadow-raised"], "0 1px 2px rgb(20 32 22 / 0.06), 0 0.625rem 1.5rem rgb(20 32 22 / 0.08)");
  for (const [theme, t] of [["dark", dark], ["light", light]]) {
    // The ring is a focus indicator (WCAG 1.4.11): at least 3:1 on every surface a control sits on.
    for (const surface of ["sl-color-bg", "sl-color-bg-sidebar", "bd-raised", "sl-color-bg-inline-code", "sl-color-gray-6", "sl-color-accent-low", "bd-hover-band"]) {
      const ratio = contrast(t["bd-focus-ring"], t[surface]);
      assert.ok(ratio >= 3, `${theme}: --bd-focus-ring on --${surface} is ${ratio.toFixed(2)}:1, below 3:1`);
    }
    // A hovered row keeps its text readable.
    for (const ink of ["sl-color-text", "sl-color-gray-2", "sl-color-gray-3", "sl-color-text-accent"]) {
      const ratio = contrast(t[ink], t["bd-hover-band"]);
      assert.ok(ratio >= 4.5, `${theme}: --${ink} on --bd-hover-band is ${ratio.toFixed(2)}:1, below 4.5:1`);
    }
    assert.notEqual(hex(t["bd-hover-band"]), hex(t["sl-color-bg"]), `${theme}: the hover band shows on the ground`);
  }
  // One ring everywhere: the site-wide rule, and every other focus outline uses the same token.
  assert.match(css, /^:focus-visible \{ outline: 2px solid var\(--bd-focus-ring\); outline-offset: 2px; \}$/m);
  for (const [file, source] of styleSources) {
    for (const [rule] of source.matchAll(/outline:\s*\d[^;]*;/g)) assert.match(rule, /^outline: 2px solid var\(--bd-focus-ring\);$/, `${file}: ${rule}`);
  }
});

test("no contrast falls below what each pair had before the light palette and shared tokens", () => {
  // [ink, surface, the ratio before (rounded down)]: the lowest surface each ink is used on, plus the ground.
  const floors = {
    dark: [
      ["sl-color-text", "sl-color-bg", 16.4], ["sl-color-text", "sl-color-bg-inline-code", 13.6],
      ["sl-color-gray-2", "sl-color-bg", 9.1], ["sl-color-gray-2", "sl-color-bg-inline-code", 7.5],
      ["sl-color-gray-3", "sl-color-bg", 6.8], ["sl-color-gray-3", "sl-color-bg-inline-code", 5.6],
      ["bd-on-accent", "sl-color-accent", 5.8], ["bd-warn-ink", "bd-warn-bg", 10.1], ["bd-note-ink", "bd-note-bg", 10.1],
      ["bd-control-line", "bd-raised", 3.1], ["bd-control-line", "sl-color-bg-sidebar", 3.2],
    ],
    light: [
      ["sl-color-text", "sl-color-bg", 16.2], ["sl-color-text", "sl-color-gray-6", 13.5],
      ["sl-color-gray-2", "sl-color-bg", 7.8], ["sl-color-gray-2", "sl-color-gray-6", 6.5],
      ["sl-color-gray-3", "sl-color-bg", 5.3], ["sl-color-gray-3", "sl-color-bg-inline-code", 4.8],
      ["sl-color-text-accent", "sl-color-bg", 5.6], ["sl-color-text-accent", "sl-color-gray-6", 4.6],
      ["bd-on-accent", "sl-color-accent", 5.8], ["bd-warn-ink", "bd-warn-bg", 7.8], ["bd-note-ink", "bd-note-bg", 8.2],
      ["bd-control-line", "bd-raised", 3.6], ["bd-control-line", "sl-color-bg-sidebar", 3.3],
    ],
  };
  for (const [theme, pairs] of Object.entries(floors)) {
    const t = theme === "dark" ? dark : light;
    for (const [ink, surface, floor] of pairs) {
      const ratio = contrast(t[ink], t[surface]);
      assert.ok(ratio >= floor, `${theme}: --${ink} on --${surface} is ${ratio.toFixed(2)}:1, below ${floor}:1`);
    }
  }
  // Dark green text is the design canvas's #52d360, chosen on purpose although the earlier #7bd77f was
  // brighter (10.3:1 on the ground, now 9.4:1). Its floor is AAA's 7:1 on every surface it sits on.
  assert.equal(dark["sl-color-text-accent"], "#52d360");
  for (const surface of ["sl-color-bg", "sl-color-bg-sidebar", "bd-raised", "sl-color-bg-inline-code", "sl-color-gray-6", "sl-color-accent-low", "bd-hover-band"]) {
    const ratio = contrast(dark["sl-color-text-accent"], dark[surface]);
    assert.ok(ratio >= 7, `dark: --sl-color-text-accent on --${surface} is ${ratio.toFixed(2)}:1, below 7:1`);
  }
  // The design's figures for the light palette.
  assert.equal(contrast(light["sl-color-text"], light["sl-color-bg"]).toFixed(1), "16.2");
  assert.equal(contrast(light["sl-color-gray-2"], light["sl-color-bg"]).toFixed(1), "7.9");
  assert.equal(contrast(light["sl-color-text-accent"], light["sl-color-bg"]).toFixed(1), "5.6");
  assert.equal(contrast(light["bd-warn-ink"], light["bd-warn-bg"]).toFixed(1), "7.8");
});

test("seven type sizes: the scale, and one title size per page", () => {
  const scale = ["xs", "sm", "ui", "body", "h3", "h2"].map((step) => dark[`bd-fs-${step}`]);
  assert.deepEqual(scale, ["0.75rem", "0.875rem", "0.9375rem", "1.0625rem", "1.25rem", "1.5rem"], "12, 14, 15, 17, 20 and 24 px");
  /** A clamp(min, base + vw, max) title token in px at a window width (1rem = 16px). */
  const titlePx = (token, width) => {
    const parts = /^clamp\(([\d.]+)rem, ([\d.]+)rem \+ ([\d.]+)vw, ([\d.]+)rem\)$/.exec(dark[token]);
    assert.ok(parts, `--${token} is clamp(rem, rem + vw, rem)`);
    const [min, base, vw, max] = parts.slice(1).map(Number);
    return Math.round(Math.min(max * 16, Math.max(min * 16, base * 16 + (vw * width) / 100)) * 100) / 100;
  };
  assert.deepEqual([390, 768, 1024, 1440].map((width) => titlePx("bd-fs-display", width)), [36, 40, 44, 48], "Home's title at 390, 768, 1024 and 1440");
  assert.deepEqual([390, 1440].map((width) => titlePx("bd-fs-h1", width)), [30, 40], "an article's title at 390 and 1440");
});
