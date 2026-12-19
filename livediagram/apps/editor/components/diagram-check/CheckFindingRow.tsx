'use client';

// One finding in Diagram Check (docs/specs/008-canvas/diagram-check.md "What it shows", "Keyboard and screen
// readers"): its severity mark, its sentence as a button that selects what it names, any advice, and its Fix or Tidy
// Up on the right; a missing description opens its field in place.

import { TidyUpIcon } from '@livediagram/ui';
import { CHECK_FIX_LABELS, type CheckFinding } from '@livediagram/diagram-lint';
import { Button } from '@liveworkspace/ui';
import type { ReactNode } from 'react';

const MARK: Record<CheckFinding['severity'], { dot: string; word: string }> = {
  error: { dot: 'bg-red-600 dark:bg-red-400', word: 'Problem' },
  warning: { dot: 'bg-amber-500 dark:bg-amber-400', word: 'Problem' },
  info: { dot: 'bg-slate-400 dark:bg-slate-500', word: 'Suggestion' },
};

export type CheckFindingRowProps = {
  finding: CheckFinding;
  onShow: (finding: CheckFinding) => void;
  onFix: (finding: CheckFinding) => void;
  onDescribe: (finding: CheckFinding) => void;
  /** Why Fix is disabled ("This tab is locked."), or null. */
  blocked: string | null;
  /** The field a description opens, while it is open. */
  form: ReactNode;
};

/** The Fix button's words and its spoken name. */
export function fixWords(finding: CheckFinding): { label: string; name: string } | null {
  const { fix } = finding;
  if (fix?.kind === 'tidy') return { label: 'Tidy Up', name: 'Open Tidy Up' };
  if (fix?.kind === 'edit') {
    const label = CHECK_FIX_LABELS[fix.action];
    return { label, name: `${label} ${fix.subject}` };
  }
  return null;
}

export function CheckFindingRow({
  finding,
  onShow,
  onFix,
  onDescribe,
  blocked,
  form,
}: CheckFindingRowProps) {
  const mark = MARK[finding.severity];
  const words = fixWords(finding);
  const canShow = finding.elementIds.length > 0;
  const textClass = 'min-w-0 text-left text-[13px] leading-snug text-slate-800 dark:text-slate-100';
  return (
    <li className="group/row flex flex-col rounded-lg px-2 py-2 hover:bg-slate-50 dark:hover:bg-white/[0.04]">
      <div className="flex items-start gap-2.5">
        <span aria-hidden className={`mt-[7px] h-2 w-2 shrink-0 rounded-full ${mark.dot}`} />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          {canShow ? (
            <button
              type="button"
              data-check-row=""
              aria-label={`${mark.word}: ${finding.text}`}
              onClick={() => onShow(finding)}
              className={`${textClass} rounded-sm hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:text-brand-200`}
            >
              {finding.text}
            </button>
          ) : (
            <p className={textClass}>
              <span className="sr-only">{mark.word}: </span>
              {finding.text}
            </p>
          )}
          {finding.advice ? (
            <p className="text-xs leading-snug text-slate-600 dark:text-slate-400">
              {finding.advice}
            </p>
          ) : null}
        </div>
        {words ? (
          <Button
            type="button"
            variant="secondary"
            size="xs"
            className="shrink-0 whitespace-nowrap"
            aria-label={words.name}
            title={blocked ?? undefined}
            disabled={blocked !== null && finding.fix?.kind === 'edit'}
            onClick={() => onFix(finding)}
          >
            {finding.fix?.kind === 'tidy' ? <TidyUpIcon size={14} /> : null}
            {words.label}
          </Button>
        ) : finding.alt && !form ? (
          <Button
            type="button"
            variant="secondary"
            size="xs"
            className="shrink-0 whitespace-nowrap"
            aria-label={
              finding.alt.target === 'tab' ? 'Describe this tab' : 'Describe this picture'
            }
            disabled={blocked !== null}
            title={blocked ?? undefined}
            onClick={() => onDescribe(finding)}
          >
            Describe
          </Button>
        ) : null}
      </div>
      {form ? <div className="pl-[18px]">{form}</div> : null}
    </li>
  );
}
