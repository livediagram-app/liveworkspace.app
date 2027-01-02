// A template's answers while the person is away setting something up (liveworkspace/docs/specs/018-automations/
// automations.md "A gallery that suggests"): the rule as they left it, by the item and the template, until it is turned
// on. In the page's memory alone, and only the last few.

import type { ItemRuleBody } from '@liveworkspace/automations/item';

const KEPT_MAX = 10;
const kept = new Map<string, ItemRuleBody>();
const keyOf = (itemId: string, template: string) => `${itemId}\n${template}`;

export const keptAnswers = (itemId: string, template: string): ItemRuleBody | undefined =>
  kept.get(keyOf(itemId, template));

export function keepAnswers(itemId: string, template: string, body: ItemRuleBody): void {
  const key = keyOf(itemId, template);
  kept.delete(key);
  kept.set(key, body);
  if (kept.size > KEPT_MAX) kept.delete(kept.keys().next().value!);
}

export const dropAnswers = (itemId: string, template: string): void => {
  kept.delete(keyOf(itemId, template));
};
