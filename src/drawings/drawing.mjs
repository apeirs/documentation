// The site's line drawings (the .svg files next to this one), inlined by src/components/Drawing.astro
// so the theme colours them through --bd-ill-fill and --bd-ill-line (src/styles/drawings.css).
//
// They are Claude's sketches in bisq.network's line style, shipped as they are (design review,
// 2 Dec 2026). A redraw replaces a file and keeps its name, classes and grid; scripts/drawings.test.mjs
// checks that contract:
// - topic-<directory>.svg: one per home topic (sections[].directory), on a 96-unit grid;
//   hero-network.svg: the home hero, 500×440;
// - .bd-ill-shape is a silhouette (fill and stroke), .bd-ill-line an inner line (fill none,
//   pathLength="1", so a one-unit dash covers it), .bd-ill-dot a filled dot; the hero adds .bd-net-*;
// - every part that animates carries style="--i:n", its place in a CSS stagger;
// - presentation attributes give the dark look when a file is used as <img>.

const escapeAttribute = (value) => String(value).replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");

/**
 * Inline markup for a drawing's SVG source: decorative (aria-hidden, no title), without comments or
 * the whitespace between elements, with `className` added to the root's classes.
 */
export function inlineDrawing(source, { className } = {}) {
  const svg = source
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<title\b[\s\S]*?<\/title>/g, "")
    .replace(/>\s+</g, "><")
    .trim();
  const open = svg.match(/^<svg\b[^>]*>/)?.[0];
  if (!open) throw new Error("A drawing starts with its <svg> element");
  let root = open.replace(/\s(?:aria-hidden|aria-label|aria-labelledby|role|focusable)="[^"]*"/g, "");
  if (className) {
    root = /\sclass="/.test(root)
      ? root.replace(/\sclass="([^"]*)"/, (_, classes) => ` class="${classes} ${escapeAttribute(className)}"`)
      : root.replace(/^<svg\b/, `<svg class="${escapeAttribute(className)}"`);
  }
  root = root.replace(/\s*>$/, ' aria-hidden="true" focusable="false">');
  return root + svg.slice(open.length);
}
