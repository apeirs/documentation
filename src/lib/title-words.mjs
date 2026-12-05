// The words of the home page's title, each set in its own span so it can settle into place
// (src/components/PageTitle.astro, src/styles/home-nav.css). The heading keeps its text: the words
// are rendered with one space between them, so its text content, its accessible name and what
// search indexes stay the title exactly. A title with other whitespace stays one piece.

/** The title's words in order, or the whole title when splitting it would change its text. */
export function titleWords(title) {
  const words = String(title).split(" ");
  return words.every((word) => word !== "" && !/\s/.test(word)) ? words : [String(title)];
}
