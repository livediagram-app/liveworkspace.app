'use client';

// Ask AI's answer in the universal search panel (liveworkspace/docs/specs/020-ask/ask.md "Ask from Search"): what to
// press before a question, the answer as it streams, then formatted with its citation chips and which AI answered,
// and its finds, a listbox the field's arrow keys move through (Enter opens one). Loaded on the first switch to Ask AI.
import { useMemo } from 'react';
import { SparkleIcon } from '@liveworkspace/ui';
import { AnswerText } from '../ui/AnswerText';
import { NUMBER_CHIP } from '../ui/CitationChip';
import { AlertIcon } from '../ui/ask-icons';
import type { SearchAsk } from './use-search-ask';

const NOTE = 'px-3 py-6 text-center text-xs text-slate-500 dark:text-slate-400';
const HEADING =
  'px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400';

export function SearchAskAnswer({ ask, dense }: { ask: SearchAsk; dense: boolean }) {
  const { turn } = ask;
  const titles = useMemo(
    () => new Map((turn?.found ?? []).map((f) => [f.number, f.label])),
    [turn],
  );
  if (ask.unavailable !== null)
    return (
      <p role="status" className={NOTE}>
        {ask.unavailable}
      </p>
    );
  // Before a question, or with other words typed since: what Enter will do.
  if (!turn || (turn.question !== ask.words && turn.status !== 'asking'))
    return (
      <p className={NOTE}>
        {ask.words === ''
          ? 'Type what you are looking for, then press Enter.'
          : `Press Enter to ask AI to find “${ask.words}”.`}
      </p>
    );
  if (turn.status === 'failed')
    return (
      <p
        role="alert"
        data-search-ask-failed=""
        className="m-3 flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-100"
      >
        <span aria-hidden className="mt-px shrink-0">
          <AlertIcon />
        </span>
        {turn.message}
      </p>
    );
  const row = dense ? 'py-1.5 text-xs' : 'min-h-8 py-1.5 text-sm';
  const byNumber = (number: number) => turn.found.findIndex((f) => f.number === number);
  return (
    <div data-search-ask-answer="">
      <div
        aria-busy={turn.status === 'asking'}
        className="flex gap-2 px-3 pb-2 pt-3 text-sm leading-relaxed text-slate-800 dark:text-slate-100"
      >
        <span aria-hidden className="mt-0.5 shrink-0 text-brand-700 dark:text-brand-300">
          <SparkleIcon size={14} />
        </span>
        <div className="min-w-0 flex-1">
          {turn.status === 'asking' ? (
            // Plain text while it streams; formatted, with its chips, once it has ended.
            <p className="whitespace-pre-wrap break-words">
              {turn.text === '' ? (
                <span className="text-slate-500 dark:text-slate-400">Looking…</span>
              ) : (
                turn.text
              )}
            </p>
          ) : (
            <>
              <AnswerText
                text={turn.text}
                titles={titles}
                onCite={(number) => ask.pick(byNumber(number))}
              />
              {turn.by ? (
                <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">{turn.by}</p>
              ) : null}
            </>
          )}
        </div>
      </div>
      {turn.status === 'done' && (turn.found.length > 0 || ask.openInAsk) ? (
        <div id={ask.listId} role="listbox" aria-label="Found" className="pb-1">
          {turn.found.length > 0 ? (
            <p aria-hidden className={HEADING}>
              Found
            </p>
          ) : null}
          {turn.found.map((find, index) => {
            const on = index === ask.active;
            return (
              <div
                key={find.key}
                id={ask.optionId(index)}
                role="option"
                aria-selected={on}
                data-search-ask-find={find.key}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => ask.pick(index)}
                onMouseEnter={() => ask.setActive(index)}
                className={`flex cursor-pointer items-center gap-2 px-3 ${row} ${
                  on
                    ? 'bg-brand-100 text-brand-900 dark:bg-brand-500/15 dark:text-brand-100'
                    : 'text-slate-700 dark:text-slate-200'
                }`}
              >
                <span aria-hidden className={NUMBER_CHIP}>
                  {find.number}
                </span>
                <span className="min-w-0 flex-1 truncate">{find.label}</span>
                <span className="shrink-0 text-[11px] text-slate-500 dark:text-slate-400">
                  {find.hint ? `${find.kind}, ${find.hint}` : find.kind}
                </span>
              </div>
            );
          })}
          {ask.openInAsk ? (
            <div
              id={ask.optionId(turn.found.length)}
              role="option"
              aria-selected={ask.active === turn.found.length}
              data-search-ask-open-in-ask=""
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => ask.pick(turn.found.length)}
              onMouseEnter={() => ask.setActive(turn.found.length)}
              className={`mt-1 flex cursor-pointer items-center gap-2 border-t border-slate-100 px-3 font-medium dark:border-slate-800 ${row} ${
                ask.active === turn.found.length
                  ? 'bg-brand-100 text-brand-900 dark:bg-brand-500/15 dark:text-brand-100'
                  : 'text-brand-700 dark:text-brand-300'
              }`}
            >
              <span aria-hidden className="flex size-4 shrink-0 items-center justify-center">
                <SparkleIcon size={14} />
              </span>
              <span className="min-w-0 flex-1 truncate">Open in Ask</span>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
