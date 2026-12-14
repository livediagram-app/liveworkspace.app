// A remote cursor's glide (liveworkspace/docs/specs/011-workbench/peer-activity.md "Cursors glide and rest"): the
// room sends a peer's position up to 30 times a second, and drawing each one where it lands reads as a series of
// jumps. The cursor instead eases from where it is drawn towards the newest position, reaching it in about GLIDE_MS.

export type GlidePoint = { x: number; y: number };

/** About how long a cursor takes to reach a new position. */
export const GLIDE_MS = 90;
/** A cursor that has not moved for this long rests at low opacity, until it moves again. */
export const CURSOR_REST_MS = 10_000;
/** Closer than this (canvas px) the glide is done and snaps onto the target. */
const SNAP_PX = 0.25;

/**
 * One frame of the glide: `dtMs` after `from` was drawn, where it is drawn now. Exponential easing (fast, then
 * settling), with the time constant a third of `glideMs`, so 95% of the way is covered by `glideMs`. Done once it is
 * within a quarter pixel, or at once with no time to glide over (`glideMs` 0: reduced motion).
 */
export function glideStep(
  from: GlidePoint,
  to: GlidePoint,
  dtMs: number,
  glideMs: number = GLIDE_MS,
): GlidePoint & { done: boolean } {
  if (glideMs <= 0) return { x: to.x, y: to.y, done: true };
  const k = 1 - Math.exp(-Math.max(0, dtMs) / (glideMs / 3));
  const x = from.x + (to.x - from.x) * k;
  const y = from.y + (to.y - from.y) * k;
  if (Math.abs(to.x - x) < SNAP_PX && Math.abs(to.y - y) < SNAP_PX) {
    return { x: to.x, y: to.y, done: true };
  }
  return { x, y, done: false };
}

/** Whether this screen asks for less motion: the device's setting, or the editor's Reduce Motion on the root. */
export function prefersReducedMotion(): boolean {
  if (typeof document === 'undefined') return true;
  if (document.documentElement.classList.contains('reduce-motion')) return true;
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}
