import { defineCollection } from "astro:content";
import { docsLoader } from "@astrojs/starlight/loaders";
import { docsSchema } from "@astrojs/starlight/schema";
import { docsEntryId } from "../scripts/lib/article-routes.mjs";

export const collections = {
  // Articles (src/content/docs/wiki/<slug>.md) are published at /<slug>/, other pages at their path
  // (scripts/lib/article-routes.mjs).
  docs: defineCollection({ loader: docsLoader({ generateId: docsEntryId }), schema: docsSchema() }),
};
