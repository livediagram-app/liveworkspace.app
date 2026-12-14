'use client';

// Describe a Document's Build step (docs/specs/007-editor/describe-a-document.md "Build"): "Making slide 3 of 10" over
// a bar for the whole, then the outline's rows, each marked waiting, making or made. Announced politely as each page
// is made; the bar is still while reduced motion is asked for.
import type { DocumentDraftKind, DraftOutline } from '@livedocuments/api-schema';
import { CheckIcon, SparkleIcon } from '@livedocuments/ui';
import { makingLine } from './describe-document-words';
import type { RowStatus } from './useDocumentBuild';

const MARK: Record<RowStatus, string> = {
  waiting: 'Waiting',
  making: 'Making',
  made: 'Made',
};

export function DescribeBuildList({
  kind,
  outline,
  status,
  finishing,
}: {
  kind: DocumentDraftKind;
  outline: DraftOutline;
  status: readonly RowStatus[];
  // Every page is made and they are being laid out and checked.
  finishing: boolean;
}) {
  const count = outline.rows.length;
  const made = status.filter((s) => s === 'made').length;
  const at = Math.min(count, made + 1);
  const line = finishing ? 'Laying out and checking every page' : makingLine(kind, at, count);
  const share = count === 0 ? 0 : Math.round((made / count) * 100);
  return (
    <div data-describe-build="" className="flex flex-col gap-4 px-6 py-5 max-sm:px-4">
      <div className="flex flex-col gap-2">
        <p role="status" className="text-sm font-medium text-slate-800 dark:text-slate-100">
          {line}
        </p>
        <div
          role="progressbar"
          aria-label="Pages made"
          aria-valuemin={0}
          aria-valuemax={count}
          aria-valuenow={made}
          className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
        >
          <div
            className="h-full rounded-full bg-brand-700 transition-[width] duration-200 motion-reduce:transition-none dark:bg-brand-400"
            style={{ width: `${share}%` }}
          />
        </div>
      </div>
      <ol aria-label="Pages" className="flex flex-col gap-1">
        {outline.rows.map((row, i) => {
          const s = status[i] ?? 'waiting';
          return (
            <li
              key={i}
              data-build-row={s}
              className="flex items-center gap-3 rounded-md px-2 py-1.5 text-sm text-slate-700 dark:text-slate-200"
            >
              <span
                aria-hidden
                className={`flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold tabular-nums ${
                  s === 'made'
                    ? 'bg-brand-700 text-white dark:bg-brand-600'
                    : s === 'making'
                      ? 'bg-brand-50 text-brand-700 ring-1 ring-brand-300 motion-safe:animate-pulse dark:bg-brand-500/15 dark:text-brand-200 dark:ring-brand-400/50'
                      : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                }`}
              >
                {s === 'made' ? (
                  <CheckIcon size={11} />
                ) : s === 'making' ? (
                  <SparkleIcon size={10} />
                ) : (
                  <span className="text-optical-centre">{i + 1}</span>
                )}
              </span>
              <span
                className={`min-w-0 flex-1 truncate ${s === 'waiting' ? 'text-slate-500 dark:text-slate-400' : ''}`}
              >
                {row.title || `Untitled ${i + 1}`}
              </span>
              <span className="sr-only">{MARK[s]}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
