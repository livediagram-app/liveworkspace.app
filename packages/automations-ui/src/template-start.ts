// A template picked on the Automations screen, as the rule its builder opens on
// (liveplanner/docs/specs/026-plan/automations.md "The Automations screen"). Pure.
import { freeRuleName } from '@liveworkspace/automations';
import { itemPicks, withoutUnasked } from '@liveworkspace/automations/item';
import type { GuidedTemplate } from './guided/types';
import type { AnyAutomationsKit } from './kit';
import type { RuleStart } from './types';

/** A template's rule over this item, named so no rule here has its name, and what it left to pick. */
export function templateStart(
  kit: AnyAutomationsKit,
  id: string,
  outline: unknown,
  rules: readonly { id: string; name: string }[],
  timeZone: string,
): RuleStart | null {
  const start = kit.templates.build(id, outline, timeZone);
  if (!start) return null;
  const named = { ...start.body, name: freeRuleName(start.body.name, rules) };
  // What it asks and may be left unanswered is left out: there is nobody here to ask.
  const asks = (kit.templates.list as readonly GuidedTemplate[]).find(
    (t) => t.id === id,
  )?.questions;
  if (!asks?.some((q) => q.optional)) return { body: named, picks: start.picks };
  const body = withoutUnasked(named, asks);
  return { body, picks: itemPicks(body) };
}
