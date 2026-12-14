// AI on selected text in an article or a flashcard (docs/specs/007-editor/ai-text-actions.md "The suggestion",
// "Collaborators"; blueprint "Behaviour and state", "Article"): the selection's words marked in place while the card
// shows the suggestion (new words in place would lay the pages out again as they come and go, D112), written as one
// transaction on Accept and committed straight away, so collaborators see it then. A block a collaborator is writing
// in is never written: Accept says who, and the suggestion stays.
import { markAiSuggestion } from '@liveworkspace/workbench/components/label-editor/ai-suggestion-highlight';
import { articleAiPick, articleAiReplace, type ArticleAiPick } from '@/lib/article/article-ai-text';
import type { ArticleEditorHandle } from '@/lib/article/article-editor-store';
import { articleHoldsOf } from '@liveworkspace/workbench/lib/article/article-holds-store';
import type { KeptBlock } from '@/lib/ai-text/ai-text-keep';
import type { AiTextSurface } from './ai-text-surface';
import { AI_TEXT_WORDS } from './ai-text-words';

type At = Omit<ArticleAiPick, 'blocks'> & { ids: string[] };

const idsOf = (blocks: readonly KeptBlock[]): string[] =>
  blocks.flatMap((b) => {
    const id = (b.keep as { attrs?: { id?: unknown } } | undefined)?.attrs?.id;
    return typeof id === 'string' ? [id] : [];
  });

/** Who holds one of the blocks, if anyone. */
export function articleAiHolder(flow: string, ids: readonly string[]): string | null {
  const hold = articleHoldsOf(flow).find((h) => ids.includes(h.blockId));
  return hold ? hold.name || 'Someone' : null;
}

export function articleAiSurface(handle: ArticleEditorHandle): AiTextSurface<At> {
  return {
    inPlace: false,
    pick: () => {
      const pick = articleAiPick(handle.state());
      if ('why' in pick) return pick;
      markAiSuggestion(handle.domRange(pick.from, pick.to));
      const { blocks, ...rest } = pick;
      return { blocks, at: { ...rest, ids: idsOf(blocks) } };
    },
    show: () => ({ overflows: false }),
    showOriginal: () => {},
    accept: ({ at }, blocks) => {
      const holder = articleAiHolder(handle.flow, at.ids);
      if (holder) return { ok: false, why: AI_TEXT_WORDS.held(holder) };
      const before = handle.state().doc;
      if (!handle.run(articleAiReplace(at, blocks)))
        return { ok: false, why: AI_TEXT_WORDS.changed };
      // The holds plugin refuses a transaction into a block a collaborator has just taken.
      if (handle.state().doc === before) return { ok: false, why: AI_TEXT_WORDS.heldSomeone };
      markAiSuggestion(null);
      handle.flush();
      return { ok: true };
    },
    discard: () => {
      markAiSuggestion(null);
      handle.focus();
    },
  };
}
