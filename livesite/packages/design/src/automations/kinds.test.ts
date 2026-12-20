import { describe, expect, it } from 'vitest';
import {
  AGENT_CHANGED_EVENT,
  itemNames,
  itemRuleFormat,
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
import { AUTOMATIONS_TELEMETRY_CATEGORY, DESIGN_TRIGGERS, KINDS } from './index';

// livesite's Automations kinds (docs/specs/013-workspace/automations.md): the shared ones, the comment and action
// triggers, Add a Tab from a Template and Agent Made Changes. No Component Changed: a site's components change with
// its tab, never through the library.

const OUTLINE = {
  name: 'Brand',
  url: 'https://www.livesite.app/design/d1',
  ownerId: 'user_ana',
  tabs: [
    { id: 't1', name: 'Logo' },
    { id: 't2', name: 'Screens' },
  ],
  people: [{ id: 'user_ana', name: 'Ana Costa' }],
};
const NAMES = itemNames('design', OUTLINE);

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
  it('is a design’s registry: its word, comment threads and tab templates, and no reference of its own', () => {
    expect(KINDS.itemWord).toBe('design');
    expect(KINDS.collab).toBe(true);
    expect(KINDS.tabTemplates).toBe(true);
    expect(KINDS.ownRefs).toBeUndefined();
    expect(AUTOMATIONS_TELEMETRY_CATEGORY).toBe('Document');
  });

  it('describes every kind for agents and Describe a Rule', () => {
    expect(undescribedKinds(KINDS)).toEqual([]);
    const format = itemRuleFormat(KINDS);
    expect(format.trigger).toContain(`"kind":"${AGENT_CHANGED_EVENT}"`);
    expect(format.trigger).not.toContain('component_changed');
    expect(format.steps).toContain('"kind":"add_tab"');
  });

  it('holds the shared kinds, the comment and action triggers, and its own', () => {
    const kinds = KINDS.triggers.map((t) => t.kind);
    for (const kind of ['scheduled', 'edited', 'comment_added', 'action_done', 'joined'])
      expect(kinds).toContain(kind);
    expect(DESIGN_TRIGGERS.map((t) => t.name)).toEqual(['Agent Made Changes']);
    expect(KINDS.values.map((v) => v.name)).not.toContain('component.name');
    expect(KINDS.action('add_tab')?.name).toBe('Add a Tab from a Template');
    expect(KINDS.actions.map((a) => a.kind)).not.toContain('name_version');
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
