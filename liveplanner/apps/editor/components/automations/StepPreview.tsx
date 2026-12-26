'use client';

// The Preview under a comment, an email or a message's panel (docs/specs/026-plan/automations.md "Values"): the text
// as it would read on a real card of the plan, posted as Automation (a message, by the webhook it posts through).
// Inside a branch the plan's first card stands in for the related card and its second for the one that started the
// rule. Nothing to preview on a plan with no cards.

import { fillValues, itemTitle, typeIn } from '@liveplanner/items';
import { usePlan } from '@/components/plan/PlanContext';
import type { AutomationOutline } from './automation-outline';
import { AutomationDisc } from './automation-glyphs';
import { cardRefIn } from '@/components/plan/card-ref';

export function StepPreview({
  text,
  outline,
  rule,
  person,
  now,
  timeZone,
  branch = false,
  via,
}: {
  text: string;
  outline: AutomationOutline;
  rule: string;
  // Whoever is building the rule stands in for the person who triggers it.
  person: string;
  now: number;
  // The zone the rule is saved in, as a run reads its days and times.
  timeZone: string;
  // Text in a For Related Cards branch: {{trigger.…}} reads too.
  branch?: boolean;
  // A message's preview names where it posts in place of the rule.
  via?: string | undefined;
}) {
  const cardLink = usePlan()?.cardLink;
  const cards = outline.items.values();
  const card = cards.next().value;
  if (!card || !text.trim()) return null;
  const starter = branch ? (cards.next().value ?? card) : undefined;
  // The run's own filling, so what it shows is what a run writes.
  const filled = fillValues(text, {
    card,
    type: typeIn(outline.types, card.type),
    outline: {
      types: outline.types,
      statuses: outline.columns,
      people: outline.people,
      savedFilters: [],
      formTabs: [],
    },
    url: cardLink?.(card.id) ?? '',
    person,
    rule,
    now,
    timeZone,
    ...(starter ? { trigger: { card: starter, url: cardLink?.(starter.id) ?? '' } } : {}),
  });
  return (
    <div data-step-preview="" className="flex flex-col gap-2">
      <span className="text-[12px] font-semibold text-slate-700 dark:text-slate-200">
        Preview on {cardRefIn(outline.types)(card)} {itemTitle(card)}
      </span>
      <div className="flex gap-2.5 rounded-xl bg-brand-50 p-3 ring-1 ring-brand-100 dark:bg-brand-500/10 dark:ring-brand-500/20">
        <AutomationDisc />
        <div className="flex min-w-0 flex-col gap-0.5 text-[13px]">
          <span className="font-semibold text-slate-900 dark:text-slate-50">
            Automation{' '}
            {/* Slate 600, not 500: on the violet wash 500 is 4.34:1, under the 4.5:1 small text needs (axe). */}
            <span data-preview-via="" className="font-normal text-slate-600 dark:text-slate-300">
              · {via ?? rule}
            </span>
          </span>
          <span className="whitespace-pre-wrap break-words text-slate-700 dark:text-slate-200">
            {filled}
          </span>
        </div>
      </div>
    </div>
  );
}
