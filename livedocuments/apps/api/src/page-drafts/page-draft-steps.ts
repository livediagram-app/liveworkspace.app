// One page made from words (docs/specs/007-editor/describe-a-page.md "Every kind"; blueprint "The asks"), over any
// way of asking the model: Describe a Page's route asks once for the person's words, Describe a Document's for each
// row of its outline (describe-a-document.md "The pages"), and the eval and the recorded replies ask without a
// network. A slide or an infographic page is three asks (its category, its layout from that category, then its words,
// once more on placeholders or a number shown twice); an article or a card is one. Every reply is read as data; nothing is logged here.
import type { ModelRequest } from '@liveworkspace/ai';
import type { PageDraft } from '@livedocuments/api-schema';
import type { PageKind } from '@livedocuments/document';
import {
  chooseCategoryRequest,
  chooseLayoutRequest,
  readCategoryChoice,
  isLaidKind,
  readLayoutChoice,
  readWriting,
  withPlaceholderNote,
  writePageRequest,
  type LayoutOffer,
} from './page-draft-asks';
import { fillLayoutRequest, readLayoutFill, readNotes } from './page-draft-fill';

/** One model call: its text and the model that wrote it, or the refusal to answer in its place. */
export type DraftAsk = (
  request: ModelRequest,
) => Promise<{ text: string; model: string } | { refused: Response }>;

/** What one page's asks came to: the draft (and a slide's notes, when asked for), or why there is none. */
export type PageStep =
  | { draft: PageDraft; model: string; notes?: string }
  | { refused: Response; layout?: string }
  | { offTopic: true }
  | { unreadable: true; layout?: string };

/** A slide or an infographic page laid out from one category of the catalogue (less what `offer` leaves out), the
 *  category picked first, its words written, and with `notes` its speaker notes asked beside them. */
export async function draftLaidPage(
  ask: DraftAsk,
  kind: 'slide' | 'infographic',
  prompt: string,
  opts: { offer?: LayoutOffer; notes?: boolean } = {},
): Promise<PageStep> {
  const picked = await ask(chooseCategoryRequest(kind, prompt, opts.offer));
  if ('refused' in picked) return { refused: picked.refused };
  const read = readCategoryChoice(kind, picked.text, prompt, opts.offer);
  if ('offTopic' in read) return { offTopic: true };
  if ('unreadable' in read) return { unreadable: true };
  const category = read.category.id;
  const chose = await ask(chooseLayoutRequest(kind, prompt, category, opts.offer));
  if ('refused' in chose) return { refused: chose.refused };
  const choice = readLayoutChoice(kind, chose.text, prompt, category, opts.offer);
  if ('offTopic' in choice) return { offTopic: true };
  if ('unreadable' in choice) return { unreadable: true };
  const { layout } = choice;
  const request = fillLayoutRequest(kind, layout, prompt, { notes: opts.notes === true });
  let filled = await ask(request);
  if ('refused' in filled) return { refused: filled.refused, layout: layout.id };
  let fill = readLayoutFill(layout, filled.text, prompt);
  // Placeholders ("[Insert number here]", "N/A") are never laid on a page, nor one number on two cards: asked once
  // more, told so; a second reply that still has some keeps its real words, those slots and cards dropped.
  const faults = (f: NonNullable<typeof fill>) => f.placeholders + f.duplicates;
  if (fill && faults(fill) > 0) {
    const again = await ask(withPlaceholderNote(request, fill.duplicates > 0));
    const reread = 'refused' in again ? null : readLayoutFill(layout, again.text, prompt);
    if (reread && faults(reread) <= faults(fill) && !('refused' in again)) {
      fill = reread;
      filled = again;
    }
  }
  if (!fill) return { unreadable: true, layout: layout.id };
  const notes = opts.notes ? readNotes(filled.text, prompt) : null;
  return {
    draft: {
      kind: 'layout',
      layout: layout.id,
      label: layout.label,
      text: fill.text,
      ...(fill.name ? { name: fill.name } : {}),
    },
    model: filled.model,
    ...(notes ? { notes } : {}),
  };
}

/** An article or a card written as Markdown (`request` the ask, writePageRequest's unless a section's, `read` its
 *  reader). */
export async function draftWrittenPage(
  ask: DraftAsk,
  prompt: string,
  request: ModelRequest,
  read: (text: string, prompt: string) => ReturnType<typeof readWriting> = readWriting,
): Promise<PageStep> {
  let wrote = await ask(request);
  if ('refused' in wrote) return { refused: wrote.refused };
  let writing = read(wrote.text, prompt);
  // As a fill: once more on placeholders, keeping whichever reply has fewer; their lines are dropped either way.
  if ('placeholders' in writing && writing.placeholders > 0) {
    const again = await ask(withPlaceholderNote(request));
    const reread = 'refused' in again ? null : read(again.text, prompt);
    if (
      reread &&
      'placeholders' in reread &&
      reread.placeholders <= writing.placeholders &&
      !('refused' in again)
    ) {
      writing = reread;
      wrote = again;
    }
  }
  if ('offTopic' in writing) return { offTopic: true };
  if ('unreadable' in writing) return { unreadable: true };
  return { draft: { kind: 'writing', markdown: writing.markdown }, model: wrote.model };
}

/** Describe a Page's one page of the tab's kind, from the person's words. */
export function draftPage(ask: DraftAsk, kind: PageKind, prompt: string): Promise<PageStep> {
  return isLaidKind(kind)
    ? draftLaidPage(ask, kind, prompt)
    : draftWrittenPage(ask, prompt, writePageRequest(kind, prompt));
}
