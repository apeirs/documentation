// The rendered HTML of an article as a tree, for the build checks.
//
// Rendered output (scripts/lib/render-markdown.mjs) is parsed with the HTML5 parser
// of the Markdown processor the site uses (Sätteri's htmlToHast), so elements,
// attributes and text are what a browser builds from the page. Attributes are taken
// from the same library's serializer, so every element has one canonical start tag:
// lowercase names, double-quoted values, attributes in a fixed (sorted) order.
//
// scripts/check-rendered-articles.mjs compares these trees.
import { createHash } from "node:crypto";
import { loadSatteri } from "./render-markdown.mjs";

const parsers = new Map();
const parsed = new Map();

/**
 * A parser for rendered article HTML: html -> { nodes, selfContained, problem }.
 * Cached by content. problem says why the HTML is not self-contained.
 */
export async function htmlParser(root = process.cwd()) {
  if (!parsers.has(root)) parsers.set(root, loadSatteri(root).then((satteri) => (html) => parseWith(satteri, html)));
  const parse = await parsers.get(root);
  return (html) => {
    const key = createHash("sha256").update(html).digest("hex");
    if (!parsed.has(key)) parsed.set(key, parse(html));
    return parsed.get(key);
  };
}

// The rendered article is inserted into a page, inside <main> and Starlight's content
// element. It is parsed as a whole document with those ancestors: <html>, <head> and
// <body> without attributes, <main>, a wrapper, an end marker holding text, and a
// paragraph after <main>. A fragment parse would drop what the page applies: a
// <body> or <html> start tag inside the article adds its attributes (onload, hidden,
// style, dir…) to the page's own element, and </main> moves what follows out of
// <main>. Unless everything comes out exactly as built here, with the end marker as the
// wrapper's last child holding only its text, the HTML changes the page around the
// article: it adds attributes to the page, leaves an element open, closes one it did not
// open, or leaves formatting (such as a link) that the parser would carry into the text
// after it.
const wrapperId = "rendered-article-fragment";
const endId = "rendered-article-fragment-end";
const endText = "end of rendered article";
const afterId = "rendered-article-after";
const afterText = "after the article";
// Tags that act on the page's own elements, refused in rendered output even where a
// browser would ignore them.
const pageTag = /<(?:html|head|body|frameset)(?=[\s/>])|<\/(?:html|head|body|main|frameset)(?=[\s/>])/i;

/** A whole HTML document (such as a built page) as nodes, parsed as a browser does. */
export async function documentParser(root = process.cwd()) {
  const satteri = await loadSatteri(root);
  return (html) => convertTree(satteri, satteri.htmlToHast(html, { fragment: false }));
}

function convertTree(satteri, tree) {
  const convert = (node) => {
    if (node.type === "text") return { type: "text", value: node.value };
    if (node.type === "comment") return { type: "comment", value: node.value };
    if (node.type !== "element") return { type: node.type, value: String(node.value ?? "") };
    const html = satteri.hastToHtml({ type: "element", tagName: node.tagName, properties: node.properties ?? {}, children: [] });
    const end = `</${node.tagName}>`;
    const start = html.endsWith(end) ? html.slice(0, -end.length) : html;
    return { type: "element", tag: node.tagName, attrs: attributesOf(start), children: (node.children ?? []).map(convert) };
  };
  return tree.children.map(convert);
}

function parseWith(satteri, html) {
  const page = `<!doctype html><html><head></head><body><main><div id="${wrapperId}">${html}<p id="${endId}">${endText}</p></div></main><p id="${afterId}">${afterText}</p></body></html>`;
  const nodes = convertTree(satteri, satteri.htmlToHast(page, { fragment: false }));
  const element = (node, tag, attrs = []) => node?.type === "element" && node.tag === tag && sameAttributes(node, attrs);
  const textOnly = (node, text) => node.children.length === 1 && node.children[0].type === "text" && node.children[0].value === text;
  const [doctype, htmlElement, ...extra] = nodes;
  const [head, body, ...afterBody] = htmlElement?.children ?? [];
  const [main, after, ...afterMain] = body?.children ?? [];
  const wrapper = main?.children[0];
  const end = wrapper?.children.at(-1);
  const problem = pageTag.exec(html)?.[0].replace(/^(<\/?[a-z]+).*$/i, (_, tag) => `it has a ${tag.toLowerCase()}> tag`)
    ?? (!(doctype?.type === "doctype" && !extra.length && element(htmlElement, "html") && !afterBody.length && element(head, "head") && !head.children.length && element(body, "body"))
      ? "it adds attributes or content to the page's html, head or body element" : undefined)
    ?? (!(element(main, "main") && main.children.length === 1 && element(wrapper, "div", [["id", wrapperId]]) && element(after, "p", [["id", afterId]]) && textOnly(after, afterText) && !afterMain.length
      && element(end, "p", [["id", endId]]) && textOnly(end, endText))
      ? "it leaves an element open, closes one it did not open, or carries formatting past its end" : undefined);
  // Browsers run scripts, so they show <noscript> as text and attach <template
  // shadowrootmode> content in place of the element's own; this parse (scripting off)
  // would see something else. Article content uses neither.
  const unlike = problem ? undefined : elementsOf(wrapper.children).find((element) => element.tag === "noscript" || element.tag === "template");
  const found = problem ?? (unlike && `it has a <${unlike.tag}> element, which a browser shows differently than this check sees it`);
  return { nodes: found ? nodes : wrapper.children.slice(0, -1), selfContained: !found, problem: found };
}

const sameAttributes = (element, attrs) => JSON.stringify(element.attrs) === JSON.stringify(attrs);

/** [name, value] pairs, sorted by name, from a canonical start tag. Values stay HTML-escaped. */
function attributesOf(startTag) {
  const match = /^<([^\s<>/]+)((?:\s+[^\s"'<>/=]+(?:="[^"]*")?)*)\s*\/?>$/.exec(startTag);
  if (!match) throw new Error(`cannot read the rendered start tag ${JSON.stringify(startTag.slice(0, 120))}`);
  return [...match[2].matchAll(/\s+([^\s"'<>/=]+)(?:="([^"]*)")?/g)].map(([, name, value]) => [name, value ?? null])
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
}

/** An element's start tag with its attributes in canonical order. */
export const startTag = (element) => `<${element.tag}${element.attrs.map(([name, value]) => (value === null ? ` ${name}` : ` ${name}="${value}"`)).join("")}>`;
export const attribute = (element, name) => element.attrs.find(([key]) => key === name)?.[1];
// The serializer escapes attribute values with these references only.
const decode = (value) => value.replace(/&(?:#x([\da-f]+)|#(\d+)|(amp|quot|lt|gt|apos));/gi, (whole, hex, decimal, name) => {
  if (hex || decimal) return String.fromCodePoint(parseInt(hex ?? decimal, hex ? 16 : 10));
  return { amp: "&", quot: '"', lt: "<", gt: ">", apos: "'" }[name.toLowerCase()];
});
/** An attribute's value, unescaped (undefined when absent, "" for a bare attribute). */
export const attributeValue = (element, name) => {
  const pair = element.attrs.find(([key]) => key === name);
  return pair ? decode(pair[1] ?? "") : undefined;
};
export const classes = (element) => (attributeValue(element, "class") ?? "").split(/[\t\n\f\r ]+/).filter(Boolean);
export const textContent = (node) => (node.type === "text" ? node.value : node.type === "element" ? node.children.map(textContent).join("") : "");
export const escapeText = (value) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

/** Canonical HTML of nodes: canonical start tags, escaped text, comments. Equal output means equal trees. */
export function serialize(nodes) {
  return nodes.map((node) => {
    if (node.type === "text") return escapeText(node.value);
    if (node.type === "comment") return `<!--${node.value.replaceAll("-->", "--&gt;")}-->`;
    if (node.type !== "element") return `<!${node.type} ${escapeText(node.value)}>`;
    return `${startTag(node)}${serialize(node.children)}</${node.tag}>`;
  }).join("");
}

/** Every element below nodes, in document order. */
export function elementsOf(nodes, found = []) {
  for (const node of nodes) {
    if (node.type !== "element") continue;
    found.push(node);
    elementsOf(node.children, found);
  }
  return found;
}
