import { describe, expect, it } from 'vitest';
import { defineItemKinds, type ItemPart, type ItemRuleBody } from '@liveworkspace/automations/item';
import { rulePicture, type PictureKinds } from './rule-picture';

// A rule as its picture (liveworkspace/docs/specs/018-automations/automations.md "A gallery that suggests").
const KINDS = defineItemKinds({ itemWord: 'document', collab: true, tabTemplates: true });
const rule = (trigger: ItemPart, steps: ItemPart[], conditions: ItemPart[] = []) =>
  ({ trigger, steps, conditions }) as Pick<ItemRuleBody, 'trigger' | 'steps' | 'conditions'>;
const said = (r: ReturnType<typeof rule>, own?: PictureKinds) =>
  rulePicture(r, KINDS, own).map((s) => `${s.as}:${s.label}`);
const email = (to: object) => ({ kind: 'email', to });

describe('a rule’s picture', () => {
  it('is its trigger, what it asks, and its steps, in order', () => {
    expect(
      said(
        rule(
          { kind: 'scheduled', every: 'week', days: [5] },
          [{ kind: 'ai', task: 'summarise' }, email({ owner: true })],
          [{ kind: 'who', who: [{ role: 'editor' }] }],
        ),
      ),
    ).toEqual(['trigger:Every Friday', 'condition:An Editor', 'step:AI Summary', 'step:Email']);
  });

  it('words each time, wait and email by what it holds', () => {
    const first = (t: object) => said(rule(t as ItemPart, []))[0];
    expect(first({ kind: 'scheduled', every: 'day' })).toBe('trigger:Every Day');
    expect(first({ kind: 'scheduled', every: 'week' })).toBe('trigger:Every Monday');
    expect(first({ kind: 'scheduled', every: 'month' })).toBe('trigger:Every Month');
    expect(first({ kind: 'not_edited', days: 90 })).toBe('trigger:90 Days Quiet');
    const step = (s: object) => said(rule({ kind: 'manual' }, [s as ItemPart]))[1];
    expect(step({ kind: 'wait', hours: 24 })).toBe('step:1 Day');
    expect(step({ kind: 'wait', hours: 5 })).toBe('step:5 Hours');
    expect(step(email({ person: 'a' }))).toBe('step:Email One Person');
    expect(step(email({ trigger: true }))).toBe('step:Email Them');
    expect(step({ kind: 'notify', via: 'teams' })).toBe('step:Teams');
  });

  it('shows both ways of an If / Else, and a condition asked again after its Wait', () => {
    const branch = {
      kind: 'if',
      conditions: [],
      then: [email({ person: 'a' })],
      else: [email({ owner: true })],
    };
    expect(said(rule({ kind: 'manual' }, [branch])).slice(1)).toEqual([
      'step:This or That',
      'step:Email One Person',
      'step:Email',
    ]);
    expect(
      said(
        rule(
          { kind: 'joined' },
          [{ kind: 'wait', hours: 48 }, email({ owner: true })],
          [{ kind: 'who', who: [{ person: 'a' }] }],
        ),
      ),
    ).toEqual(['trigger:Someone Joins', 'step:2 Days', 'condition:The Right Person', 'step:Email']);
  });

  it('takes an app’s own words, its yes first and its end; a kind nobody worded reads by its name', () => {
    const own: PictureKinds = {
      steps: { add_tab: { label: 'Fresh Tab', glyph: () => null } },
      asksFirst: (s) => s['ask'] === true,
      end: 'Put Back',
    };
    const dated = rule({ kind: 'on_date', until: {} }, [{ kind: 'add_tab', ask: true }]);
    expect(said(dated, own)).toEqual([
      'trigger:On a Date',
      'step:Your Yes',
      'step:Fresh Tab',
      'step:Put Back',
    ]);
    expect(said(dated)).toEqual(['trigger:On a Date', 'step:Add a Tab from a Template']);
    expect(said(rule({ kind: 'tab_added' }, [{ kind: 'gone' }], [{ kind: 'tab' }]))).toEqual([
      'trigger:Tab Added',
      'condition:Tab',
      'step:gone',
    ]);
  });
});
