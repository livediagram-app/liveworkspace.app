// Which of the site's rules the Publish panel's foot speaks for (docs/specs/013-workspace/automations.md "Shortcuts"):
// the one that publishes once on a day, and the one that publishes on a schedule. A day that has gone is done: its rule
// stays listed in Automations and is the one a new Publish Later sets again. Pure.

import { ON_DATE } from '@liveworkspace/automations/item';
import { publishTimeRule, type Found } from '@livesites/design/automations';
import type { ItemListedRule } from '@liveworkspace/automations-ui/item/plumbing';
import type { StoppedPublish } from '@livesites/api-schema/publish';

export type PublishRules = {
  later: Found<ItemListedRule> | null;
  schedule: Found<ItemListedRule> | null;
  /** A Publish Later whose day has gone, to set again rather than leave one more behind. */
  done: ItemListedRule | null;
};

export function publishRulesOf(
  rules: readonly ItemListedRule[],
  now: number,
  stopped?: StoppedPublish | undefined,
): PublishRules {
  const gone = (r: ItemListedRule) =>
    r.trigger.kind === ON_DATE &&
    !r.paused &&
    r.enabled &&
    (r.stats.nextAt == null || r.stats.nextAt < now) &&
    stopped?.ruleId !== r.id;
  const past = publishTimeRule(rules.filter(gone), 'later');
  return {
    later: publishTimeRule(
      rules.filter((r) => !gone(r)),
      'later',
    ),
    schedule: publishTimeRule(rules, 'schedule'),
    done: past?.own ? past.rule : null,
  };
}
