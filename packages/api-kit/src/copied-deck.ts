// A copy's slide deck (each product's docs/specs/012-collaboration/presentation-mode.md "Persistence"): the source's
// stored deck with every slide re-pointed at the copy's fresh tab ids, so Make a Copy keeps the slides and their
// speaker notes as Import a copy of the item's file already did. Read without any product's slide type: a deck is
// `{ decks: [{ slides: [{ tabId, ... }] }] }`, and everything but a slide's tab is carried as stored.
//
// A slide whose tab the copy does not take is left out (it would name a tab of the source). A deck that does not read
// as one is dropped rather than carried broken, and a deck left with no slides is none.

type StoredDeck = { decks: { slides: Record<string, unknown>[] }[] };

function readDeck(text: string): StoredDeck | null {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (!raw || typeof raw !== 'object' || !Array.isArray((raw as { decks?: unknown }).decks))
    return null;
  return raw as StoredDeck;
}

// The stored deck with only the slides `keeps` says yes to: null when none is left, the text as it was when every one
// stays or it does not read as a deck.
function deckKeeping(presentation: string | null, keeps: (tabId: unknown) => boolean) {
  const stored = presentation ? readDeck(presentation) : null;
  if (!stored) return presentation;
  let taken = 0;
  let left = 0;
  const decks = stored.decks.map((deck) => {
    if (!Array.isArray(deck?.slides)) return deck;
    const slides = deck.slides.filter((s) => keeps(s?.tabId));
    taken += deck.slides.length - slides.length;
    left += slides.length;
    return { ...deck, slides };
  });
  if (taken === 0) return presentation;
  return left > 0 ? JSON.stringify({ ...stored, decks }) : null;
}

/** A deleted tab's slides taken out of the item's stored deck (presentation-mode.md "A deleted tab's slides"), with
 *  their speaker notes. */
export const deckWithoutTab = (presentation: string | null, tabId: string): string | null =>
  deckKeeping(presentation, (id) => id !== tabId);

/**
 * The daily upkeep's share of the same: the slides of every tab the document no longer has leave its stored deck.
 * Called only while nobody has the document open, so no editor's undo or unsaved new tab still needs them. Answers
 * whether any went. A document with no tab stored is left alone.
 */
export async function dropGoneTabSlides(db: D1Database, documentId: string): Promise<boolean> {
  const stored = await db
    .prepare('SELECT presentation FROM document WHERE id = ?')
    .bind(documentId)
    .first<{ presentation: string | null }>();
  const presentation = stored?.presentation ?? null;
  if (presentation === null) return false;
  const { results } = await db
    .prepare('SELECT tab_id FROM document_tabs WHERE document_id = ?')
    .bind(documentId)
    .all<{ tab_id: string }>();
  const tabs = new Set<unknown>(results.map((r) => r.tab_id));
  if (tabs.size === 0) return false;
  const next = deckKeeping(presentation, (id) => tabs.has(id));
  if (next === presentation) return false;
  await db
    .prepare('UPDATE document SET presentation = ? WHERE id = ?')
    .bind(next, documentId)
    .run();
  return true;
}

export function copiedDeck(
  presentation: string | null | undefined,
  tabIdMap: ReadonlyMap<string, string>,
): string | null {
  if (!presentation) return null;
  const stored = readDeck(presentation);
  if (!stored) return null;
  let slides = 0;
  const decks = stored.decks.map((deck) => {
    const kept: Record<string, unknown>[] = [];
    for (const slide of Array.isArray(deck?.slides) ? deck.slides : []) {
      const tabId = slide && typeof slide === 'object' ? slide.tabId : undefined;
      const next = typeof tabId === 'string' ? tabIdMap.get(tabId) : undefined;
      if (next) kept.push({ ...slide, tabId: next });
    }
    slides += kept.length;
    return { ...deck, slides: kept };
  });
  return slides > 0 ? JSON.stringify({ ...stored, decks }) : null;
}
