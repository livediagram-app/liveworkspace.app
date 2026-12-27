// A copy of an arrow whose ends stay where the original's are (docs/specs/008-canvas/arrow-to-arrow.md). Two arrows
// pinned to the same anchors are drawn side by side (arrow-endpoint-spread.ts); two riding the same lines at the same
// places are not, so the copy lay exactly over the original and looked as if nothing had happened.
import type { ArrowElement } from './element';

/** How far along its line a riding end moves on the copy, as a share of the line. */
const COPY_SLIDE = 0.1;

type Ends = Pick<ArrowElement, 'from' | 'to'>;

const slid = (t: number): number => (t + COPY_SLIDE <= 1 ? t + COPY_SLIDE : t - COPY_SLIDE);

/** The copy's ends, both moved a little along the lines they ride when neither has left the original's place. */
export function clearOfOriginal(copy: Ends, original: Ends): Ends {
  const { from, to } = copy;
  if (from.kind !== 'on-arrow' || to.kind !== 'on-arrow') return copy;
  const stayed = (['from', 'to'] as const).every((end) => {
    const [a, b] = [copy[end], original[end]];
    return a.kind === 'on-arrow' && b.kind === 'on-arrow' && a.arrowId === b.arrowId && a.t === b.t;
  });
  return stayed ? { from: { ...from, t: slid(from.t) }, to: { ...to, t: slid(to.t) } } : copy;
}
