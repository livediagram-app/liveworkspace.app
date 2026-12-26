// A margin note's words (livedocuments' docs/specs/007-editor/article-pages.md "Comments and actions", liveknowledge's
// docs/specs/030-knowledgebase/page-comments.md "Comments on the writing"): the words a comment or an action is on
// carry its `note` mark, so a note's own name in a list of threads and actions is those words, quoted. A marker
// element has no label of its own, so without them every row on an article read "Untitled". Pure.

/** The most of a note's words an anchor quotes (the MCP's `anchor.text`, the Comments list). */
import { cutText } from '@liveworkspace/model-core/text-cut';
export const NOTE_ANCHOR_MAX = 280;

/** The most of a note's words a list row's title quotes: a title, not the whole passage. */
export const NOTE_LABEL_MAX = 80;

type Articles = Readonly<Record<string, { blocks: readonly unknown[] }>>;
type Run = { text?: string; note?: string };

/** Every note's words in the writing, in the writing's order, each cut to NOTE_ANCHOR_MAX. One pass. */
export function noteAnchorTexts(articles: Articles): Map<string, string> {
  const out = new Map<string, string>();
  // The notes already cut: one an emoji left a character short takes no more words.
  const full = new Set<string>();
  for (const doc of Object.values(articles))
    for (const b of doc.blocks as { runs?: Run[] }[])
      for (const r of b.runs ?? []) {
        if (!r.note || !r.text) continue;
        if (full.has(r.note)) continue;
        const words = (out.get(r.note) ?? '') + r.text;
        if (words.length >= NOTE_ANCHOR_MAX) full.add(r.note);
        out.set(r.note, cutText(words, NOTE_ANCHOR_MAX));
      }
  return out;
}

/** A note's row title: its words quoted, cut to NOTE_LABEL_MAX. Undefined for a note with no words (detached). */
export function noteQuoteLabel(words: string | undefined): string | undefined {
  const quote = words?.trim();
  if (!quote) return undefined;
  const cut =
    quote.length > NOTE_LABEL_MAX ? `${cutText(quote, NOTE_LABEL_MAX - 1).trimEnd()}…` : quote;
  return `“${cut}”`;
}

type LabelledRow = { elementId: string; elementLabel: string };

/**
 * The Inbox rows of a tab with each margin note's thread and action titled by its words (`noteQuoteLabel`), read
 * from `articles` only when a row is a note's. A detached note keeps its label. Returns `rows` itself when no row is
 * a note's, so a tab without notes reads no writing.
 */
export function withNoteQuotes<
  T extends { threads: readonly LabelledRow[]; actions: readonly LabelledRow[] },
>(rows: T, elements: readonly { id: string; type: string }[], articles: () => Articles): T {
  const notes = new Set(elements.filter((el) => el.type === 'article-note').map((el) => el.id));
  const bare = (r: LabelledRow) => notes.has(r.elementId);
  if (notes.size === 0 || !(rows.threads.some(bare) || rows.actions.some(bare))) return rows;
  const quotes = noteAnchorTexts(articles());
  const label = <R extends LabelledRow>(r: R): R => {
    const title = bare(r) ? noteQuoteLabel(quotes.get(r.elementId)) : undefined;
    return title ? { ...r, elementLabel: title } : r;
  };
  return { ...rows, threads: rows.threads.map(label), actions: rows.actions.map(label) };
}
