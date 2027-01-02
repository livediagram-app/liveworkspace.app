// The ground a page has at its very top (docs/specs/004-interface-design/device-preview.md "The strip under the
// camera"): what a phone's browser would carry up behind its status bar. Read from the page as it is drawn, on the
// canvas and in the Preview alike: the first thing right across the page's top with a colour of its own, a colour seen
// through laid over what is behind it. A gradient gives its colour nearest the top, a picture the tint over it or the
// ground behind it. Reads layout: call it when the page changes, never on a scroll.

/** How much of the page's width something must cover to be its ground, and how near its top it must start, as a part of
 *  that width: a card set in from the edges is not the ground. */
const ACROSS = 0.98;
const AT_TOP = 0.005;

type Layer = { color: string; solid: boolean };

/** One computed colour's opacity: 1 unless it says otherwise (`rgba(0, 0, 0, 0.5)`, `color(srgb 0 0 0 / 0.5)`). */
function opacityOf(color: string): number {
  if (!color || color === 'transparent') return 0;
  const said =
    /\/\s*([\d.]+)(%?)\s*\)$/.exec(color) ?? /^rgba\(.*,\s*([\d.]+)(%?)\s*\)$/.exec(color);
  return said ? Number(said[1]) / (said[2] ? 100 : 1) : 1;
}

/** A gradient's colour nearest the top: its first, or its last where it runs upwards. */
function gradientTop(image: string): string | null {
  const run = /^linear-gradient\((?:(-?[\d.]+)deg,)?/.exec(image);
  if (!run) return null;
  const colors = image.match(/(?:rgba?|color|oklch|oklab|lab|lch|hsla?)\([^()]*\)/g);
  if (!colors) return null;
  const upwards = run[1] !== undefined && Math.cos((Number(run[1]) * Math.PI) / 180) > 0.01;
  return (upwards ? colors.at(-1) : colors[0]) ?? null;
}

/** What `el` itself is painted, or null for nothing. */
function paintOf(el: Element): Layer | null {
  const css = el.ownerDocument.defaultView?.getComputedStyle(el);
  if (!css) return null;
  const color = gradientTop(css.backgroundImage ?? '') ?? css.backgroundColor;
  const opacity = opacityOf(color);
  return opacity > 0 ? { color, solid: opacity >= 1 } : null;
}

const sticks = (el: Element): boolean =>
  el.ownerDocument.defaultView?.getComputedStyle(el).position === 'sticky';

/** The page's ground at its top as a CSS `background`, or null where there is none to read. */
export function pageGround(page: Element): string | null {
  const whole = page.getBoundingClientRect();
  const layers: Layer[] = [];
  /** From the front to the back; true once something solid hides the rest. */
  const look = (el: Element): boolean => {
    for (const child of el.children) {
      const box = child.getBoundingClientRect();
      if (box.height === 0 || box.width < whole.width * ACROSS) continue;
      // A header that stays in view is at the top of a page scrolled away from it.
      if (Math.abs(box.top - whole.top) > whole.width * AT_TOP && !sticks(child)) continue;
      if (look(child)) return true;
    }
    const paint = paintOf(el);
    if (paint) layers.push(paint);
    return paint?.solid === true;
  };
  look(page);
  const back = layers.pop();
  if (!back) return null;
  return [...layers.map((l) => `linear-gradient(${l.color},${l.color})`), back.color].join(',');
}
