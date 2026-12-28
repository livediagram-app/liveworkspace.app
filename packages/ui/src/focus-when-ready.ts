/** The most frames to keep trying: about a second. */
const MOST_FRAMES = 60;

/**
 * Focuses what `target` answers once it can take focus: now, or on a later frame when it isn't drawn yet or is still
 * disabled. After a server's answer React may render later than the next frame, so a single try one frame on found the
 * code boxes still disabled, or the next step not there, and focus stayed on the page. It gives way as soon as
 * something else has taken focus.
 */
export function focusWhenReady(target: () => HTMLElement | null | undefined): void {
  const began = document.activeElement;
  let left = MOST_FRAMES;
  const attempt = () => {
    const now = document.activeElement;
    if (now && now !== began && now !== document.body) return;
    const el = target();
    el?.focus();
    // A control disabled while it held focus still reads as focused until the browser next draws, then loses it.
    const took = el && document.activeElement === el && !el.matches(':disabled');
    if (took || left === 0) return;
    left -= 1;
    requestAnimationFrame(attempt);
  };
  attempt();
}
