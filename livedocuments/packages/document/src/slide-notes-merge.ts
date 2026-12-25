// Two people writing speaker note cards at once (docs/specs/012-collaboration/speaker-note-cards.md "Two people
// writing at once"): a deck save is merged with the stored deck card by card, by card id, against the deck the saving
// editor built on, so another person's cards are never overwritten by an older copy. Pure.
import type { Deck, Slide, StoredPresentation } from './slide-deck';
import { NOTE_CARDS_MAX, slideNoteCards, withNoteCards, type NoteCard } from './slide-notes';

const byId = (cards: readonly NoteCard[]) => new Map(cards.map((c) => [c.id, c]));

/**
 * One slide's cards merged by id: `mine` is the saving editor's list, `base` the list it built on, `theirs` the
 * stored list. A card `mine` changed (or added) keeps `mine`'s text; one it left as in `base` takes `theirs`' (and
 * goes when `theirs` removed it); one `mine` removed goes unless `theirs` changed it; one only `theirs` has follows its
 * nearest earlier neighbour in `theirs` that the result holds, else goes first. Order is `mine`'s.
 */
export function mergeNoteCards(
  base: readonly NoteCard[],
  mine: readonly NoteCard[],
  theirs: readonly NoteCard[],
): NoteCard[] {
  const baseOf = byId(base);
  const mineOf = byId(mine);
  const theirsOf = byId(theirs);
  const out: NoteCard[] = [];
  for (const card of mine) {
    const was = baseOf.get(card.id);
    const now = theirsOf.get(card.id);
    if (!was || was.text !== card.text) out.push(card);
    else if (now) out.push(now);
  }
  // Cards `theirs` holds that `mine` does not: added there, or removed here but changed there since.
  theirs.forEach((card, i) => {
    if (mineOf.has(card.id)) return;
    const was = baseOf.get(card.id);
    if (was && was.text === card.text) return;
    let at = 0;
    for (let j = i - 1; j >= 0; j--) {
      const found = out.findIndex((c) => c.id === theirs[j]!.id);
      if (found >= 0) {
        at = found + 1;
        break;
      }
    }
    out.splice(at, 0, card);
  });
  return out.slice(0, NOTE_CARDS_MAX);
}

const sameCards = (a: readonly NoteCard[], b: readonly NoteCard[]) =>
  a.length === b.length && a.every((c, i) => c.id === b[i]!.id && c.text === b[i]!.text);

const slideIn = (deck: Deck | undefined, id: string): Slide | undefined =>
  deck?.slides.find((s) => s.id === id);

/** Whether a slide is left out of the show. */
export const isHiddenSlide = (slide: Slide | undefined): boolean => slide?.hidden === true;

/**
 * `slide` (the saving editor's) with its note cards merged against the cards it was built on and the stored slide's,
 * and Hide in Slides the stored slide's when this editor left it as it was (`baseHidden`; left out, from an editor
 * that does not say, it is `slide`'s). Everything else is `slide`'s, and `slide` itself comes back when nothing of the
 * stored slide's is taken.
 */
export function slideWithMergedNoteCards(
  slide: Slide,
  baseCards: readonly NoteCard[],
  stored: Slide,
  baseHidden?: boolean,
): Slide {
  const own = slideNoteCards(slide);
  const merged = mergeNoteCards(baseCards, own, slideNoteCards(stored));
  const noted = sameCards(merged, own) ? slide : withNoteCards(slide, merged);
  const hidden = isHiddenSlide(slide);
  if (hidden !== baseHidden || hidden === isHiddenSlide(stored)) return noted;
  const { hidden: _was, ...shown } = noted;
  return hidden ? shown : { ...shown, hidden: true };
}

/**
 * The slides only `theirs` holds that the saving editor never had: in neither its deck nor the one it built on, so
 * someone else added them since. One the base holds is a slide this editor took out. A page `mine` already has a slide
 * of (both people pressed Add to Slides) takes no second one.
 */
function slidesAddedByOthers(
  mine: readonly Slide[],
  base: readonly Slide[],
  theirs: readonly Slide[],
): Slide[] {
  const pageOf = (s: Slide) => `${s.tabId}\n${s.pageId}`;
  const known = new Set([...mine, ...base].map((s) => s.id));
  const pages = new Set(mine.filter((s) => s.pageId).map(pageOf));
  return theirs.filter((s) => !known.has(s.id) && !(s.pageId && pages.has(pageOf(s))));
}

/**
 * The deck `mine` with each slide's note cards and Hide in Slides merged against `base` and `theirs` (decks by index, slides by id), and
 * the slides someone else added since `base` kept after its own: an editor that never opened their tab knows nothing
 * of those slides, and its save would take their notes with them. Everything else in the deck is `mine`'s; a slide
 * whose merged cards are `mine`'s own is left as it is.
 */
export function mergePresentationNoteCards(
  mine: StoredPresentation,
  base: StoredPresentation | null,
  theirs: StoredPresentation | null,
): StoredPresentation {
  if (!theirs) return mine;
  return {
    decks: mine.decks.map((deck, d) => {
      const stored = theirs.decks[d];
      const before = base?.decks[d];
      const slides = deck.slides.map((slide) => {
        const now = slideIn(stored, slide.id);
        if (!now) return slide;
        const was = slideIn(before, slide.id);
        const cards = was ? slideNoteCards(was) : [];
        return slideWithMergedNoteCards(slide, cards, now, isHiddenSlide(was));
      });
      const added = slidesAddedByOthers(deck.slides, before?.slides ?? [], stored?.slides ?? []);
      return { slides: [...slides, ...added] };
    }),
  };
}
