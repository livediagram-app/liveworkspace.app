// A painted design as a picture of its own (liveworkspace/docs/specs/011-workbench/page-designs.md "As a picture"): one
// SVG document a page can show as a CSS background image, still or with its layers moving by SMIL, so it needs no
// script, no inline style and no stylesheet of its own (a strict Content Security Policy allows it as a `data:`
// image). The moving document is offered only to a visitor who has not asked for less motion: the page's own CSS picks
// between the two. Pure.
import { n, type LayerMotion } from './draw-kit';
import { pageDesignSvg, type PaintedDesign } from './render';

const EASE = 'calcMode="spline" keySplines=".42 0 .58 1;.42 0 .58 1"';
const LOOP = 'repeatCount="indefinite"';

/** A layer's motion as SMIL, its markup wrapped in the groups that move it. Every motion starts from rest (the still
 *  frame) and keeps the same paths, durations and easing as the screen's CSS keyframes. */
export function motionMarkup(
  svg: string,
  m: LayerMotion,
  size: { width: number; height: number },
): string {
  const [ox, oy] = m.origin ?? [size.width / 2, size.height / 2];
  const s = `${n(m.seconds)}s`;
  const at = `${n(ox)} ${n(oy)}`;
  switch (m.kind) {
    case 'drift': {
      // There and back, eased, as the screen's `alternate` drift: one way is a loop.
      const to = `${n(m.x ?? 0)} ${n(m.y ?? 0)}`;
      return `<g>${svg}<animateTransform attributeName="transform" type="translate" values="0 0;${to};0 0" keyTimes="0;.5;1" ${EASE} dur="${n(m.seconds * 2)}s" ${LOOP}/></g>`;
    }
    case 'pan':
      return `<g>${svg}<animateTransform attributeName="transform" type="translate" values="0 0;${n(m.x ?? 0)} ${n(m.y ?? 0)}" dur="${s}" ${LOOP}/></g>`;
    case 'spin':
      return `<g>${svg}<animateTransform attributeName="transform" type="rotate" values="0 ${at};${n(m.turn ?? 360)} ${at}" dur="${s}" ${LOOP}/></g>`;
    case 'swing':
      return `<g>${svg}<animateTransform attributeName="transform" type="rotate" values="0 ${at};${n(m.turn ?? 6)} ${at};0 ${at}" keyTimes="0;.5;1" ${EASE} dur="${s}" ${LOOP}/></g>`;
    case 'breathe': {
      // SMIL scales about the origin of its group: moved there, scaled, moved back.
      const k = n(m.scale ?? 1.06);
      return (
        `<g transform="translate(${at})"><g>` +
        `<animateTransform attributeName="transform" type="scale" values="1;${k};1" keyTimes="0;.5;1" ${EASE} dur="${s}" ${LOOP}/>` +
        `<g transform="translate(${n(-ox)} ${n(-oy)})">${svg}</g></g></g>`
      );
    }
    case 'twinkle':
      return `<g>${svg}<animate attributeName="opacity" values="1;.35;1" keyTimes="0;.5;1" ${EASE} dur="${s}" ${LOOP}/></g>`;
  }
}

/** Whether a painted design has a layer that moves. */
export const designMoves = (d: Pick<PaintedDesign, 'layers'>): boolean =>
  d.layers.some((l) => !!l.motion);

/**
 * The design as one SVG document, `width` by `height`, its own ids prefixed by `idPrefix`. `animate` moves each
 * moving layer (SMIL) at the design's speed; else it is the still frame every export draws. The document fills
 * whatever box shows it and is cropped to it, centred (`slice`), as a background's `cover` would.
 */
export function pageDesignDocument(
  d: PaintedDesign,
  options: { animate?: boolean; idPrefix?: string } = {},
): string {
  const moving =
    options.animate && designMoves(d)
      ? {
          ...d,
          layers: d.layers.map((l) =>
            l.motion
              ? {
                  ...l,
                  svg: motionMarkup(
                    l.svg,
                    { ...l.motion, seconds: l.motion.seconds / Math.max(0.25, d.speed) },
                    d,
                  ),
                }
              : l,
          ),
        }
      : d;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n(d.width)} ${n(d.height)}" width="${n(d.width)}" height="${n(d.height)}" preserveAspectRatio="xMidYMid slice">` +
    pageDesignSvg(moving, { x: 0, y: 0 }, [], options.idPrefix ?? '') +
    `</svg>`
  );
}

/** An SVG document as a `data:` URL for CSS's `url()`: double quotes turned single (when the markup has no single
 *  quote of its own, else escaped) and only what a URL cannot hold escaped, so it stays near the markup's own size.
 *  Safe inside `url("…")`. */
export function svgDataUrl(svg: string): string {
  const swap = !svg.includes("'");
  const body = svg.replace(/[%'"#<>{}|\\^`\n\r\t]|[^\x20-\x7e]/gu, (ch) =>
    ch === '"' ? (swap ? "'" : '%22') : ch === "'" ? '%27' : encodeURIComponent(ch),
  );
  return `data:image/svg+xml,${body}`;
}
