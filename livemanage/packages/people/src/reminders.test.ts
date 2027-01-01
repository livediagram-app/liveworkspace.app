import { describe, expect, it } from 'vitest';
import { bringUp, readReminder, type Reminder } from './reminders';

const reminder = (over: Partial<Reminder>): Reminder => ({
  id: 'r',
  text: 'Ask about the course',
  doneOn: null,
  after: null,
  ...over,
});

describe('reminders', () => {
  it('come up in the next catchup and every one after until ticked', () => {
    const list = [reminder({ id: 'a' }), reminder({ id: 'b', doneOn: '2026-12-01' })];
    expect(bringUp(list, 'c1').map((r) => r.id)).toEqual(['a']);
    expect(bringUp(list, 'c2').map((r) => r.id)).toEqual(['a']);
    expect(bringUp(list, null).map((r) => r.id)).toEqual(['a']);
  });
  it('wait for the one after once moved past a catchup', () => {
    const list = [reminder({ after: 'c1' })];
    expect(bringUp(list, 'c1')).toEqual([]);
    expect(bringUp(list, 'c2')).toHaveLength(1);
    expect(bringUp(list, null)).toHaveLength(1);
  });
  it('are read from the fields they have and no others', () => {
    expect(readReminder({ id: 'r', text: ' Ask ', secret: 1 })).toEqual({
      id: 'r',
      text: 'Ask',
      doneOn: null,
      after: null,
    });
    expect(readReminder({ id: 'r', text: 'x', doneOn: '2026-12-01', after: 'c1' })).toEqual({
      id: 'r',
      text: 'x',
      doneOn: '2026-12-01',
      after: 'c1',
    });
    for (const bad of [
      null,
      { id: '', text: 'x' },
      { id: 'r', text: ' ' },
      { id: 'r', text: 'x'.repeat(501) },
      { id: 'r', text: 'x', doneOn: 'today' },
      { id: 'r', text: 'x', after: 5 },
    ])
      expect(readReminder(bad)).toBeNull();
  });
});
