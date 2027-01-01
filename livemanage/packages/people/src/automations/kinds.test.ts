import { describe, expect, it } from 'vitest';
import { readItemRule, ruleNeedsPerson } from '@liveworkspace/automations/item';
import { KINDS, SUMMARY_STEP } from './kinds';

const check = (trigger: object, step: object) => {
  const rule = {
    name: 'x',
    on: true,
    timeZone: 'Europe/London',
    trigger,
    conditions: [],
    steps: [step],
  };
  const read = readItemRule(rule, KINDS);
  return 'body' in read ? 'ok' : read.message;
};
const names = (list: readonly { kind: string }[]) => list.map((k) => k.kind);

describe('what a rule in a person’s file can do', () => {
  it('starts on what happens to a person, and not on tabs or comments, which they have not', () => {
    const triggers = names(KINDS.triggers);
    for (const kind of [
      'catchup_finished',
      'performance_added',
      'action_created',
      'action_overdue',
      'catchup_tomorrow',
      'review_ending',
      'scheduled',
    ])
      expect(triggers).toContain(kind);
    for (const kind of triggers) expect(kind).not.toMatch(/tab|comment/);
  });
  it('has no step that gives what is in the file to a model', () => {
    expect(names(KINDS.actions)).not.toContain('ai');
    expect(KINDS.unavailable('ai')?.reason).toBe(
      'A rule can’t give a person’s file to AI. Remove this step.',
    );
    expect(names(KINDS.conditions)).not.toContain('tab');
  });
  it('writes nothing into another app’s file', () => {
    expect(names(KINDS.actions).toSorted()).toEqual(
      [
        'email',
        SUMMARY_STEP,
        'if',
        'notify',
        'revert_snapshot',
        'take_snapshot',
        'wait',
      ].toSorted(),
    );
  });
  it('lets only a person set up what goes out of the file', () => {
    const asks = (step: object) => ruleNeedsPerson({ steps: [step] as never }, KINDS);
    const email = (to: object) => ({ kind: 'email', to, subject: 's', body: 'b' });
    expect(asks(email({ addresses: ['someone@example.com'] }))).toBe(true);
    expect(asks(email({ person: 'user_1' }))).toBe(true);
    expect(asks({ kind: 'notify', via: 'slack', webhook: 'w', text: 't' })).toBe(true);
    expect(asks({ kind: 'if', conditions: [], then: [email({ person: 'u' })], else: [] })).toBe(
      true,
    );
    expect(asks({ kind: 'email', subject: 's', body: 'b' })).toBe(true);
    expect(asks(email({ owner: true }))).toBe(false);
    expect(asks({ kind: 'take_snapshot', name: 'x' })).toBe(false);
  });
  it('offers no value that would say how someone is doing', () => {
    expect(KINDS.values.map((v) => v.name).sort((a, b) => a.localeCompare(b, 'en-US'))).toEqual([
      'action.due',
      'action.text',
      'item.name',
      'item.url',
    ]);
  });
  it('emails a summary only after a finished catchup', () => {
    const step = { kind: SUMMARY_STEP };
    expect(check({ kind: 'catchup_finished' }, step)).toBe('ok');
    expect(check({ kind: 'action_created' }, step)).toContain('after a finished catchup');
  });
  it('says each in words', () => {
    const event = {
      id: '1',
      kind: 'x',
      at: 0,
      by: { id: 'u', name: 'Olive', color: '#000' },
      data: { 'action.text': 'Move the launch' },
    };
    for (const trigger of KINDS.triggers) {
      const part = trigger.defaults();
      expect(trigger.said(part, event, { itemWord: 'person' } as never)).not.toContain('tab');
    }
    const step = KINDS.action(SUMMARY_STEP)!;
    expect(step.would(step.defaults(), {} as never)).toContain('summary');
    expect(step.words(step.defaults(), {} as never)).toHaveLength(1);
    expect(KINDS.value('action.text')!.fill({ event } as never)).toBe('Move the launch');
    expect(KINDS.value('action.due')!.fill({ event } as never)).toBe('');
  });
});
