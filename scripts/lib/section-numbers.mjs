// Section numbers on articles: "01", "02"… before each section heading (h2) and before its entry
// in the contents rail, drawn by CSS counters (src/styles/custom.css). src/components/TwoColumnContent.astro
// marks the page when its sections are numbered.

/**
 * Whether an article's sections are numbered: it has two or more h2 sections, and no deeper
 * heading comes before the first one. Then the contents rail's top entries after "Overview" are
 * exactly the h2 sections, in the same order, so a number means the same section in both places.
 * headings: [{ depth }] in page order (Starlight's route headings).
 */
export function numberedSections(headings) {
  const levels = headings.map((heading) => heading.depth).filter((depth) => depth >= 2);
  return levels[0] === 2 && levels.filter((depth) => depth === 2).length >= 2;
}
