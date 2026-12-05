/** Open native Starlight search and fill its lazily created Pagefind input. */
async function openDocsSearch(query: string) {
  const trigger = document.querySelector<HTMLButtonElement>("site-search [data-open-modal]");
  if (!trigger) return;
  trigger.click();
  /** Return false until the input exists; otherwise apply the query and focus it. */
  const fill = () => {
    const input = document.querySelector<HTMLInputElement>(".pagefind-ui__search-input");
    if (!input) return false;
    input.value = query;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.focus();
    return true;
  };
  if (fill()) return;
  const observer = new MutationObserver(() => { if (fill()) observer.disconnect(); });
  observer.observe(document.querySelector("site-search")!, { childList: true, subtree: true });
  // The search interface loads when search first opens (src/scripts/pagefind-ui-on-open.ts).
  setTimeout(() => observer.disconnect(), 20000);
}

document.querySelectorAll<HTMLElement>("[data-search-controls], [data-docs-search]").forEach((element) => {
  element.hidden = false;
});
document.addEventListener("click", (event) => {
  const button = (event.target as Element).closest<HTMLElement>("[data-docs-search]");
  if (button) { event.preventDefault(); event.stopPropagation(); void openDocsSearch(button.dataset.docsSearch ?? ""); }
});
