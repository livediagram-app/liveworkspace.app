// Speaker notes as passages (liveworkspace/docs/specs/020-ask/ask.md "What is sent"): a slide's notes are not an
// element's words, so an editor with notes hands them here, one passage a slide, trimmed so all of them fit what the
// element passages leave of the input budget. Pure, and linear in the notes' text.
import { ASK_MAX_ONE_PASSAGE_CHARS, ASK_MAX_PASSAGE_CHARS } from '../limits';
import type { AskPassage } from '../passages';

/** One slide's notes as the editor holds them. */
export type NoteSource = {
  /** Unique in the item (the slide's id). */
  id: string;
  /** The tab the slide draws from, and its name as people see it. */
  tabId: string;
  tabName: string;
  /** The slide's name ("Slide 3", or its own). */
  title: string;
  text: string;
};

/** The notes always get at least this share of the input budget, however full the elements already are. */
export const ASK_NOTES_MIN_SHARE = 0.25;

/** The characters of passage text the held passages take once each is cut to one passage's bound. */
export function heldChars(held: readonly AskPassage[]): number {
  let total = 0;
  for (const p of held) total += Math.min(p.text.trim().length, ASK_MAX_ONE_PASSAGE_CHARS);
  return total;
}

/**
 * The notes' passages, in the notes' order. What `held` (the element passages) leaves of ASK_MAX_PASSAGE_CHARS, and
 * never less than ASK_NOTES_MIN_SHARE of it, is shared evenly: a short note keeps all its words and hands what it
 * does not use to the longer ones, which are each cut to the same length. A note with no words gives none.
 */
export function notePassages(
  notes: readonly NoteSource[],
  held: readonly AskPassage[] = [],
): AskPassage[] {
  const read = notes
    .map((note) => ({ note, text: note.text.trim() }))
    .filter((entry) => entry.text !== '');
  if (read.length === 0) return [];
  let left = Math.max(
    ASK_MAX_PASSAGE_CHARS - heldChars(held),
    Math.floor(ASK_MAX_PASSAGE_CHARS * ASK_NOTES_MIN_SHARE),
  );
  // Shortest first: each takes the lesser of its length and an even share of what is left for it and the rest.
  const lengths = read
    .map((entry, at) => ({ at, size: Math.min(entry.text.length, ASK_MAX_ONE_PASSAGE_CHARS) }))
    .sort((a, b) => a.size - b.size || a.at - b.at);
  const allowed = new Map<number, number>();
  lengths.forEach(({ at, size }, k) => {
    const take = Math.min(size, Math.floor(left / (lengths.length - k)));
    allowed.set(at, take);
    left -= take;
  });
  const out: AskPassage[] = [];
  read.forEach(({ note, text }, at) => {
    const cut = text.slice(0, allowed.get(at) ?? 0).trimEnd();
    if (cut === '') return;
    out.push({
      id: `${note.tabId}:notes:${note.id}`,
      tabId: note.tabId,
      tabName: note.tabName,
      elementId: null,
      kind: 'Speaker Notes',
      title: note.title,
      text: cut,
    });
  });
  return out;
}
