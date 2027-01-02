// An item's ready-made rules for agents (liveworkspace/docs/specs/018-automations/automations.md "Agents": Templates):
// each as list_rules answers it, with what it asks and how an answer is written, and its rule with the answers set in
// place, as change_rules' `start` adds it. Only for a product whose templates say what they ask (RuleProduct.starters).
import { freeRuleName } from '@liveworkspace/automations';
import { answerShape, startTemplate, type ItemTemplate } from '@liveworkspace/automations/item';
import type { Found } from './rule-listing';
import type { RuleBodyInput } from './rule-changes';
import type { ItemRulesList } from './rule-state';

export type RuleStarter = Pick<
  ItemTemplate,
  'id' | 'name' | 'description' | 'category' | 'questions' | 'needs' | 'follow' | 'build'
>;

export type ListedStarter = {
  id: string;
  name: string;
  group: string;
  // What it does for the item, in a sentence.
  does: string;
  // What it asks: an answer's key, the question, and what the answer is ("hours", or an object of these fields).
  asks: { id: string; question: string; takes: string; optional?: true }[];
  // What has to be there first ("connection", "form").
  needs?: string[];
};

export const listedStarters = (starters: readonly RuleStarter[]): ListedStarter[] =>
  starters.map((t) => ({
    id: t.id,
    name: t.name,
    group: t.category,
    does: t.description,
    asks: (t.questions ?? []).map((q) => ({
      id: q.id,
      question: q.label,
      takes: answerShape(q),
      ...(q.optional ? { optional: true as const } : {}),
    })),
    ...(t.needs?.length ? { needs: [...t.needs] } : {}),
  }));

export type RuleStart = {
  template: string;
  answers?: Record<string, unknown>;
  name?: string;
  timeZone?: string;
};

/** The body a template's rule starts as, its name free among the item's rules; or why not, before any call. */
export function starterBody(
  start: RuleStart,
  starters: readonly RuleStarter[],
  list: Pick<ItemRulesList, 'tabs' | 'people'> & { rules: readonly { id: string; name: string }[] },
  timeZone: string,
): Found<RuleBodyInput> {
  const asked = start.template.trim().toLowerCase();
  const template = starters.find((t) => t.id === asked || t.name.toLowerCase() === asked);
  if (!template)
    return {
      ok: false,
      code: 'template_unknown',
      message: `No template "${start.template}". Name one by its id, as list_rules with templates: true lists them.`,
    };
  const made = startTemplate(
    template,
    { tabs: list.tabs ?? [], people: list.people ?? [], timeZone: start.timeZone ?? timeZone },
    start.answers,
  );
  if ('refused' in made)
    return {
      ok: false,
      code: 'template_answers',
      message: `"${template.name}" was not started: ${made.refused.message}.`,
    };
  return {
    ok: true,
    value: {
      ...(made.body as unknown as RuleBodyInput),
      name: start.name ?? freeRuleName(template.name, list.rules),
    },
  };
}
