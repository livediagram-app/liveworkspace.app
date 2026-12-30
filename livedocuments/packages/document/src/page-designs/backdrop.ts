// The plate under a text (docs/specs/011-theme/page-designs.md "Backdrop per text box"): one shape for the guard's
// scrims and the plates a text pinned On asks for, and those pinned plates on a page that wears no design. Pure.
import type { Element } from '../index';
import type { PageRect } from '../page';
import { backdropOf } from '../text-backdrop';
import type { DesignScrim } from '@liveworkspace/page-designs/render';

// The plate's reach past the text box, and its strength.
export const SCRIM_PAD = 14;
export const SCRIM_OPACITY = 0.82;

type Box = { x: number; y: number; width: number; height: number };

/** The plate under a text box, in page px, in the page's own tone `fill`. */
export function plateUnder(t: Box, rect: PageRect, fill: string): DesignScrim {
  return {
    x: t.x - rect.x - SCRIM_PAD,
    y: t.y - rect.y - SCRIM_PAD,
    width: t.width + SCRIM_PAD * 2,
    height: t.height + SCRIM_PAD * 2,
    fill,
    opacity: SCRIM_OPACITY,
  };
}

type Words = Box & { label?: string };

/** Whether a text has words and its centre is on the page: the texts a plate may serve. */
export function textOnPage(t: Words, rect: PageRect): boolean {
  if (!t.label?.trim()) return false;
  const cx = t.x + t.width / 2 - rect.x;
  const cy = t.y + t.height / 2 - rect.y;
  return cx >= 0 && cy >= 0 && cx <= rect.width && cy <= rect.height;
}

/** Whether any element is a text pinned On, so a page with no design may still draw a plate (cheap: one pass). */
export function anyBackdropOn(elements: readonly Element[]): boolean {
  return elements.some((el) => backdropOf(el) === 'on');
}

/** The plates the texts pinned On ask for on a page that wears no design, and their ids. */
export function pinnedPlates(
  rect: PageRect,
  elements: readonly Element[],
  fill: string,
): { scrims: DesignScrim[]; plated: string[] } {
  const scrims: DesignScrim[] = [];
  const plated: string[] = [];
  for (const el of elements) {
    if (backdropOf(el) !== 'on') continue;
    const t = el as unknown as Words & { id: string };
    if (!textOnPage(t, rect)) continue;
    scrims.push(plateUnder(t, rect, fill));
    plated.push(t.id);
  }
  return { scrims, plated };
}
