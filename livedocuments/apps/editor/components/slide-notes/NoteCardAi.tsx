'use client';

// AI on a speaker note card (docs/specs/007-editor/ai-text-actions.md "Where it shows"; blueprint "Note card"): the
// AI button beside Done, and the menu, then the card, opening inside the note card under its header (the notes sit in
// a popover of their own, so nothing floats over them). A card is plain text: one block a line, no formatting. The
// selection is changed, or the whole card when nothing is selected; Accept writes the card's text as one edit, and
// only when it still reads as it did.
import { useMemo, type RefObject } from 'react';
import { cutText, NOTE_CARD_TEXT_MAX } from '@livedocuments/document';
import { TEXT_ACTION_MAX_CHARS } from '@livedocuments/api-schema';
import { track } from '@/lib/telemetry';
import type { KeptBlock } from '@/lib/ai-text/ai-text-keep';
import { ARTICLE_AI_WORDS } from '@/lib/article/article-ai-words';
import { useAiEnabled } from '@liveworkspace/settings-ui/ai-enabled';
import { AiTextButtonFace } from '@/components/ai-text/AiTextButtonFace';
import { AiTextPanel } from '@/components/ai-text/AiTextPanel';
import type { AiTextSurface } from '@/components/ai-text/ai-text-surface';
import { AI_TEXT_WORDS } from '@/components/ai-text/ai-text-words';

type At = { start: number; end: number; text: string };

/** Plain text as AI blocks: one a line. */
export const noteTextToBlocks = (text: string): KeptBlock[] =>
  text.split('\n').map((line) => ({ spans: line ? [{ text: line }] : [] }));

/** AI blocks as plain text: a line each, a list item marked as the card would write it by hand. */
export function noteBlocksToText(blocks: readonly KeptBlock[]): string {
  let number = 0;
  return blocks
    .map((block) => {
      number = block.list === 'numbered' ? number + 1 : 0;
      const marker = block.list === 'numbered' ? `${number}. ` : block.list ? '• ' : '';
      return marker + block.spans.map((s) => s.text).join('');
    })
    .join('\n');
}

export function noteCardAiSurface(
  box: RefObject<HTMLTextAreaElement | null>,
  text: string,
  onText: (text: string) => void,
): AiTextSurface<At> {
  return {
    inPlace: false,
    pick: () => {
      const el = box.current;
      const a = el?.selectionStart ?? 0;
      const b = el?.selectionEnd ?? 0;
      const [start, end] = a === b ? [0, text.length] : [Math.min(a, b), Math.max(a, b)];
      const words = text.slice(start, end);
      if (!words.trim()) return { why: ARTICLE_AI_WORDS.nothing };
      if (words.length > TEXT_ACTION_MAX_CHARS) return { why: ARTICLE_AI_WORDS.tooLong };
      const maxChars = Math.max(1, NOTE_CARD_TEXT_MAX - (text.length - words.length));
      return { blocks: noteTextToBlocks(words), maxChars, at: { start, end, text } };
    },
    show: () => ({ overflows: false }),
    showOriginal: () => {},
    accept: ({ at }, blocks) => {
      if (text !== at.text) return { ok: false, why: AI_TEXT_WORDS.changed };
      const words = noteBlocksToText(blocks);
      onText(cutText(text.slice(0, at.start) + words + text.slice(at.end), NOTE_CARD_TEXT_MAX));
      const el = box.current;
      el?.focus({ preventScroll: true });
      el?.setSelectionRange(at.start, at.start + words.length);
      return { ok: true };
    },
    discard: () => box.current?.focus({ preventScroll: true }),
  };
}

/** The AI button for the open card's header. */
export function NoteCardAiButton({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  // No AI (describe-a-page.md "No AI"): no AI button on the card.
  if (!useAiEnabled()) return null;
  return (
    <button
      type="button"
      aria-label={AI_TEXT_WORDS.button}
      aria-haspopup="menu"
      aria-expanded={open}
      // The card's text keeps its selection: it is what AI changes.
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => {
        if (!open) track('UI', 'Opened', 'AiTextMenu');
        onToggle();
      }}
      className={`cursor-pointer rounded-md px-1.5 py-0.5 transition focus-visible:outline-2 focus-visible:outline-brand-600 ${
        open
          ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200'
          : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700'
      }`}
    >
      <AiTextButtonFace />
    </button>
  );
}

/** The menu, then the card, inside the open note card. */
export function NoteCardAiPanel({
  box,
  text,
  onText,
  onClose,
}: {
  box: RefObject<HTMLTextAreaElement | null>;
  text: string;
  onText: (text: string) => void;
  onClose: () => void;
}) {
  const surface = useMemo(() => noteCardAiSurface(box, text, onText), [box, text, onText]);
  if (!useAiEnabled()) return null;
  return (
    <div className="border-t border-slate-200 px-1.5 py-1.5 dark:border-slate-700">
      <AiTextPanel surface={surface} onClose={onClose} fluid />
    </div>
  );
}
