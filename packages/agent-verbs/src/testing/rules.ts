// Rules for the shared rule suites: an app's kinds as the item engine defines them, a listed rule, the rules list and
// a run, in the shapes the api's `…/automations` routes answer.
import type { ItemRun } from '@liveworkspace/automations/item';
import { defineItemKinds } from '@liveworkspace/automations/item';
import type { ItemListedRule, ItemRulesList, RuleProduct, RuleStarter } from '../rules';
import { TEST_PRODUCT } from './product';

export const KINDS = defineItemKinds({ itemWord: 'document', collab: true, tabTemplates: true });

export const RULES: RuleProduct = {
  product: TEST_PRODUCT,
  kinds: KINDS,
  templates: [{ kind: 'retro', title: 'Retrospective' }],
};

/** Two ready-made rules: one that asks (a wait, a person, and a tab that may be left out), one that asks nothing. */
export const STARTERS: readonly RuleStarter[] = [
  {
    id: 'nudge',
    name: 'Nudge Someone',
    description: 'Someone hears about a comment later.',
    category: 'team',
    needs: ['connection'],
    questions: [
      { id: 'wait', kind: 'wait', label: 'After how long?', at: 'steps.0', sets: ['hours'] },
      { id: 'who', kind: 'mail_to', label: 'Who?', at: 'steps.1', sets: ['to'] },
      {
        id: 'tab',
        kind: 'tab',
        label: 'On one tab?',
        at: 'conditions.0',
        sets: ['tabs'],
        optional: true,
      },
    ],
    build: (item) => ({
      picks: [],
      body: {
        name: 'Nudge Someone',
        trigger: { kind: 'comment_added' },
        conditions: [{ kind: 'tab', tabs: [''] }],
        steps: [
          { kind: 'wait', hours: 24 },
          { kind: 'email', to: { person: '' }, subject: 'Still there', body: '{{comment}}' },
        ],
        chain: false,
        timeZone: item.timeZone,
      },
    }),
  },
  {
    id: 'keep',
    name: 'Keep a Copy',
    description: 'A copy is kept by hand.',
    category: 'safe',
    build: (item) => ({
      picks: [],
      body: {
        name: 'Keep a Copy',
        trigger: { kind: 'manual' },
        conditions: [],
        steps: [{ kind: 'take_snapshot', name: 'Kept' }],
        chain: false,
        timeZone: item.timeZone,
      },
    }),
  },
];

export const BY = { id: 'u1', name: 'Ana Costa', color: '#7c3aed' };
export const AT = Date.UTC(2026, 10, 1, 9);

export function listed(over: Partial<ItemListedRule> = {}): ItemListedRule {
  return {
    id: 'r1',
    name: 'Comments by email',
    enabled: true,
    trigger: { kind: 'comment_added' },
    conditions: [],
    steps: [{ kind: 'email', to: { owner: true }, subject: 'New comment', body: '{{comment}}' }],
    chain: false,
    timeZone: 'UTC',
    made: { by: BY, at: AT },
    edited: { by: BY, at: AT, ai: true },
    stats: { lastRunAt: null, nextAt: null, runsThisWeek: 0, failuresInARow: 0 },
    needs: [],
    attention: [],
    ...over,
  };
}

export const TABS = [
  { id: 't1', name: 'Overview' },
  { id: 't2', name: 'Retro' },
];

export function listOf(rules: ItemListedRule[] = [listed()]): ItemRulesList {
  return {
    rules,
    runsToday: 3,
    runsPerDay: 1000,
    tabs: TABS,
    people: [BY],
  };
}

export function runOf(over: Partial<ItemRun> = {}): ItemRun {
  return {
    id: 'run1',
    ruleId: 'r1',
    ruleName: 'Comments by email',
    at: AT,
    result: 'done',
    tookMs: 12,
    subject: { id: 't1', title: 'Overview' },
    steps: [
      { kind: 'trigger', text: 'Ana Costa commented' },
      { kind: 'condition', ok: false, text: 'Tab is Retro' },
      { kind: 'action', ok: true, text: 'Sent email to the owner', already: true },
    ],
    ...over,
  };
}
