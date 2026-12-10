// AI on selected text in a label (a slide's or an infographic page's element: docs/specs/007-editor/ai-text-actions.md
// "The suggestion", "Fitting its box"; blueprint "Label", "Fit"): the selection (or the whole label) read as AI text,
// with the characters its box has room for; the suggestion painted in place by the label editor's own session
// (useLabelSuggestion), and kept as one edit that ends the editing. Two people never edit one element (the
// concurrent-selection lock), so nobody else's words are in the way.
import { TEXT_ACTION_MAX_CHARS } from '@livedocuments/api-schema';
import { runsPlainText } from '@liveworkspace/model-core/rich-text';
import type { LabelSuggestion } from '@liveworkspace/workbench/components/label-editor/useLabelSuggestion';
import { aiBlocksToRuns, atLineStart, runsToAiBlocks } from '@/lib/ai-text/label-ai-text';
import { ARTICLE_AI_WORDS } from '@/lib/article/article-ai-words';
import type { AiTextSurface } from './ai-text-surface';

type At = { start: number; end: number; midLine: boolean };

// The share of the box's room the words are asked to stay within: lines rarely fill to the edge.
const LABEL_FIT_SHARE = 0.9;
// The least a budget allows of the selection, so a full box still leaves room to rewrite.
const LABEL_FIT_FLOOR = 0.3;

/**
 * The characters the selected words may take for the label to stay inside its box: the box's area over the area the
 * text takes now (its own width on one line, the box's width over several), as a share of all the characters, less
 * the ones not selected. Undefined when the editor is not laid out.
 */
export function labelCharBudget(
  editor: HTMLElement | null,
  total: number,
  selected: number,
): number | undefined {
  if (!editor || total <= 0) return undefined;
  const range = editor.ownerDocument.createRange();
  range.selectNodeContents(editor);
  const text = range.getBoundingClientRect();
  const box = editor.getBoundingClientRect();
  if (text.width <= 0 || text.height <= 0 || box.width <= 0 || box.height <= 0) return undefined;
  const lineHeight = parseFloat(getComputedStyle(editor).lineHeight) || text.height;
  const lines = Math.max(1, Math.round(text.height / lineHeight));
  const used = (lines > 1 ? box.width : text.width) * text.height;
  const room = Math.floor(((box.width * box.height) / used) * total * LABEL_FIT_SHARE);
  const budget = room - (total - selected);
  return Math.min(
    TEXT_ACTION_MAX_CHARS,
    Math.max(Math.ceil(selected * LABEL_FIT_FLOOR), budget, 1),
  );
}

export function labelAiSurface(suggest: LabelSuggestion): AiTextSurface<At> {
  return {
    inPlace: true,
    pick: () => {
      const { start, end, runs, all } = suggest.pick();
      const text = runsPlainText(runs);
      if (!text.trim()) return { why: ARTICLE_AI_WORDS.nothing };
      if (text.length > TEXT_ACTION_MAX_CHARS) return { why: ARTICLE_AI_WORDS.tooLong };
      const maxChars = labelCharBudget(suggest.editor(), runsPlainText(all).length, text.length);
      return {
        blocks: runsToAiBlocks(runs),
        ...(maxChars ? { maxChars } : {}),
        at: { start, end, midLine: !atLineStart(all, start) },
      };
    },
    show: ({ at }, blocks) => suggest.preview(at.start, at.end, aiBlocksToRuns(blocks, at.midLine)),
    showOriginal: (_, on) => suggest.showOriginal(on),
    accept: () => {
      suggest.accept();
      return { ok: true };
    },
    discard: () => suggest.discard(),
  };
}
