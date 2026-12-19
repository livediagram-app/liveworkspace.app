// Where focus goes back to as a popover closes: its anchor, or, where the anchor is a place that holds a control (a
// pinned tool's place in the bar, which outlives the button the tool redraws as its state changes; Work Tracker 1988),
// the control inside it.
const CONTROL = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

/** The control to focus for `anchor`: itself when it is one, else the first control inside it, else itself. */
export function anchorControl(anchor: HTMLElement): HTMLElement {
  if (anchor.matches(CONTROL)) return anchor;
  return anchor.querySelector<HTMLElement>(CONTROL) ?? anchor;
}

/** Focuses `anchor`'s control (anchorControl). */
export function focusControl(anchor: HTMLElement | null | undefined, preventScroll = true): void {
  if (anchor) anchorControl(anchor).focus({ preventScroll });
}
