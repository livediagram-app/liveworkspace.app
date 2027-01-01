// Republish When This Changes, as Connect Content applies it once the section is connected (docs/specs/
// 013-workspace/automations.md "Shortcuts"): the rule about this source is made, or turned on; one about a source the
// site no longer shows follows the section to its new one; and a switch turned off turns the rule off.

import { republishRule, republishRuleOf } from '@livesites/design/automations';
import type { AutomationsAccess } from '@liveworkspace/automations-ui/AutomationsContext';
import type { ItemListedRule } from '@liveworkspace/automations-ui/item/plumbing';
import { localZone } from '@liveworkspace/automations-ui/screen-clock';
import { readAutomations } from '@liveworkspace/automations-ui/use-automations';
import { changedRule } from './rule-edit';

type Source = { id: string; name: string };
export type RepublishAsk = {
  source: Source;
  /** The source the section showed before, when nothing on the site shows it now. */
  left: Source | null;
  /** What the switch was set to; null when it wasn't touched. */
  want: boolean | null;
};

/** What a rule about `ask` needs doing. Pure. */
export function republishPlan(rules: readonly ItemListedRule[], ask: RepublishAsk) {
  const now = republishRuleOf(rules, ask.source.id);
  const before = ask.left ? republishRuleOf(rules, ask.left.id) : null;
  const moved = before?.own ? before.rule : null;
  const want = ask.want ?? now?.rule.enabled ?? moved?.enabled ?? false;
  if (!want) return ask.want === false && now?.own && now.rule.enabled ? { off: now.rule } : null;
  if (now) return now.rule.enabled ? null : { on: now.rule };
  return { write: moved };
}

/** Applies it, and reads the list again so every place says so. Throws what the api refused. */
export async function applyRepublish(access: AutomationsAccess, ask: RepublishAsk): Promise<void> {
  const { scope, plumbing } = access;
  const { client, track } = plumbing;
  const { rules } = (await client.list(scope)) as unknown as { rules: ItemListedRule[] };
  const plan = republishPlan(rules, ask);
  if (!plan) return;
  if ('off' in plan) {
    await client.toggle(scope, plan.off!.id, false);
    track('rule_off');
  } else if ('on' in plan) {
    await client.toggle(scope, plan.on!.id, true);
    track('rule_on');
  } else {
    const timeZone = plan.write?.timeZone ?? localZone();
    const body = changedRule(plan.write, ask.left, ask.source, rules, (source, taken) =>
      republishRule(source, { timeZone, rules: taken }),
    );
    if (plan.write) {
      await client.update(scope, plan.write.id, body, plan.write.edited.at);
      if (!plan.write.enabled) await client.toggle(scope, plan.write.id, true);
    } else {
      await client.create(scope, body);
      track('rule_created');
    }
  }
  await readAutomations(client, scope);
}
