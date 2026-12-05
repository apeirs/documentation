// The search field turns into the search dialog (design and motion pass, part 5).
//
// A click on a search field opens Starlight's dialog with showModal(). This module wraps that one
// dialog's showModal(): the dialog opens with its search box exactly over the field that was clicked,
// then moves to its place while a clip widens from the field's outline to the whole panel. Nothing
// scales, so no text stretches on the way. On phones the search icon lies inside the full-screen sheet,
// so the sheet only opens out of the icon. The field is hidden while the dialog is open (opacity, so the
// dialog can still return focus to it), so it reads as the field itself turning into the dialog.
//
// Openings without a field (Ctrl K or ⌘ K), with reduced motion, or before this module has loaded keep
// the fade in src/styles/search.css. src/scripts/pagefind-ui-on-open.ts loads this module with the
// search interface as soon as a reader points at, focuses or presses a search control, so a click on a
// field usually finds it ready, and nothing loads for it before search.

/** What opens search with a click: the header's field or icon, the home and 404 fields, the Try suggestions. */
const TRIGGER = "site-search button[data-open-modal], [data-docs-search]";
/** The dialog's showModal() follows the click in the same task; an older click opened nothing. */
const RECENT_MS = 1000;
/** Pagefind's search box, for the first opening when the interface is still being built. */
const INPUT_HEIGHT = 51;
/** Lets the clip end outside the panel, so its shadow shows while the clip is still on. */
const SHADOW_ROOM = 40;

type Clicked = { element: HTMLElement; rect: DOMRect; radius: number; at: number };
let clicked: Clicked | undefined;

document.addEventListener("click", (event) => {
  // docs-discovery.ts opens search for the home field and the Try suggestions by clicking the header's
  // button from script. That click isn't trusted and must not replace the field the reader clicked.
  if (!event.isTrusted || !(event.target instanceof Element)) return;
  const element = event.target.closest<HTMLElement>(TRIGGER);
  if (!element || element.closest("dialog")) return;
  clicked = { element, rect: element.getBoundingClientRect(), radius: parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0, at: performance.now() };
}, { capture: true });

const px = (value: number) => `${Math.round(value * 10) / 10}px`;

/** The dialog's search box, or where it will be while Pagefind is still building it. */
function searchBox(dialog: HTMLDialogElement) {
  const input = dialog.querySelector(".pagefind-ui__search-input");
  if (input) return input.getBoundingClientRect();
  const area = (dialog.querySelector("#starlight__search") ?? dialog).getBoundingClientRect();
  return new DOMRect(area.left, area.top, area.width, INPUT_HEIGHT);
}

function morph(dialog: HTMLDialogElement, from: Clicked) {
  const panel = dialog.getBoundingClientRect();
  const field = from.rect;
  const inside = field.left >= panel.left && field.right <= panel.right && field.top >= panel.top && field.bottom <= panel.bottom;
  let dx = 0;
  let dy = 0;
  let clip: DOMRect;
  let radius = from.radius;
  if (inside) {
    // Phones: the sheet covers the header, so it opens out of the icon where it is.
    clip = new DOMRect(field.left - panel.left, field.top - panel.top, field.width, field.height);
  } else {
    // The search box starts on the field: same left edge, same vertical centre, the field's width and
    // the box's own height and corners, so its border shows from the first frame.
    const box = searchBox(dialog);
    dx = field.left - box.left;
    dy = field.top + field.height / 2 - (box.top + box.height / 2);
    clip = new DOMRect(box.left - panel.left, box.top - panel.top, field.width, box.height);
    const input = dialog.querySelector(".pagefind-ui__search-input");
    if (input) radius = parseFloat(getComputedStyle(input).borderTopLeftRadius) || radius;
  }
  const start = `inset(${px(clip.top)} ${px(panel.width - clip.right)} ${px(panel.height - clip.bottom)} ${px(clip.left)} round ${px(radius)})`;
  const end = `inset(${px(-SHADOW_ROOM)} round ${px(parseFloat(getComputedStyle(dialog).borderTopLeftRadius) || 0)})`;
  const styles = getComputedStyle(document.documentElement);
  const easing = styles.getPropertyValue("--bd-ease-standard").trim() || "cubic-bezier(0.2, 0, 0, 1)";
  // Longer travel takes a little longer: 280 ms where the sheet opens in place, at most 420 ms.
  const duration = Math.round(Math.min(420, 280 + 0.3 * Math.hypot(dx, dy)));
  from.element.setAttribute("data-docs-morph-source", "");
  const animation = dialog.animate(
    [{ transform: `translate(${px(dx)}, ${px(dy)})`, clipPath: start }, { transform: "translate(0px, 0px)", clipPath: end }],
    { duration, easing },
  );
  // Closed before it settled: go back towards the field while the dialog fades out.
  dialog.addEventListener("close", () => { if (animation.playState === "running") animation.reverse(); }, { once: true });
}

function install(dialog: HTMLDialogElement) {
  if (dialog.hasAttribute("data-docs-morph-ready")) return;
  dialog.setAttribute("data-docs-morph-ready", "");
  const showModal = HTMLDialogElement.prototype.showModal;
  dialog.showModal = function openFromField(this: HTMLDialogElement) {
    const from = clicked && performance.now() - clicked.at < RECENT_MS && clicked.element.isConnected ? clicked : undefined;
    clicked = undefined;
    const move = !!from && typeof this.animate === "function" && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.toggleAttribute("data-docs-morph", move);
    showModal.call(this);
    if (move && from) morph(this, from);
  };
  dialog.addEventListener("close", () => {
    document.querySelectorAll("[data-docs-morph-source]").forEach((element) => element.removeAttribute("data-docs-morph-source"));
  });
}

document.querySelectorAll<HTMLDialogElement>("site-search dialog").forEach(install);
