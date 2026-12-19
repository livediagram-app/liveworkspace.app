// The deck's speaker notes as Ask AI reads them (docs/specs/013-workspace/ask-ai.md "What is read"): one note a slide,
// in the deck's order, that slide's cards as one script. A slide whose tab is gone is left out (no tab to open). Pure.
import { notePassages, type NoteSource } from '@liveworkspace/ask/ui';
import type { AskPassage } from '@liveworkspace/ask';
import { noteCardsText, slideName, spokenNoteCards, type Deck } from '@livedocuments/document';

type Named = { id: string; name: string };

export function deckNotes(deck: Deck, tabs: readonly Named[]): NoteSource[] {
  const names = new Map(tabs.map((t) => [t.id, t.name]));
  const out: NoteSource[] = [];
  deck.slides.forEach((slide, index) => {
    const tabName = names.get(slide.tabId);
    if (tabName === undefined) return;
    const text = noteCardsText(spokenNoteCards(slide));
    if (text === '') return;
    out.push({
      id: slide.id,
      tabId: slide.tabId,
      tabName,
      title: slideName(slide, index),
      text,
    });
  });
  return out;
}

/** The deck's speaker notes as passages, trimmed to what `held` (the element passages) leaves of the budget. */
export function deckNotePassages(
  deck: Deck,
  tabs: readonly Named[],
  held: readonly AskPassage[],
): AskPassage[] {
  return notePassages(deckNotes(deck, tabs), held);
}
