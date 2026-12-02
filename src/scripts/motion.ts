// Motion for page scripts: the site's CSS motion tokens as GSAP eases and durations, and GSAP
// itself, loaded on demand.
//
// CSS comes first. GSAP (gsap 3.15.1 from npm, served from this site) is only for effects that need
// measuring (Flip), sequencing or clean interruption, and it never belongs in a page's first load:
// get it through loadGsap() or loadFlip() when the reader does what the effect answers (a chip
// press, a keystroke), never with a static `import … from "gsap"`. Importing this module is cheap;
// it loads nothing until one of those functions runs. `npm run build` fails when a page's first-load
// scripts contain GSAP (scripts/check-site.mjs), and scripts/motion.test.mjs keeps the numbers
// below equal to the --bd-ease-* and --bd-dur-* tokens in src/styles/custom.css.
//
// Not used on this site: ScrollTrigger, SplitText, Observer, CustomEase (and no Lenis).

/** A CSS cubic-bezier() as an ease function for GSAP: progress 0…1 in, eased progress out. */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number) {
  const at = (a: number, b: number, s: number) => 3 * (1 - s) * (1 - s) * s * a + 3 * (1 - s) * s * s * b + s * s * s;
  return (t: number) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    // x grows with s (CSS keeps x1 and x2 within 0…1), so halving the interval finds the s whose x is t.
    let lo = 0;
    let hi = 1;
    let s = t;
    for (let i = 0; i < 24; i += 1) {
      s = (lo + hi) / 2;
      if (at(x1, x2, s) < t) lo = s;
      else hi = s;
    }
    return at(y1, y2, s);
  };
}

/** --bd-ease-standard, --bd-ease-enter and --bd-ease-exit. */
export const ease = {
  standard: cubicBezier(0.2, 0, 0, 1),
  enter: cubicBezier(0.05, 0.7, 0.1, 1),
  exit: cubicBezier(0.3, 0, 0.8, 0.15),
};

/** --bd-dur-fast, --bd-dur-base and --bd-dur-slow, in seconds as GSAP counts them. */
export const dur = { fast: 0.15, base: 0.24, slow: 0.4 };

/** Whether the reader asks for reduced motion. Read it when an effect starts: it can change while the page is open. */
export const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

type Gsap = typeof import("gsap").gsap;
type FlipPlugin = typeof import("gsap/Flip").Flip;

let core: Promise<Gsap> | undefined;
let flip: Promise<{ gsap: Gsap; Flip: FlipPlugin }> | undefined;

/** GSAP's core, fetched once, on first use. A failed fetch is forgotten, so the next call tries again. */
export function loadGsap() {
  core ??= import("gsap").then(({ gsap }) => gsap, (error) => { core = undefined; throw error; });
  return core;
}

/** GSAP's core and its Flip plugin, registered (the payment methods filter). */
export function loadFlip() {
  flip ??= Promise.all([loadGsap(), import("gsap/Flip")]).then(([gsap, { Flip }]) => {
    gsap.registerPlugin(Flip);
    return { gsap, Flip };
  }, (error) => { flip = undefined; throw error; });
  return flip;
}
