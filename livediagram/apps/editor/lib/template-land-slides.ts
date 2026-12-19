// The slides a template seeded belong to that template's land (docs/specs/012-collaboration/presentation-mode.md "A
// template's slides follow its land", Work Tracker 1962). The tabs' undo history holds only the tabs, so the deck
// follows the land by watching its tab: once none of the elements the template landed is on the tab (the land was
// undone), its slides that show nothing there are parked out of the deck; once they are back (redone), the parked
// slides return to the places they had. Slides the person made by hand are never touched. Pure: useSlideDeck keeps
// one land per tab and commits what this answers.
import { resolveSlide, type Deck, type Slide, type Tab } from '@livediagram/document';

export type TemplateLand = {
  tabId: string;
  /** The ids of the elements the template put on the tab. */
  landed: ReadonlySet<string>;
  /** The slides it seeded, by id. */
  slideIds: ReadonlySet<string>;
  /** Whether the landed elements have been on the tab yet: a land is only followed once it has been seen. */
  seen: boolean;
  /** Slides taken out while the land was undone, each with the place it had in the deck. */
  parked: readonly { slide: Slide; at: number }[];
};

export function newTemplateLand(
  tabId: string,
  landed: readonly string[],
  slides: readonly Slide[],
): TemplateLand {
  return {
    tabId,
    landed: new Set(landed),
    slideIds: new Set(slides.map((s) => s.id)),
    seen: false,
    parked: [],
  };
}

/**
 * The deck and the land after the tab as it is now: the same objects when nothing changes. A tab that is gone
 * changes nothing (deleting a tab has its own story).
 */
export function followTemplateLand(
  deck: Deck,
  land: TemplateLand,
  tab: Tab | undefined,
): { deck: Deck; land: TemplateLand } {
  if (!tab) return { deck, land };
  const onTab = tab.elements.some((el) => land.landed.has(el.id));
  if (onTab) {
    if (land.parked.length === 0)
      return land.seen ? { deck, land } : { deck, land: { ...land, seen: true } };
    // Redone: the parked slides go back to their places, in the order they had.
    const held = new Set(deck.slides.map((s) => s.id));
    const slides = [...deck.slides];
    for (const { slide, at } of land.parked) {
      if (held.has(slide.id)) continue;
      slides.splice(Math.min(at, slides.length), 0, slide);
    }
    return { deck: { slides }, land: { ...land, seen: true, parked: [] } };
  }
  if (!land.seen || land.parked.length > 0) return { deck, land };
  // Undone: the land's slides that show nothing on the tab now are parked, with their places.
  const parked: { slide: Slide; at: number }[] = [];
  deck.slides.forEach((slide, at) => {
    if (land.slideIds.has(slide.id) && resolveSlide(slide, tab).length === 0) {
      parked.push({ slide, at });
    }
  });
  if (parked.length === 0) return { deck, land };
  const gone = new Set(parked.map((p) => p.slide.id));
  return {
    deck: { slides: deck.slides.filter((s) => !gone.has(s.id)) },
    land: { ...land, parked },
  };
}
