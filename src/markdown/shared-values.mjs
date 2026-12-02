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
import { LineCounter, parseDocument } from "yaml";

const dataDirectory = fileURLToPath(new URL("../data/", import.meta.url));
const escapeText = (text) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

/** A name as the wiki compared them: underscores are spaces, and the first letter's case does not count. */
export const normalizeName = (name) => {
  const text = name.replaceAll("_", " ").replace(/\s+/g, " ").trim();
  return text ? text[0].toUpperCase() + text.slice(1) : text;
};

/** An invocation, {{Name}} or {{Name|parameter|...}}: the name and parameters never hold braces or line breaks. */
export const INVOCATION = /\{\{([^{}|\n]+)((?:\|[^{}|\n]*)*)\}\}/g;

const FILE = "src/data/shared-values.yaml";

/**
 * The shared values, by normalized name: { name, description, line, source, checked, value } for a
 * short text, or the same with { html, inline, parameters } for a block of HTML. line is the
 * entry's line in the file. Throws, in words a maintainer can act on, on a malformed list.
 */
export function loadSharedValues(directory = dataDirectory) {
  const lineCounter = new LineCounter();
  const document = parseDocument(readFileSync(`${directory}shared-values.yaml`, "utf8"), { lineCounter });
  if (document.errors.length) {
    const [error] = document.errors;
    const line = error.linePos?.[0]?.line;
    throw new Error(`${FILE} could not be read${line ? ` at line ${line}` : ""}: ${error.message.split("\n")[0].replace(/[:.\s]+$/, "")}. Check the quotes and the indentation of that entry against the example at the top of the file.`);
  }
  const entries = document.toJS();
  if (!Array.isArray(entries)) throw new Error(`${FILE} must be a list of entries, each starting with "- name:". See the example at the top of the file.`);
  const lines = (document.contents.items ?? []).map((item) => lineCounter.linePos(item.range?.[0] ?? 0).line);
  const values = new Map();
  entries.forEach((entry, index) => {
    const line = lines[index];
    const where = `${FILE} line ${line}${typeof entry?.name === "string" ? ` ("${entry.name}")` : ""}`;
    const known = ["name", "value", "file", "inline", "parameters", "description", "source", "checked"];
    const extra = Object.keys(entry ?? {}).filter((key) => !known.includes(key));
    if (extra.length) throw new Error(`${where}: "${extra.join('", "')}" is not a field an entry can have. Use only ${known.join(", ")}.`);
    if (typeof entry.name !== "string" || !entry.name.trim() || /[{}|]/.test(entry.name)) throw new Error(`${where}: the entry needs a name, without braces or |, for example name: "MaxTradeSizeBisq1".`);
    if (typeof entry.description !== "string" || !entry.description.trim()) throw new Error(`${where}: add a description: one line that says what the value is.`);
    if ((typeof entry.value === "string") === (typeof entry.file === "string")) throw new Error(`${where}: write the value in quotes after value:, for example value: "0.0624 BTC" (or name a file in src/data/shared-blocks/ after file:, not both).`);
    if (entry.source !== undefined && !(typeof entry.source === "string" && /^https:\/\/\S+$/.test(entry.source))) throw new Error(`${where}: source must be one link starting with https://, to where the value can be checked.`);
    if (entry.checked !== undefined && !validDate(entry.checked)) throw new Error(`${where}: checked must be the date the value was last checked, written YYYY-MM-DD, for example "2026-11-30".`);
    const key = normalizeName(entry.name);
    if (values.has(key)) throw new Error(`${where}: the name "${entry.name}" is already used at line ${values.get(key).line}. Give the entry another name.`);
    const common = { name: entry.name, description: entry.description, line, source: entry.source, checked: entry.checked };
    if (typeof entry.value === "string") {
      if (entry.inline !== undefined || entry.parameters !== undefined) throw new Error(`${where}: inline and parameters belong to blocks (file:); remove them from this value.`);
      values.set(key, { ...common, value: entry.value });
      return;
    }
    if (!/^[\w.-]+\.html$/.test(entry.file)) throw new Error(`${where}: file must be the name of an .html file in src/data/shared-blocks/, for example file: "Wallet_derivation_paths.html".`);
    if (entry.parameters !== undefined && !(Array.isArray(entry.parameters) && entry.parameters.every((item) => typeof item === "string"))) throw new Error(`${where}: parameters must be a list of short descriptions, one per parameter, in brackets.`);
    let text;
    try { text = readFileSync(`${directory}shared-blocks/${entry.file}`, "utf8"); }
    catch { throw new Error(`${where}: src/data/shared-blocks/${entry.file} does not exist. Add the file or correct the name.`); }
    const html = entry.inline ? text.trimEnd() : text;
    const used = [...html.matchAll(/\{\{\{(\d+)\}\}\}/g)].map((match) => Number(match[1]));
    const declared = entry.parameters?.length ?? 0;
    if (used.some((number) => number < 1 || number > declared) || new Set(used).size !== declared) throw new Error(`${where}: the file must use {{{1}}} to {{{${declared}}}}, one for each listed parameter.`);
    values.set(key, { ...common, file: entry.file, html, inline: entry.inline === true, parameters: entry.parameters ?? [] });
  });
  return values;
}

/** Whether a checked date is a real date written YYYY-MM-DD. */
function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

/** Up to three listed names that look like name, closest first: for "Did you mean …?". */
export function suggestNames(values, name) {
  const wanted = normalizeName(name).toLowerCase();
  const distance = (a, b) => {
    const row = Array.from({ length: b.length + 1 }, (_, index) => index);
    for (let i = 1; i <= a.length; i += 1) {
      let previous = row[0];
      row[0] = i;
      for (let j = 1; j <= b.length; j += 1) {
        const current = row[j];
        row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
        previous = current;
      }
    }
    return row[b.length];
  };
  return [...values.values()]
    .map((entry) => {
      const listed = normalizeName(entry.name).toLowerCase();
      const score = listed.includes(wanted) || wanted.includes(listed) ? 0 : distance(wanted, listed);
      return { name: entry.name, score };
    })
    .filter((item) => item.score <= Math.max(2, Math.floor(wanted.length / 4)))
    .sort((a, b) => a.score - b.score || a.name.localeCompare(b.name))
    .slice(0, 3)
    .map((item) => item.name);
}

/** The HTML that replaces one invocation, or throws when the name is unknown or parameters are missing. */
export function renderInvocation(values, name, parameterText, linkHeadings = (html) => html) {
  const entry = values.get(normalizeName(name));
  if (!entry) {
    const suggestions = suggestNames(values, name);
    const hint = suggestions.length ? ` Did you mean ${suggestions.map((item) => `{{${item}}}`).join(" or ")}?` : "";
    throw new Error(`{{${name}}} is not a shared value.${hint} The names are listed in ${FILE} and on the site's Shared values page.`);
  }
  const parameters = parameterText ? parameterText.slice(1).split("|") : [];
  if (entry.value !== undefined) {
    if (parameters.length) throw new Error(`{{${name}}} takes no parameters: remove what follows | in it.`);
    return `<span class="wiki-template-expanded">${escapeText(entry.value)}</span>`;
  }
  if (parameters.length !== entry.parameters.length) throw new Error(`{{${name}}} needs ${entry.parameters.length} parameter(s) after its name, each after a |: ${entry.parameters.join("; ") || "none"}.`);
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
