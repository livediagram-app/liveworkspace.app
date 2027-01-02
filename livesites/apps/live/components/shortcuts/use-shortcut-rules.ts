'use client';

// The site's rules as a shortcut reads and writes them (docs/specs/013-workspace/automations.md "Shortcuts"): the one
// list the Automations screen shares, and ordinary changes to it through the ordinary route, so what is made here is
// listed, changed, turned off and deleted there like any other. Null for anyone but a signed-in Editor of the whole
// site (AutomationsHost gives them no access), so a shortcut draws nothing for them.

import { useEffect, useMemo, useState } from 'react';
import type { ItemRuleBody } from '@liveworkspace/automations/item';
import { AutomationRefusal } from '@liveworkspace/automations-ui/automations-client';
import {
  useAutomationsAccess,
  type AutomationsAccess,
} from '@liveworkspace/automations-ui/AutomationsContext';
import type { ItemListedRule } from '@liveworkspace/automations-ui/item/plumbing';
import { refusalWords } from '@liveworkspace/automations-ui/refusal-words';
import {
  useAutomations,
  type AutomationsStatus,
} from '@liveworkspace/automations-ui/use-automations';
import {
  automationsTierOf,
  monthOfRuns,
} from '@liveworkspace/automations-ui/tier/automations-tier';
import { useItemTier, type ItemTierView } from '@liveworkspace/subscription-ui/item-tier';
import { timePassed } from './publish-rules';
import type { Skip } from './shortcut-words';

export type ShortcutRules = {
  access: AutomationsAccess;
  status: AutomationsStatus;
  rules: readonly ItemListedRule[];
  /** What is under way, by the name it was started with. */
  busy: string | null;
  error: string | null;
  clearError: () => void;
  reload: () => void;
  /** Writes a rule: a new one, or `existing` changed. It is on afterwards either way. */
  set: (existing: ItemListedRule | null, body: ItemRuleBody) => Promise<boolean>;
  turn: (rule: ItemListedRule, on: boolean) => Promise<boolean>;
  takeOver: (rule: ItemListedRule) => Promise<boolean>;
  remove: (rule: ItemListedRule) => Promise<boolean>;
  openRule: (rule: ItemListedRule) => void;
  openRuns: (rule: ItemListedRule) => void;
  openAll: () => void;
  /** The owner's month of runs is used, where this person may know it. */
  month: { used: number; limit: number } | null;
  tier: ItemTierView;
};

const NONE: readonly ItemListedRule[] = [];

/** Said in place of turning on a rule that could never run: its time can pass between the draw and the press. */
export const TIME_PASSED = 'Its time has passed, so it can’t run. Pick a new time.';

/** A change that never landed. */
export const NOT_SAVED = 'Couldn’t save this. Check your connection and try again.';

/** Why a change was refused, in words; a request that never landed says to try again. */
export const changeErrorWords = (error: unknown): string =>
  error instanceof AutomationRefusal ? refusalWords(error, 'site') : NOT_SAVED;

export function useShortcutRules(): ShortcutRules | null {
  const access = useAutomationsAccess();
  const client = access?.plumbing.client ?? null;
  const api = useAutomations(client, access?.scope ?? null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const tier = useItemTier(api.data?.owner);
  const month = useMemo(
    () => (api.data ? monthOfRuns(automationsTierOf(api.data, tier)) : null),
    [api.data, tier],
  );
  return useMemo(() => {
    if (!access || api.status === 'refused') return null;
    const { track } = access.plumbing;
    const run = async (name: string, work: () => Promise<void>): Promise<boolean> => {
      setBusy(name);
      setError(null);
      try {
        await work();
        return true;
      } catch (err) {
        setError(changeErrorWords(err));
        // Deleted by someone else: the rules are read again, so its line goes and the next press sets a new one.
        if (err instanceof AutomationRefusal && err.code === 'automation_not_found') api.reload();
        return false;
      } finally {
        setBusy(null);
      }
    };
    // Never on with a time gone by: it would say it publishes and never could.
    const refusePassed = (rule: ItemListedRule): boolean => {
      const passed = timePassed(rule, Date.now());
      if (passed) setError(TIME_PASSED);
      return passed;
    };
    return {
      access,
      status: api.status,
      rules: (api.data?.rules as readonly ItemListedRule[] | undefined) ?? NONE,
      busy,
      error,
      clearError: () => setError(null),
      reload: api.reload,
      set: (existing, body) =>
        run('set', async () => {
          const saved = await api.save(existing?.id ?? null, body, existing?.edited.at);
          if (!existing) track('rule_created');
          if (!saved.enabled) {
            await api.toggle(saved.id, true);
            if (existing) track('rule_on');
          }
        }),
      turn: async (rule, on) =>
        !(on && refusePassed(rule)) &&
        run('turn', async () => {
          await api.toggle(rule.id, on);
          track(on ? 'rule_on' : 'rule_off');
        }),
      // Saved as it is by this person, who is its author from then on, then turned on.
      takeOver: async (rule) =>
        !refusePassed(rule) &&
        run('takeOver', async () => {
          const { name, trigger, conditions, steps, chain, timeZone } = rule;
          await api.save(
            rule.id,
            { name, trigger, conditions, steps, chain, timeZone },
            rule.edited.at,
          );
          await api.toggle(rule.id, true);
          track('rule_taken_over');
        }),
      remove: (rule) =>
        run('remove', async () => {
          await api.remove(rule.id);
          track('rule_deleted');
        }),
      openRule: (rule) => access.open({ view: 'rule', ruleId: rule.id }),
      openRuns: (rule) => access.open({ view: 'runs', ruleId: rule.id }),
      openAll: () => access.open({ view: 'rules' }),
      month,
      tier,
    };
  }, [access, api, busy, error, month, tier]);
}

/** The rule's last run, when it did nothing: read once as the place shows, and again after a run. */
export function useLastSkip(
  shortcut: ShortcutRules | null,
  rule: ItemListedRule | null,
): Skip | null {
  const client = shortcut?.access.plumbing.client;
  const scope = shortcut?.access.scope;
  const id = rule?.id ?? null;
  const lastRunAt = rule?.stats.lastRunAt ?? null;
  const [read, setRead] = useState<{ id: string; skip: Skip | null } | null>(null);
  useEffect(() => {
    if (!client || !scope || !id) return;
    let left = false;
    client.runs(scope, { rule: id, limit: 1 }).then(
      ({ runs }) => {
        const [last] = runs;
        if (!left)
          setRead({
            id,
            skip:
              last?.result === 'skipped' && last.reason
                ? { at: last.at, reason: last.reason }
                : null,
          });
      },
      // Only a line less: the rule itself reads as on.
      () => {},
    );
    return () => {
      left = true;
    };
  }, [client, scope, id, lastRunAt]);
  return read && read.id === id ? read.skip : null;
}
