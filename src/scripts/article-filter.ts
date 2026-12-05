// Filters for the lists of articles (src/components/ArticleList.astro rows):
// - Browse all (src/components/ArticleDirectory.astro): the title filter, the two product chips (each
//   presses alone; pressing it again shows every product) and the letter index (the same), together;
//   group counts, chip counts, the status line and the address's q, product and letter stay in step;
// - a topic's page (src/components/TopicArticles.astro): the title filter for long topics.
// Without scripts both pages show the whole list and the tools stay hidden.

const normalize = (text: string) => text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
const articles = (count: number) => `${count} ${count === 1 ? "article" : "articles"}`;
type Row = { element: HTMLElement; title: string; letter: string; products: string[] };
const rowsIn = (root: HTMLElement): Row[] => [...root.querySelectorAll<HTMLElement>("[data-article-row]")].map((element) => ({
  element,
  title: normalize(element.dataset.title ?? ""),
  letter: element.dataset.letter ?? "",
  products: JSON.parse(element.dataset.products || "[]") as string[],
}));
/** Hide the parts (and groups) whose rows are all hidden; returns how many rows show. */
const hideEmpty = (root: HTMLElement, selector: string) => root.querySelectorAll<HTMLElement>(selector).forEach((group) => {
  const shown = [...group.querySelectorAll<HTMLElement>("[data-article-row]")].filter((row) => !row.hidden).length;
  group.hidden = shown === 0;
  const count = group.querySelector("[data-group-count]");
  if (count) count.textContent = String(shown);
});

const directory = document.querySelector<HTMLElement>("[data-article-directory]");
if (directory) {
  const input = directory.querySelector<HTMLInputElement>("#docs-title-filter")!;
  const productButtons = [...directory.querySelectorAll<HTMLButtonElement>("[data-product-filter]")];
  const letterButtons = [...directory.querySelectorAll<HTMLButtonElement>("[data-letter-filter]")];
  const rows = rowsIn(directory);
  const params = new URLSearchParams(location.search);
  const known = (buttons: HTMLButtonElement[], key: string, value: string | null) => buttons.some((button) => button.dataset[key] === value) ? value! : "";
  let product = known(productButtons, "productFilter", params.get("product"));
  let letter = known(letterButtons, "letterFilter", params.get("letter")?.toUpperCase() ?? null);
  input.value = params.get("q") ?? "";
  directory.querySelectorAll<HTMLElement>(".directory-tools, .directory-letters").forEach((element) => { element.hidden = false; });
  const update = () => {
    const query = normalize(input.value.trim());
    const matching = rows.filter((row) => row.title.includes(query) && (!letter || row.letter === letter));
    const shownRows = new Set(matching.filter((row) => !product || row.products.includes(product)));
    for (const row of rows) row.element.hidden = !shownRows.has(row);
    const shown = shownRows.size;
    directory.querySelector("[data-directory-count]")!.textContent = shown === rows.length ? `All ${articles(rows.length)}` : `${shown} of ${articles(rows.length)}`;
    const empty = directory.querySelector<HTMLElement>(".directory-empty")!;
    empty.hidden = shown > 0;
    empty.querySelector<HTMLElement>("[data-docs-search]")!.dataset.docsSearch = input.value.trim();
    for (const button of productButtons) {
      button.setAttribute("aria-pressed", String(button.dataset.productFilter === product));
      button.querySelector("[data-filter-count]")!.textContent = String(matching.filter((row) => row.products.includes(button.dataset.productFilter!)).length);
    }
    for (const button of letterButtons) button.setAttribute("aria-pressed", String(button.dataset.letterFilter === letter));
    hideEmpty(directory, "[data-article-part], [data-directory-group]");
    const url = new URL(location.href);
    for (const [key, value] of [["q", input.value], ["product", product], ["letter", letter.toLowerCase()]]) {
      if (value) url.searchParams.set(key, value); else url.searchParams.delete(key);
    }
    history.replaceState(history.state, "", url);
  };
  input.addEventListener("input", update);
  productButtons.forEach((button) => button.addEventListener("click", () => { product = product === button.dataset.productFilter ? "" : button.dataset.productFilter!; update(); }));
  letterButtons.forEach((button) => button.addEventListener("click", () => { letter = letter === button.dataset.letterFilter ? "" : button.dataset.letterFilter!; update(); }));
  directory.querySelector("[data-directory-reset]")?.addEventListener("click", () => { input.value = ""; product = ""; letter = ""; update(); input.focus(); });
  update();
}

const topic = document.querySelector<HTMLElement>("[data-topic-articles]");
const tools = topic?.querySelector<HTMLElement>("[data-topic-tools]");
if (topic && tools) {
  const input = tools.querySelector<HTMLInputElement>("input")!;
  const rows = rowsIn(topic);
  tools.hidden = false;
  const update = () => {
    const query = normalize(input.value.trim());
    for (const row of rows) row.element.hidden = !row.title.includes(query);
    const shown = rows.filter((row) => !row.element.hidden).length;
    tools.querySelector("[data-topic-count]")!.textContent = shown === rows.length ? `All ${articles(rows.length)}` : `${shown} of ${articles(rows.length)}`;
    topic.querySelector<HTMLElement>("[data-topic-empty]")!.hidden = shown > 0;
    hideEmpty(topic, "[data-article-part]");
  };
  input.addEventListener("input", update);
  update();
}
