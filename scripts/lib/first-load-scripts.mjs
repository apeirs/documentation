// What a built page runs before anyone acts on it, for scripts/check-site.mjs: its inline scripts,
// the script files it names, and every module those import statically, followed to the end. What
// they fetch later with import() is not part of it; that is how src/scripts/motion.ts keeps GSAP
// out of a page's first load. laterScripts lists that later part.

/** An attribute's value in a start tag's attribute text, or null. */
function attribute(attributes, name) {
  const match = attributes.match(new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, "i"));
  return match ? (match[1] ?? match[2] ?? match[3]).replaceAll("&amp;", "&") : null;
}

/** The scripts a page names: files (script src, modulepreload links) and inline code, with whether each is a module. */
export function pageScripts(html) {
  const files = [];
  const inline = [];
  for (const [, attributes, code] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
    const type = (attribute(attributes, "type") ?? "").toLowerCase();
    const module = type === "module";
    if (type && !module && !/^(?:text|application)\/(?:x-)?javascript$/.test(type)) continue; // data, such as JSON
    const src = attribute(attributes, "src");
    if (src) files.push({ src, module });
    else if (code.trim()) inline.push({ code, module });
  }
  for (const [, attributes] of html.matchAll(/<link\b([^>]*)>/gi)) {
    const href = attribute(attributes, "href");
    if (href && /(?:^|\s)modulepreload(?:\s|$)/i.test(attribute(attributes, "rel") ?? "")) files.push({ src: href, module: true });
  }
  return { files, inline };
}

/**
 * The modules a built module imports statically (`import … from "x"`, `import "x"`,
 * `export … from "x"`). `import("x")` is left out: it loads later, when the code runs.
 */
export function staticImports(code) {
  const pattern = /(?:^|[\s;}])(?:import\s*(?:[\w$*{][^"'`;()]*?\bfrom\s*)?|export\s*(?:\*(?:\s*as\s+[\w$]+)?|\{[^}]*\})\s*from\s*)(["'])([^"'\n]+)\1/g;
  return [...code.matchAll(pattern)].map((match) => match[2]);
}

/** The modules a built module fetches later, with `import("x")` and a literal specifier. */
export function dynamicImports(code) {
  return [...code.matchAll(/\bimport\(\s*(["'`])([^"'`\n]+)\1\s*\)/g)].map((match) => match[2]);
}

/** Whether code contains GSAP: its core, CSS plugin and Flip all keep their state on `_gsap`. */
export const containsGsap = (code) => /\b_gsap\b|GSAP target /.test(code);

/** Whether code contains GSAP's Flip plugin, whose public `killFlipsOf` keeps its name when minified. */
export const containsFlip = (code) => /\bkillFlipsOf\b/.test(code);

/**
 * A function listing every script a page runs on load, as [{ url, code }] with code null when the
 * file doesn't exist. read(url) returns a script file's text, or null. Files are read and parsed
 * once, so the function can walk every page of a build.
 */
export function firstLoadScripts(read) {
  const modules = new Map();
  const load = (url) => {
    if (!modules.has(url)) {
      const code = read(url);
      modules.set(url, { code, imports: code === null ? [] : staticImports(code).map((specifier) => new URL(specifier, url).href) });
    }
    return modules.get(url);
  };
  return (html, pageUrl) => {
    const { files, inline } = pageScripts(html);
    const found = inline.map(({ code }, index) => ({ url: `${pageUrl}#inline-script-${index + 1}`, code }));
    const queue = [
      ...inline.filter(({ module }) => module).flatMap(({ code }) => staticImports(code).map((specifier) => ({ url: new URL(specifier, pageUrl).href, module: true }))),
      ...files.map(({ src, module }) => ({ url: new URL(src, pageUrl).href, module })),
    ];
    const seen = new Set();
    while (queue.length) {
      const { url, module } = queue.shift();
      if (seen.has(url)) continue;
      seen.add(url);
      const { code, imports } = load(url);
      found.push({ url, code });
      if (module) queue.push(...imports.map((target) => ({ url: target, module: true })));
    }
    return found;
  };
}

/**
 * A function listing what a page can fetch after it has loaded: what its first-load scripts (from
 * firstLoadScripts) import with import(), and everything those import in turn, as [{ url, code }].
 * read(url) as for firstLoadScripts; files are read once.
 */
export function laterScripts(read) {
  const modules = new Map();
  const load = (url) => {
    if (!modules.has(url)) modules.set(url, read(url));
    return modules.get(url);
  };
  return (firstLoad) => {
    const seen = new Set(firstLoad.map(({ url }) => url));
    const queue = firstLoad.flatMap(({ url, code }) => (code === null ? [] : dynamicImports(code)).map((specifier) => new URL(specifier, url).href));
    const found = [];
    while (queue.length) {
      const url = queue.shift();
      if (seen.has(url)) continue;
      seen.add(url);
      const code = load(url);
      found.push({ url, code });
      if (code !== null) queue.push(...[...staticImports(code), ...dynamicImports(code)].map((specifier) => new URL(specifier, url).href));
    }
    return found;
  };
}
