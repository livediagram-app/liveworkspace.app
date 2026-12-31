// A site's rules held in memory, for the shortcuts' tests: the api's answers to what a shortcut asks of it.
import type { ReactNode } from 'react';
import { vi, type Mock } from 'vitest';
import type { ItemRuleBody } from '@liveworkspace/automations/item';
import {
  AutomationsContext,
  type AutomationsAccess,
} from '@liveworkspace/automations-ui/AutomationsContext';
import type { ItemListedRule } from '@liveworkspace/automations-ui/item/plumbing';
import type { AutomationsPlumbing } from '@liveworkspace/automations-ui/kit';

export type TestRule = Partial<ItemListedRule> & Pick<ItemListedRule, 'trigger' | 'steps'>;

export const listedRule = (over: TestRule): ItemListedRule =>
  ({
    id: 'r1',
    name: 'Rule',
    conditions: [],
    chain: false,
    timeZone: 'Europe/London',
    enabled: true,
    edited: { by: { name: 'Priya' }, at: 5 },
    stats: { lastRunAt: null, nextAt: null, runsThisWeek: 0, failuresInARow: 0 },
    attention: [],
    ...over,
  }) as unknown as ItemListedRule;

type Answer = { rule: ItemListedRule };
export type RulesWorld = {
  client: {
    list: Mock<() => Promise<unknown>>;
    create: Mock<(scope: unknown, body: ItemRuleBody) => Promise<Answer>>;
    update: Mock<
      (scope: unknown, id: string, body: ItemRuleBody, base?: number) => Promise<Answer>
    >;
    toggle: Mock<(scope: unknown, id: string, enabled: boolean) => Promise<Answer>>;
    remove: Mock<(scope: unknown, id: string) => Promise<void>>;
    runs: Mock<() => Promise<{ runs: { result: string; reason?: string; at: number }[] }>>;
  };
  track: Mock<(event: string, detail?: string) => void>;
  open: Mock<(target?: unknown) => void>;
  access: AutomationsAccess;
  rules: () => ItemListedRule[];
  wrap: (children: ReactNode) => ReactNode;
};

export function rulesWorld(first: ItemListedRule[] = []): RulesWorld {
  let rules = [...first];
  const put = (rule: ItemListedRule) => {
    rules = rules.some((r) => r.id === rule.id)
      ? rules.map((r) => (r.id === rule.id ? rule : r))
      : [...rules, rule];
    return { rule };
  };
  const one = (id: string) => rules.find((r) => r.id === id)!;
  const client = {
    list: vi.fn(async () => ({ rules, runsToday: 0, runsPerDay: 1000 })),
    create: vi.fn(async (_scope: unknown, body: ItemRuleBody) =>
      put(listedRule({ ...body, id: `r${rules.length + 1}` } as unknown as TestRule)),
    ),
    update: vi.fn(async (_scope: unknown, id: string, body: ItemRuleBody, _base?: number) =>
      put({ ...one(id), ...body } as unknown as ItemListedRule),
    ),
    toggle: vi.fn(async (_scope: unknown, id: string, enabled: boolean) => {
      const { paused: _paused, ...rest } = one(id);
      return put({ ...rest, enabled } as ItemListedRule);
    }),
    remove: vi.fn(async (_scope: unknown, id: string) => {
      rules = rules.filter((r) => r.id !== id);
    }),
    runs: vi.fn(async (): Promise<{ runs: { result: string; reason?: string; at: number }[] }> => ({
      runs: [],
    })),
  };
  const track = vi.fn();
  const open = vi.fn();
  const access = {
    scope: { ownerId: 'user_1', itemId: `site-${Math.random()}`, shareCode: null },
    plumbing: { client, track } as unknown as AutomationsPlumbing,
    open,
  } as unknown as AutomationsAccess;
  return {
    client,
    track,
    open,
    access,
    rules: () => rules,
    wrap: (children: ReactNode) => (
      <AutomationsContext.Provider value={access}>{children}</AutomationsContext.Provider>
    ),
  };
}

export const PUBLISH = { kind: 'publish_site' };
