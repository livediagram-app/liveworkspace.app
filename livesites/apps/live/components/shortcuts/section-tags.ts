// The canvas's word for a section that is hidden until its day comes (docs/specs/013-workspace/automations.md
// "Shortcuts", "Show Between Dates"): "Shows 14 January" on its faded tag, from the rules the editor has read. In the
// editor's first load, so it reads each rule as plain data and brings in nothing of the rules engine.
import { useMemo } from 'react';
import { useAutomationsAccess } from '@liveworkspace/automations-ui/AutomationsContext';
import { useAutomations } from '@liveworkspace/automations-ui/use-automations';
import { DAY_LONG_MONTH } from '@liveworkspace/ui/date-format';

type Plain = { kind: string; [field: string]: unknown };
type PlainRule = {
  enabled: boolean;
  trigger: Plain;
  steps: readonly Plain[];
  stats: { nextAt?: number | null };
};

const NONE: ReadonlyMap<string, string> = new Map();

// Its next moment is the day it goes up, not the one it comes down: nearer the first of the two.
const goesUp = (trigger: Plain, nextAt: number): boolean => {
  const until = trigger['until'] as { on: string; at: string } | undefined;
  if (!until) return true;
  const from = Date.parse(`${String(trigger['on'])}T${String(trigger['at'])}Z`);
  const to = Date.parse(`${until.on}T${until.at}Z`);
  return Math.abs(nextAt - from) < Math.abs(nextAt - to);
};

/** Each section a rule will show, with its tag's words. */
export function sectionTags(
  rules: readonly PlainRule[],
  locale?: string,
): ReadonlyMap<string, string> {
  const out = new Map<string, string>();
  for (const rule of rules) {
    const nextAt = rule.stats.nextAt;
    if (!rule.enabled || rule.trigger.kind !== 'on_date' || !nextAt) continue;
    if (!goesUp(rule.trigger, nextAt)) continue;
    for (const step of rule.steps)
      if (
        step.kind === 'show_section' &&
        step['show'] === true &&
        typeof step['section'] === 'string'
      )
        out.set(step['section'], `Shows ${DAY_LONG_MONTH.format(nextAt, locale)}`);
  }
  return out.size ? out : NONE;
}

/** The open site's, once its rules have been read; it never asks for them itself. */
export function useSectionTags(): ReadonlyMap<string, string> {
  const access = useAutomationsAccess();
  const { data } = useAutomations(access?.plumbing.client ?? null, access?.scope ?? null, false);
  const rules = data?.rules;
  return useMemo(() => (rules ? sectionTags(rules as readonly PlainRule[]) : NONE), [rules]);
}
