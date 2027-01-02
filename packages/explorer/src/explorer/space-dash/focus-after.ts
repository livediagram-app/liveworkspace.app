// Where keyboard focus goes when a widget is taken off a space's Dashboard by its own X (one-explorer.md "Upgrade to
// Pro"): the next widget's heading, in the page's order, else the one before, else the page's own heading, so it is
// never lost with the button that was pressed.

import { flushSync } from 'react-dom';

/** `remove` takes the widget off, and runs first: focus scrolls to its target, which must already be where it will stay.
 *  `first`: the widget the eye meets next whatever the page's order says (the top of a phone's default stack). */
export function focusAfterWidget(
  grid: HTMLElement | null,
  id: string,
  first: string | null,
  remove: () => void,
): void {
  const all = [...(grid?.querySelectorAll<HTMLElement>('[data-space-widget]') ?? [])];
  const at = all.findIndex((w) => w.dataset.spaceWidget === id);
  const next = [
    ...all.filter((w) => w.dataset.spaceWidget === first),
    ...all.slice(at + 1),
    ...all.slice(0, Math.max(at, 0)).reverse(),
  ];
  flushSync(remove);
  const heading =
    next.map((w) => w.querySelector<HTMLElement>('h2')).find(Boolean) ??
    document.querySelector<HTMLElement>('h1');
  if (!heading) return;
  // Focusable for this moment only, so a later click on the heading doesn't take focus.
  if (!heading.hasAttribute('tabindex')) {
    heading.tabIndex = -1;
    heading.addEventListener('blur', () => heading.removeAttribute('tabindex'), { once: true });
  }
  heading.focus();
}
