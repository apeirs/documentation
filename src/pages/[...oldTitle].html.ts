// The page of an old wiki title that differs from an article's address only in letter case (/Zelle and
// /zelle/), written as a file, Zelle.html, which GitHub Pages serves at /Zelle (scripts/lib/old-addresses.mjs
// says why). The same page as ./[...legacy].astro writes for every other old address.
import type { APIRoute } from "astro";
import { oldAddressHtml, oldAddressPaths } from "../lib/legacy-pages";

export async function getStaticPaths() {
  return oldAddressPaths({ param: "oldTitle", file: true });
}

export const GET: APIRoute = ({ props, site }) => new Response(oldAddressHtml(props as Parameters<typeof oldAddressHtml>[0], site), {
  headers: { "Content-Type": "text/html; charset=utf-8" },
});
