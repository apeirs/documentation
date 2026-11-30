// Shared values: text that several articles show, kept in one place (src/data/shared-values.yaml).
//
// An article writes a value's name in double braces, as the old wiki wrote its templates:
// {{MaxTradeSizeBisq1}}, or with parameters, {{Run with command line options|[OPTIONS]}}. The
// Markdown rule sharedValues() puts the value in its place when the article is rendered; double
// braces inside code (a code span, a code block, <code> or <pre>) stay as they are. A name that
// is not in the list stops the build. scripts/check-shared-values.mjs lists which articles use
// each value and fails for an entry that no article uses.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";

const dataDirectory = fileURLToPath(new URL("../data/", import.meta.url));
const escapeText = (text) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

/** A name as the wiki compared them: underscores are spaces, and the first letter's case does not count. */
export const normalizeName = (name) => {
  const text = name.replaceAll("_", " ").replace(/\s+/g, " ").trim();
  return text ? text[0].toUpperCase() + text.slice(1) : text;
};

/** An invocation, {{Name}} or {{Name|parameter|...}}: the name and parameters never hold braces or line breaks. */
export const INVOCATION = /\{\{([^{}|\n]+)((?:\|[^{}|\n]*)*)\}\}/g;

/**
 * The shared values, by normalized name: { name, description, value } for a short text, or
 * { name, description, html, inline, parameters } for a block of HTML. Throws on a malformed list.
 */
export function loadSharedValues(directory = dataDirectory) {
  const entries = parse(readFileSync(`${directory}shared-values.yaml`, "utf8"));
  if (!Array.isArray(entries)) throw new Error("src/data/shared-values.yaml must be a list of entries");
  const values = new Map();
  for (const entry of entries) {
    const where = `src/data/shared-values.yaml, ${JSON.stringify(entry?.name)}`;
    const known = ["name", "value", "file", "inline", "parameters", "description"];
    const extra = Object.keys(entry ?? {}).filter((key) => !known.includes(key));
    if (extra.length) throw new Error(`${where}: unknown fields ${extra.join(", ")}`);
    if (typeof entry.name !== "string" || !entry.name.trim() || /[{}|]/.test(entry.name)) throw new Error(`${where}: needs a name without braces or |`);
    if (typeof entry.description !== "string" || !entry.description.trim()) throw new Error(`${where}: needs a description`);
    if ((typeof entry.value === "string") === (typeof entry.file === "string")) throw new Error(`${where}: needs either a value or a file`);
    const key = normalizeName(entry.name);
    if (values.has(key)) throw new Error(`${where}: the name is listed twice`);
    if (typeof entry.value === "string") {
      if (entry.inline !== undefined || entry.parameters !== undefined) throw new Error(`${where}: a value takes no inline or parameters`);
      values.set(key, { name: entry.name, description: entry.description, value: entry.value });
      continue;
    }
    if (!/^[\w.-]+\.html$/.test(entry.file)) throw new Error(`${where}: the file must be an .html file in src/data/shared-blocks/`);
    if (entry.parameters !== undefined && !(Array.isArray(entry.parameters) && entry.parameters.every((item) => typeof item === "string"))) throw new Error(`${where}: parameters must be a list of descriptions`);
    const text = readFileSync(`${directory}shared-blocks/${entry.file}`, "utf8");
    const html = entry.inline ? text.trimEnd() : text;
    const used = [...html.matchAll(/\{\{\{(\d+)\}\}\}/g)].map((match) => Number(match[1]));
    const declared = entry.parameters?.length ?? 0;
    if (used.some((number) => number < 1 || number > declared) || new Set(used).size !== declared) throw new Error(`${where}: the file must use {{{1}}} to {{{${declared}}}}, one for each listed parameter`);
    values.set(key, { name: entry.name, description: entry.description, html, inline: entry.inline === true, parameters: entry.parameters ?? [] });
  }
  return values;
}

/** The HTML that replaces one invocation, or throws when the name is unknown or parameters are missing. */
export function renderInvocation(values, name, parameterText, linkHeadings = (html) => html) {
  const entry = values.get(normalizeName(name));
  if (!entry) throw new Error(`{{${name}}} is not a shared value (src/data/shared-values.yaml)`);
  const parameters = parameterText ? parameterText.slice(1).split("|") : [];
  if (entry.value !== undefined) {
    if (parameters.length) throw new Error(`{{${name}}} takes no parameters`);
    return `<span class="wiki-template-expanded">${escapeText(entry.value)}</span>`;
  }
  if (parameters.length !== entry.parameters.length) throw new Error(`{{${name}}} needs ${entry.parameters.length} parameter(s): ${entry.parameters.join("; ") || "none"}`);
  const html = entry.html.replace(/\{\{\{(\d+)\}\}\}/g, (all, number) => escapeText(parameters[Number(number) - 1]));
  return entry.inline ? `<span class="wiki-template-expanded">${html}</span>` : `<div class="wiki-template-expanded">${linkHeadings(html)}</div>`;
}

const CODE_TAG = /<(\/?)(code|pre)\b[^>]*>/gi;

/** How many code or pre elements a piece of HTML leaves open (negative when it closes more). */
export function codeDepthChange(html) {
  let depth = 0;
  for (const match of html.matchAll(CODE_TAG)) depth += match[1] ? -1 : 1;
  return depth;
}

const TAG = /<[^>]*>/g;

/**
 * Replace each invocation in a piece of HTML that starts outside code. Only text between tags
 * changes: code and pre elements, and anything inside a tag (an alt or title attribute, say),
 * stay as they are.
 */
export function replaceInHtml(html, replace) {
  let depth = 0;
  let result = "";
  let last = 0;
  for (const match of html.matchAll(TAG)) {
    const piece = html.slice(last, match.index);
    result += depth > 0 ? piece : piece.replace(INVOCATION, (all, name, parameters) => replace(name, parameters));
    result += match[0];
    const code = /^<(\/?)(code|pre)\b/i.exec(match[0]);
    if (code) depth = Math.max(0, depth + (code[1] ? -1 : 1));
    last = match.index + match[0].length;
  }
  const rest = html.slice(last);
  return result + (depth > 0 ? rest : rest.replace(INVOCATION, (all, name, parameters) => replace(name, parameters)));
}

/**
 * The invocations an article's Markdown shows, outside code: { name, parameters, line }. The same
 * rules as the rendering, applied to the file, for scripts/check-shared-values.mjs.
 */
export function invocationsIn(markdown) {
  const found = [];
  const lines = markdown.split("\n");
  let fence = null;
  let depth = 0;
  lines.forEach((line, index) => {
    const opening = /^ {0,3}(`{3,}|~{3,})/.exec(line);
    if (fence) {
      if (opening && opening[1][0] === fence[0] && opening[1].length >= fence.length && !line.slice(opening[0].length).trim()) fence = null;
      return;
    }
    if (opening) { fence = opening[1]; return; }
    // Code spans first, then HTML tags (whose attributes are left alone) and code and pre
    // elements, which may span lines.
    const text = line.replace(/(`+)[\s\S]*?\1/g, (span) => " ".repeat(span.length));
    let last = 0;
    const visit = (piece) => {
      if (depth > 0) return;
      for (const match of piece.matchAll(INVOCATION)) found.push({ name: match[1], parameters: match[2], line: index + 1 });
    };
    for (const match of text.matchAll(TAG)) {
      visit(text.slice(last, match.index));
      const code = /^<(\/?)(code|pre)\b/i.exec(match[0]);
      if (code) depth = Math.max(0, depth + (code[1] ? -1 : 1));
      last = match.index + match[0].length;
    }
    visit(text.slice(last));
  });
  return found;
}

/**
 * The Markdown rule (a Sätteri HAST plugin) that puts shared values in place. Text inside a code
 * or pre element, or after an opening <code> or <pre> written as HTML in the same paragraph, is
 * left alone. Block values get the heading links other headings have (linkHeadings).
 */
let loaded;
export function sharedValues(fileURL, linkHeadings, values = (loaded ??= loadSharedValues())) {
  const where = fileURL ? fileURLToPath(fileURL).replace(/^.*?(src\/content\/)/, "$1") : "article";
  const replace = (name, parameters) => {
    try { return renderInvocation(values, name, parameters, linkHeadings); }
    catch (error) { throw new Error(`${where}: ${error.message}`); }
  };
  /** Whether a node sits in code: inside a code or pre element, or after an unclosed <code> or <pre> sibling written as HTML. */
  const inCode = (node, ctx) => {
    for (let child = node, parent = ctx.parent(node); parent; child = parent, parent = ctx.parent(parent)) {
      if (parent.type === "element" && ["code", "pre"].includes(parent.tagName)) return true;
      const index = ctx.indexOf(child) ?? 0;
      const depth = parent.children.slice(0, index).reduce((sum, sibling) => sum + (sibling.type === "raw" ? codeDepthChange(sibling.value) : 0), 0);
      if (depth > 0) return true;
    }
    return false;
  };
  return {
    name: "wiki-shared-values",
    text(node, ctx) {
      if (!node.value.includes("{{") || inCode(node, ctx)) return;
      const parts = [];
      let last = 0;
      for (const match of node.value.matchAll(INVOCATION)) {
        if (match.index > last) parts.push({ type: "text", value: node.value.slice(last, match.index) });
        parts.push({ type: "raw", value: replace(match[1], match[2]) });
        last = match.index + match[0].length;
      }
      if (!parts.length) return;
      if (last < node.value.length) parts.push({ type: "text", value: node.value.slice(last) });
      ctx.replaceNode(node, parts);
    },
    raw(node, ctx) {
      if (!node.value.includes("{{") || inCode(node, ctx)) return;
      const value = replaceInHtml(node.value, replace);
      if (value !== node.value) ctx.setField(node, "value", value);
    },
  };
}
