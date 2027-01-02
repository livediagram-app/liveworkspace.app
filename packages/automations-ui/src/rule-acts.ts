// What a rule's row and menu do, and a template turned on (liveworkspace/docs/specs/018-automations/automations.md
// "The Automations screen", "A gallery that suggests"): each call over the one list, its telemetry and its toast.
import { debugLog } from '@liveworkspace/workbench/lib/debug-log';
import type { useToast } from '@liveworkspace/workbench/hooks/ui/useToast';
import { AutomationRefusal } from './automations-client';
import type { AutomationsTarget } from './AutomationsContext';
import type { useAutomationsKit } from './kit-context';
import { duplicateOffWords, ruleOnOffWords, rulesFullWords } from './tier/tier-words';
import type { ListedRule, RuleBody } from './types';
import type { useAutomations } from './use-automations';

export function ruleActs({
  kit,
  api,
  toast,
  withBusy,
  rules,
  rulesMax,
  full,
  saysWhy,
  onTarget,
  onRun,
}: {
  kit: Pick<ReturnType<typeof useAutomationsKit>, 'plumbing' | 'runRule'>;
  api: ReturnType<typeof useAutomations>;
  toast: ReturnType<typeof useToast>;
  withBusy: (id: string, work: () => Promise<void>) => Promise<void>;
  rules: readonly ListedRule[];
  rulesMax: number;
  full: boolean;
  /** Whether a press the limit would refuse is off and says why. */
  saysWhy: boolean;
  onTarget: (next: AutomationsTarget) => void;
  onRun: (rule: ListedRule) => void;
}) {
  const { track, words } = kit.plumbing;

  // `verb` and the rule's name say what failed ("Couldn’t delete “Tidy Up”."), so the toast
  // reads right later.
  const failed = (what: string, verb: string, name: string) => (error: unknown) => {
    debugLog(`[automations] ${what}.failed`, { error: String(error) });
    toast.error(
      error instanceof AutomationRefusal
        ? // A rule made elsewhere since the list was read filled the item.
          error.code === 'automation_rules_full'
          ? what === 'toggle'
            ? ruleOnOffWords(rules.length, rulesMax, words.item)
            : rulesFullWords(rulesMax, rulesMax, words.item)
          : error.message
        : `Couldn’t ${verb} “${name}”. Check your connection and try again.`,
    );
  };

  const actionsFor = (rule: ListedRule) => ({
    onOpen: () => onTarget({ view: 'rule', ruleId: rule.id }),
    ...(kit.runRule?.offered(rule) ? { onRun: () => onRun(rule) } : {}),
    onToggle: (enabled: boolean) =>
      void withBusy(rule.id, async () => {
        await api.toggle(rule.id, enabled);
        track(enabled ? 'rule_on' : 'rule_off');
      }).catch(failed('toggle', enabled ? 'turn on' : 'turn off', rule.name)),
    onDuplicate: () =>
      void api
        .duplicate(rule.id)
        .then(
          (copy) => toast.success(`Made the rule “${copy.name}”`),
          failed('duplicate', 'duplicate', rule.name),
        ),
    // With Pro on, a full item's Duplicate is off and says why, and so is a rule's switch while the item holds more
    // rules than its own bound (owner, 2026-11-22): never a press the api refuses.
    duplicateOff: saysWhy && full ? duplicateOffWords(rulesMax, words.item) : undefined,
    switchOnOff:
      saysWhy && rules.length > rulesMax
        ? ruleOnOffWords(rules.length, rulesMax, words.item)
        : undefined,
    onRunLog: () => onTarget({ view: 'runs', ruleId: rule.id }),
    onFixConnection: () => onTarget({ view: 'connections' }),
    onTakeOver: () =>
      void withBusy(rule.id, async () => {
        const { name, trigger, conditions, steps, chain, timeZone } = rule;
        await api.save(
          rule.id,
          { name, trigger, conditions, steps, chain, timeZone },
          rule.edited.at,
        );
        await api.toggle(rule.id, true);
        track('rule_taken_over');
        toast.success(`The rule “${rule.name}” now runs as you`);
      }).catch(failed('take over', 'take over', rule.name)),
    onDelete: () =>
      void api.remove(rule.id).then(
        () => {
          track('rule_deleted');
          toast.info(`Deleted the rule “${rule.name}”`);
        },
        failed('delete', 'delete', rule.name),
      ),
  });

  /** A whole new rule, saved and on; undone or opened from its toast. */
  const turnOn = async (body: RuleBody) => {
    const made = await api.save(null, body);
    track('rule_created');
    const rule = made.enabled ? made : await api.toggle(made.id, true);
    toast.action({
      key: `rule-on:${rule.id}`,
      tone: 'success',
      message: `${rule.name} is on.`,
      actions: [
        { label: 'Open Rule', onSelect: () => onTarget({ view: 'rule', ruleId: rule.id }) },
        {
          label: 'Undo',
          onSelect: () =>
            void api
              .remove(rule.id)
              .then(() => track('rule_deleted'), failed('delete', 'undo', rule.name)),
        },
      ],
    });
  };

  return { actionsFor, turnOn };
}
