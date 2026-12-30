// The site's Page Transition played from the editor's side (docs/specs/004-interface-design/site-editor.md "Page
// transitions on the canvas", "Preview"; docs/specs/030-site/theme-studio.md "Page Transitions"): on the canvas's page
// frame, or Preview's iframe, the old page plays the transition's way out, the change is made (the new page drawn and
// fitted), then the new page plays its way in where it landed. The same keyframes as the published page's View
// Transition (pageTransitionPlan), with the Web Animations API on the one box, so the chrome around it never fades.
// At once with None, under reduced motion (the system's or the editor's own) or where the box cannot animate.
import {
  pageTransitionPlan,
  webAnimation,
  type SiteTheme,
  type TransitionDirection,
  type TransitionHalf,
} from '@livesites/design/site';
import { prefersReducedMotion } from '@liveworkspace/workbench/lib/motion-preference';

/** The way out's longest, ms: the old page is gone before the new one is drawn, so a cross-fade's out half, which the
 *  published page plays under the new one, is kept short here. */
export const OUT_MAX_MS = 200;

/** The running change: a new one takes over, so a quick run of presses never stacks animations. */
let running = 0;

const still = (h: TransitionHalf) => JSON.stringify(h.frames[0]) === JSON.stringify(h.frames[1]);

/** Which way a change goes: to a page later in the order is forward. */
export function transitionDirection(
  order: readonly string[],
  from: string | null,
  to: string,
): TransitionDirection {
  const a = from ? order.indexOf(from) : -1;
  const b = order.indexOf(to);
  return a >= 0 && b >= 0 && b < a ? 'back' : 'forward';
}

/** Plays `theme`'s page transition on the box `box()` finds around `change`, which makes the change and resolves once
 *  the new page is drawn where it stays. `box` is read before and after, as the change may replace it. */
export async function playPageChange(opts: {
  theme: Pick<SiteTheme, 'transition' | 'transitionSpeed'>;
  direction: TransitionDirection;
  box: () => HTMLElement | null;
  change: () => void | Promise<void>;
}): Promise<void> {
  const plan = pageTransitionPlan(opts.theme, opts.direction);
  const old = opts.box();
  if (!plan || prefersReducedMotion() || !old || typeof old.animate !== 'function') {
    await opts.change();
    return;
  }
  const mine = ++running;
  let out: Animation | null = null;
  if (!still(plan.out)) {
    const { keyframes, options } = webAnimation(plan.out);
    out = old.animate(keyframes, {
      ...options,
      delay: 0,
      duration: Math.min(OUT_MAX_MS, plan.out.duration),
      fill: 'forwards',
    });
    try {
      await out.finished;
    } catch {
      // Cancelled by a newer change: carry on to the change all the same.
    }
  }
  // Held hidden and untransformed while the change is made: the new page is never seen before its way in, and Fit
  // measures the box at rest, not mid-movement.
  const hold = old.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 1, fill: 'forwards' });
  out?.cancel();
  try {
    await opts.change();
  } finally {
    hold.cancel();
  }
  if (mine !== running) return;
  const box = opts.box();
  if (!box || typeof box.animate !== 'function') return;
  const { keyframes, options } = webAnimation(plan.in);
  // The way in starts at once: the out half has already played.
  const enter = box.animate(keyframes, { ...options, delay: 0 });
  try {
    await enter.finished;
  } catch {
    return;
  }
  // Its resting place: nothing is left transformed or clipped.
  enter.cancel();
}
