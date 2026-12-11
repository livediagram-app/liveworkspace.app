'use client';

// One of Needs Attention's containers (docs/specs/030-knowledgebase/insights.md "A topic's page", Work Tracker 1703):
// a card a kind, its glyph, heading, count and line over its first rows and Show All; with none waiting it folds to one
// line in its place ("None" and what lands there), so the order never moves when a kind empties.
import type { ReactNode } from 'react';
import type { AttentionKindWords } from '@/lib/knowledge-ask/attention-kinds';
import { NoneIcon } from './insights-icons';
import { INSIGHTS_CARD, INSIGHTS_MUTED, InsightsSection } from './InsightsSection';

const WELL =
  'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300 [&_svg]:size-4';

export const attentionSectionId = (kind: string): string => `ai-attention-${kind}`;

export function AttentionKindCard({
  words,
  icon,
  count,
  note,
  children,
}: {
  words: AttentionKindWords;
  icon: ReactNode;
  count: number;
  // A line before the rows (the key note and the check's cost, in Pages That Disagree).
  note?: ReactNode;
  // The rows and Show All; none folds the card.
  children: ReactNode | null;
}) {
  const id = attentionSectionId(words.kind);
  if (children === null)
    return (
      <section
        aria-labelledby={id}
        data-ai-section={id}
        data-attention-kind={words.kind}
        data-attention-none=""
        tabIndex={-1}
        className={`${INSIGHTS_CARD} min-w-0 scroll-mt-4 px-4 py-3.5 outline-none focus-visible:ring-2 focus-visible:ring-brand-600 sm:px-5`}
      >
        <div className="flex items-center gap-3">
          <span aria-hidden className={WELL}>
            {icon}
          </span>
          <div className="min-w-0">
            <h2 className="flex flex-wrap items-center gap-x-2 text-[15px] font-semibold leading-[22px] tracking-tight text-slate-900 dark:text-white">
              <span id={id}>{words.title}</span>
              <span className="inline-flex items-center gap-0.5 text-xs font-medium text-brand-700 dark:text-brand-300">
                <span aria-hidden className="flex">
                  <NoneIcon />
                </span>
                None
              </span>
            </h2>
            <p className={`mt-0.5 text-[13px] leading-[18px] ${INSIGHTS_MUTED}`}>
              {words.emptyLine}
            </p>
          </div>
        </div>
        {note ? <div className="mt-3">{note}</div> : null}
      </section>
    );
  return (
    <InsightsSection id={id} title={words.title} icon={icon} about={words.about} count={count}>
      <div data-attention-kind={words.kind}>
        {note}
        {children}
      </div>
    </InsightsSection>
  );
}
