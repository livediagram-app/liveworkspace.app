'use client';

// AI on selected text's card (docs/specs/007-editor/ai-text-actions.md "The suggestion", "When it cannot"; blueprint
// "Presentation and UX"): "Writing…" with Cancel while it works; then the suggestion, its new words in their
// formatting (or, for a label, a line saying they show in place), Show Original, Discard, Try Again and Accept; or
// why it could not, in fixed words, with Try Again. Accept takes focus as the suggestion shows.
import { useEffect, useRef, type ReactNode } from 'react';
import { Spinner } from '@liveworkspace/ui';
import type { KeptBlock } from '@/lib/ai-text/ai-text-keep';
import { AiTextSource } from './AiTextMenu';
import { AI_TEXT_WORDS, choiceLabel } from './ai-text-words';
import type { AiTextState } from './useAiTextAction';

const QUIET =
  'inline-flex h-8 shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-md px-2.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-brand-600 dark:text-slate-200 dark:hover:bg-slate-800';
const PRIMARY =
  'inline-flex h-8 shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-md bg-brand-700 px-3 text-xs font-semibold text-white transition hover:bg-brand-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 dark:bg-brand-600 dark:hover:bg-brand-500';

const keepPress = (e: React.MouseEvent) => e.preventDefault();

/** The words of the blocks in their formatting: a list item marked, bold bold, a link underlined (not followed). */
/** Each block's list marker: numbers counted along a run of numbered items. */
export function listMarkers(blocks: readonly KeptBlock[]): (string | null)[] {
  let number = 0;
  return blocks.map((block) => {
    number = block.list === 'numbered' ? number + 1 : 0;
    if (block.list === 'numbered') return `${number}.`;
    if (block.list === 'todo') return '☐';
    return block.list ? '•' : null;
  });
}

export function AiTextPreview({ blocks }: { blocks: readonly KeptBlock[] }) {
  const markers = listMarkers(blocks);
  return (
    <div className="flex flex-col gap-1.5 text-[13px] leading-5 text-slate-800 dark:text-slate-100">
      {blocks.map((block, i) => {
        const marker = markers[i];
        return (
          <p key={i} className="flex gap-1.5 whitespace-pre-wrap break-words">
            {marker ? (
              <span aria-hidden className="shrink-0 text-slate-500 dark:text-slate-400">
                {marker}
              </span>
            ) : null}
            <span className="min-w-0">
              {block.spans.map((span, j) => {
                let node: ReactNode = span.text;
                const marks = span.marks ?? [];
                if (marks.includes('code'))
                  node = (
                    <code className="rounded bg-slate-100 px-1 font-mono text-[12px] dark:bg-slate-800">
                      {node}
                    </code>
                  );
                if (marks.includes('bold')) node = <strong>{node}</strong>;
                if (marks.includes('italic')) node = <em>{node}</em>;
                if (marks.includes('underline')) node = <u>{node}</u>;
                if (marks.includes('strike')) node = <s>{node}</s>;
                if (span.link)
                  node = (
                    <span className="text-brand-700 underline decoration-brand-500/60 underline-offset-2 dark:text-brand-300">
                      {node}
                    </span>
                  );
                return <span key={j}>{node}</span>;
              })}
            </span>
          </p>
        );
      })}
    </div>
  );
}

export function AiTextCard({
  state,
  inPlace,
  onAccept,
  onDiscard,
  onTryAgain,
  onToggleOriginal,
}: {
  state: Exclude<AiTextState, { phase: 'idle' }>;
  // The new words show in place (a label): the card holds no copy of them.
  inPlace: boolean;
  onAccept: () => void;
  onDiscard: () => void;
  onTryAgain: () => void;
  onToggleOriginal: () => void;
}) {
  const accept = useRef<HTMLButtonElement>(null);
  const ready = state.phase === 'ready';
  useEffect(() => {
    if (ready) accept.current?.focus({ preventScroll: true });
  }, [ready]);
  return (
    <div
      role="dialog"
      aria-label={AI_TEXT_WORDS.title}
      data-ai-text-card={state.phase}
      className="flex flex-col gap-2 p-1"
    >
      <div className="flex items-baseline gap-2 px-1.5 pt-0.5">
        <span className="text-[13px] font-semibold text-slate-900 dark:text-white">
          {AI_TEXT_WORDS.title}
        </span>
        <span className="min-w-0 truncate text-[12px] text-slate-500 dark:text-slate-400">
          {choiceLabel(state.choice)}
        </span>
      </div>
      {state.phase === 'working' ? (
        <div className="flex items-center gap-2 px-1.5" role="status">
          <Spinner size={14} />
          <span className="flex-1 text-[13px] text-slate-600 dark:text-slate-300">
            {AI_TEXT_WORDS.working}
          </span>
          <button type="button" onMouseDown={keepPress} onClick={onDiscard} className={QUIET}>
            {AI_TEXT_WORDS.cancel}
          </button>
        </div>
      ) : state.phase === 'failed' ? (
        <>
          <p
            role="status"
            className="px-1.5 text-[13px] leading-5 text-slate-700 dark:text-slate-200"
          >
            {state.message}
          </p>
          {state.keyFailure ? (
            <div className="px-1.5">
              <AiTextSource failure={state.keyFailure} />
            </div>
          ) : null}
          <div className="flex justify-end gap-1">
            <button type="button" onMouseDown={keepPress} onClick={onDiscard} className={QUIET}>
              {state.retry ? AI_TEXT_WORDS.discard : 'Close'}
            </button>
            {state.retry ? (
              <button
                type="button"
                onMouseDown={keepPress}
                onClick={onTryAgain}
                className={PRIMARY}
              >
                {AI_TEXT_WORDS.tryAgain}
              </button>
            ) : null}
          </div>
        </>
      ) : (
        <>
          {inPlace ? (
            <p className="px-1.5 text-[12px] text-slate-500 dark:text-slate-400">
              {AI_TEXT_WORDS.inPlace}
            </p>
          ) : (
            <div
              data-ai-text-preview=""
              className="max-h-60 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 dark:border-slate-700 dark:bg-slate-800/60"
            >
              <AiTextPreview blocks={state.original ? state.sent : state.blocks} />
            </div>
          )}
          {state.overflows ? (
            <p className="px-1.5 text-[12px] font-medium text-amber-700 dark:text-amber-300">
              {AI_TEXT_WORDS.overflow}
            </p>
          ) : null}
          {state.note ? (
            <p role="status" className="px-1.5 text-[12px] text-slate-700 dark:text-slate-200">
              {state.note}
            </p>
          ) : null}
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-pressed={state.original}
              onMouseDown={keepPress}
              onClick={onToggleOriginal}
              className={`${QUIET} ${state.original ? 'bg-slate-100 dark:bg-slate-800' : ''}`}
            >
              {AI_TEXT_WORDS.showOriginal}
            </button>
            <span className="flex-1" />
            <button type="button" onMouseDown={keepPress} onClick={onDiscard} className={QUIET}>
              {AI_TEXT_WORDS.discard}
            </button>
            <button type="button" onMouseDown={keepPress} onClick={onTryAgain} className={QUIET}>
              {AI_TEXT_WORDS.tryAgain}
            </button>
            <button
              ref={accept}
              type="button"
              onMouseDown={keepPress}
              onClick={onAccept}
              className={PRIMARY}
            >
              {AI_TEXT_WORDS.accept}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
