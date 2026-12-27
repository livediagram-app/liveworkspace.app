'use client';

// Two Editors saving one rule (liveworkspace/docs/specs/018-automations/automations.md "Two Editors saving one
// rule"): the later save stands, and this says whose version it was saved over, so its author learns it went. The
// builder says it until the next save; the list, for a week from the save.

import { formatRelativeTimeShort } from '@liveworkspace/ui';
import type { ListedRule } from './types';

const LISTED_FOR_MS = 7 * 24 * 60 * 60 * 1000;

export function ReplacedNote({
  replaced,
  now,
  for: savedAt,
}: {
  replaced: NonNullable<ListedRule['replaced']>;
  now: number;
  // In the list: when the version that stands was saved.
  for?: number;
}) {
  if (savedAt !== undefined && now - savedAt > LISTED_FOR_MS) return null;
  return (
    <span data-rule-replaced="" className="text-[12px] text-amber-800 dark:text-amber-300">
      Saved over {replaced.by.name}
      {replaced.ai ? ' (Agent)' : ''}’s version from{' '}
      {formatRelativeTimeShort(Math.max(0, now - replaced.at))}, which it does not include.
    </span>
  );
}
