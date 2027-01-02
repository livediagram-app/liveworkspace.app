import { describe, expect, it } from 'vitest';
import {
  AGENT_CHANGED_EVENT,
  itemNames,
  itemRuleFormat,
  itemRuleSummary,
  itemRuleSentence,
  itemTriggerLine,
  readItemRule,
  sentenceText,
  undescribedKinds,
  type ItemEvent,
  type ItemPart,
  type ItemRule,
  type ItemRuleBody,
} from '@liveworkspace/automations/item';
import {
  ADD_TAB_UNAVAILABLE,
  AUTOMATIONS_TELEMETRY_CATEGORY,
  KINDS,
  NOT_A_SITES,
  SITE_TRIGGERS,
} from './index';

// livesites's Automations kinds (docs/specs/013-workspace/automations.md): the shared ones, the comment and action
// triggers and Agent Made Changes; Add a Tab from a Template is not available (a site has one tab). No Component Changed: a site's components change with
// its tab, never through the library.

const OUTLINE = {
  name: 'Brand',
  url: 'https://www.livesites.app/site/d1',
  ownerId: 'user_ana',
  tabs: [
    { id: 't1', name: 'Logo' },
    { id: 't2', name: 'Screens' },
  ],
  people: [{ id: 'user_ana', name: 'Ana Costa' }],
};
const NAMES = itemNames('site', OUTLINE);

const rule = (trigger: ItemPart, more: Partial<ItemRuleBody> = {}): ItemRuleBody => ({
  name: 'A Rule',
  trigger,
  conditions: [],
  steps: [{ kind: 'take_snapshot', name: 'Kept' }],
  chain: false,
  timeZone: 'UTC',
  ...more,
});

const STAMP = { by: { id: 'user_ana', name: 'Ana', color: '#111' }, at: 1 };
const stored = (body: ItemRuleBody): ItemRule => ({
  ...body,
  id: 'r1',
  enabled: true,
  made: STAMP,
  edited: STAMP,
});
const read = (body: unknown): ItemRuleBody => {
  const out = readItemRule(body, KINDS);
  if ('error' in out) throw new Error(`${out.path}: ${out.message}`);
  return out.body;
};
const sentence = (body: ItemRuleBody) => sentenceText(itemRuleSentence(stored(body), KINDS, NAMES));

const ANA = { id: 'user_ana', name: 'Ana Costa', color: '#111' };
describe('KINDS', () => {
  it('is a site’s registry: its word and comment threads, no tab templates (one tab a site), and a section, a source, a part, another rule, a form and a plan as its own references', () => {
    expect(KINDS.itemWord).toBe('site');
    expect(KINDS.collab).toBe(true);
    expect(KINDS.tabTemplates).toBe(false);
    expect(KINDS.ownRefs?.map((r) => r.field)).toEqual([
      'section',
      'source',
      'node',
      'change',
      'form',
      'planId',
    ]);
    expect(AUTOMATIONS_TELEMETRY_CATEGORY).toBe('Document');
  });

  it('describes every kind for agents and Describe a Rule', () => {
    expect(undescribedKinds(KINDS)).toEqual([]);
    const format = itemRuleFormat(KINDS);
    expect(format.trigger).toContain(`"kind":"${AGENT_CHANGED_EVENT}"`);
    expect(format.trigger).not.toContain('component_changed');
    expect(format.steps).not.toContain('"kind":"add_tab"');
  });

  it('offers nothing a site can’t use, and a rule saved with one still reads', () => {
    const format = itemRuleFormat(KINDS);
    for (const kind of NOT_A_SITES)
      expect(format.trigger + format.steps, kind).not.toContain(`"kind":"${kind}"`);
    for (const kind of ['tab_added', 'tab_removed']) {
      const old = read(rule({ kind }));
      expect(sentence(old)).toContain(KINDS.trigger(kind)!.name);
    }
    const target = { app: 'livesites', item: 's2', title: 'Shop' };
    const publishes = rule({ kind: 'manual' }, { steps: [{ kind: 'site_publish', target }] });
    expect(read(publishes).steps).toEqual(publishes.steps);
  });

  it('holds the shared kinds, the comment and action triggers, and its own', () => {
    const kinds = KINDS.triggers.map((t) => t.kind);
    for (const kind of ['scheduled', 'edited', 'comment_added', 'action_done', 'joined'])
      expect(kinds).toContain(kind);
    expect(SITE_TRIGGERS.map((t) => t.name)).toEqual([
      'Site Published',
      'Publish Failed',
      'Connected Content Changed',
      'Changes Waiting',
      'Contact Form Answered',
      'Agent Made Changes',
    ]);
    for (const kind of ['on_date', 'approval_given']) expect(kinds).toContain(kind);
    expect(KINDS.values.map((v) => v.name)).not.toContain('component.name');
    expect(KINDS.action('add_tab')).toBeUndefined();
    expect(KINDS.actions.map((a) => a.kind)).not.toContain('name_version');
  });
});

// A rule saved before a site had one tab (docs/specs/013-workspace/automations.md "Steps of its own").
describe('a saved Add a Tab from a Template', () => {
  const saved = rule(
    { kind: 'manual' },
    {
      steps: [
        { kind: 'take_snapshot', name: 'Kept' },
        { kind: 'add_tab', template: 'bakery', name: 'Another' },
      ],
    },
  );

  it('is a step this app no longer offers, with its name and why', () => {
    expect(KINDS.unavailable('add_tab')).toEqual(ADD_TAB_UNAVAILABLE);
    expect(KINDS.unavailableSteps).toEqual([ADD_TAB_UNAVAILABLE]);
    expect(ADD_TAB_UNAVAILABLE.reason).toBe(
      'A site has one page tree in one tab, so a rule can’t add a tab. Remove this step.',
    );
    expect(KINDS.unavailable('take_snapshot')).toBeUndefined();
    expect(KINDS.unavailable('made_up')).toBeUndefined();
  });

  it('reads by its name in the sentence and a reader’s summary', () => {
    expect(sentence(saved)).toContain('Add a Tab from a Template');
    const summary = itemRuleSummary(stored(saved), KINDS, NAMES);
    expect(summary.steps.map((s) => s.words)).toEqual([
      expect.any(String),
      'Add a Tab from a Template',
    ]);
  });

  it('is refused when the rule is saved again, on the step, in its own words', () => {
    const out = readItemRule(saved, KINDS);
    expect(out).toMatchObject({
      error: 'automation_step_unsupported',
      path: 'steps.1.kind',
      message: ADD_TAB_UNAVAILABLE.reason,
    });
  });
});

describe('Agent Made Changes', () => {
  it('reads with or without a tab, keeps to its tab, and says who', () => {
    const def = KINDS.trigger(AGENT_CHANGED_EVENT)!;
    const any = read(rule({ kind: AGENT_CHANGED_EVENT }));
    const onTab = read(rule({ kind: AGENT_CHANGED_EVENT, tab: 't2' }));
    const event: ItemEvent = {
      id: 'agent:cs1',
      kind: AGENT_CHANGED_EVENT,
      at: 1,
      tab: 't1',
      by: { ...ANA, name: 'Robot' },
    };
    expect(def.tabbed).toBe(true);
    expect(def.line).toContain('the site');
    expect(def.matches(any.trigger, event)).toBe(true);
    expect(def.matches(onTab.trigger, event)).toBe(false);
    expect(itemTriggerLine(stored(any), event, KINDS, NAMES).text).toBe('Robot changed Logo');
    expect(sentence(onTab)).toContain('Screens');
  });
});
