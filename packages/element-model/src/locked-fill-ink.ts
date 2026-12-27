// The ink a template set on a fill of its own (docs/specs/011-theme/multicolour-themes.md "Where it applies"): a
// poster's night band or a card's coloured disc keeps its fill under every theme (themeLockFill), and the words and
// line icons over it were inked for that fill. Painting the scaffold with a theme gave them the theme's ink instead,
// which vanished on a dark band ("Night Market" dark brown on navy under Sand). So where the theme's ink does not read
// on the locked fill under it and the template's own reads better, the template's own is kept. Pure.
import { contrastRatio, normaliseHex } from './colour-math';
import { isBoxed, type Element } from './element';
import { THEME_LINE_CONTRAST, THEME_TEXT_CONTRAST } from './readable-colour';
import type { ThemedElement } from './themes';

const INKS = [
  ['textColor', THEME_TEXT_CONTRAST],
  ['strokeColor', THEME_LINE_CONTRAST],
] as const;

type Inked = Partial<Record<'fillColor' | 'textColor' | 'strokeColor', string>>;
const locked = (el: Element) => (el as ThemedElement).themeLockFill === true;
// A wash (a floor plan's room tint) shows what is under it, so its words are read on that.
const seeThrough = (el: Element) => ((el as { opacity?: number }).opacity ?? 1) < 1;
const hexOf = (c: string | undefined) => (c ? normaliseHex(c) : null);

/** `after` (the scaffold `before` painted with a theme) with the template's own ink back wherever the theme's does not
 *  read on the locked fill under it. */
export function withInkOnLockedFills<E extends Element>(
  before: readonly E[],
  after: readonly E[],
): E[] {
  if (!before.some(locked)) return [...after];
  // Every box that covers what is drawn after it, as painted.
  const covers = after.map((el) =>
    isBoxed(el) && !seeThrough(el) ? hexOf((el as Inked).fillColor) : null,
  );
  return after.map((el, i) => {
    const own = before[i] as Inked;
    if (!isBoxed(el) || (!own.textColor && !own.strokeColor)) return el;
    // What it is read on: its own locked fill, else the topmost filled box under its middle.
    let at = locked(el) ? i : -1;
    // A filled box carries its label and border itself.
    if (at < 0 && el.type !== 'text' && !((el as ThemedElement).shape === 'icon')) return el;
    const cx = el.x + el.width / 2;
    const cy = el.y + el.height / 2;
    for (let j = i - 1; at < 0 && j >= 0; j -= 1) {
      const under = after[j]!;
      if (covers[j] === null || !isBoxed(under)) continue;
      if (cx < under.x || cx > under.x + under.width) continue;
      if (cy < under.y || cy > under.y + under.height) continue;
      at = j;
    }
    if (at < 0 || !locked(after[at]!)) return el;
    const ground = covers[at]!;
    if (!ground) return el;
    const patch: Inked = {};
    for (const [field, floor] of INKS) {
      // A locked box's border is its edge, not a mark on it.
      if (at === i && field === 'strokeColor') continue;
      const was = hexOf(own[field]);
      const now = hexOf((el as Inked)[field]);
      if (!was || !now || was === now) continue;
      const reads = contrastRatio(now, ground);
      if (reads < floor && contrastRatio(was, ground) > reads) patch[field] = own[field];
    }
    return patch.textColor || patch.strokeColor ? { ...el, ...patch } : el;
  });
}
