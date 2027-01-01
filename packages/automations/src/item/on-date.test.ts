// On a Date and Approval Given (liveworkspace automations.md "Triggers every app has"): read, refused, worded, and
// when their moments come, across clock changes.
import { describe, expect, it } from 'vitest';
import { latestMissed, nextMoment } from '../schedule';
import type { AutomationOnDate } from '../types';
import { defineItemKinds } from './define';
import { isDateEnd } from './on-date';
import { readItemRule } from './validate';

const plain = defineItemKinds({ itemWord: 'document', collab: false, tabTemplates: false });
const ends = defineItemKinds({
  itemWord: 'site',
  collab: false,
  tabTemplates: false,
  dateEnds: true,
});
const step = { kind: 'take_snapshot', name: 'Kept' };
const read = (trigger: object, kinds = ends) =>
  readItemRule({ name: 'R', trigger, conditions: [], steps: [step], timeZone: 'UTC' }, kinds);

const DAY = { kind: 'on_date', on: '2027-01-14', at: '09:00' } as const;
const until = { on: '2027-02-14', at: '09:00' };
const at = (iso: string) => Date.parse(iso);

describe('On a Date', () => {
  it('reads a day and a time, and an end only where the app has one', () => {
    expect(read(DAY)).toMatchObject({ body: { trigger: DAY } });
    expect(read({ ...DAY, until })).toMatchObject({ body: { trigger: { ...DAY, until } } });
    expect(read({ ...DAY, until }, plain)).toMatchObject({ path: 'trigger.until' });
    expect(read(DAY, plain)).toMatchObject({ body: { trigger: DAY } });
  });

  it('refuses a day that is none, a time off the quarter hour and an end not after its start', () => {
    expect(read({ ...DAY, on: '2027-02-30' })).toMatchObject({ path: 'trigger.on' });
    expect(read({ ...DAY, at: '09:10' })).toMatchObject({ path: 'trigger.at' });
    expect(read({ ...DAY, until: { on: DAY.on, at: DAY.at } })).toMatchObject({
      path: 'trigger.until',
    });
    expect(read({ ...DAY, until: { on: '2027-01-13', at: '23:45' } })).toMatchObject({
      path: 'trigger.until',
    });
    expect(read({ ...DAY, until: { on: DAY.on, at: '09:15' } })).toHaveProperty('body');
  });

  it('says its days in the sentence, and nobody is behind it', () => {
    const def = ends.trigger('on_date')!;
    const names = { itemWord: 'site' as const };
    expect(def.words(DAY, names)).toEqual([{ chip: 'On 14 Jan 2027 at 9:00', trigger: true }]);
    expect(def.words({ ...DAY, until }, names)).toEqual([
      { chip: 'On 14 Jan 2027 at 9:00 until 14 Feb 2027 at 9:00', trigger: true },
    ]);
    // The Audit Trail says which of its two moments a run was.
    const said = (t: AutomationOnDate, data?: object) =>
      def.said(t, { id: 'e', kind: 'on_date', at: 0, ...(data ? { data } : {}) } as never, names);
    const both = { ...DAY, until };
    const end = def.momentData!(both, at('2027-02-14T09:00:00Z'), 'UTC');
    expect(said(DAY)).toBe('Automation · On 14 Jan 2027 at 9:00');
    expect(said(both)).toMatch(/^Automation · The start of 14 Jan 2027 at 9:00 until /);
    expect(said(both, end)).toMatch(/^Automation · The end of 14 Jan 2027 at 9:00 until /);
    expect(def.personless).toBe(true);
    // Only its moments start it, never something that happened.
    expect(def.hears).toEqual([]);
    expect(def.matches(DAY, { id: 'e', kind: 'edited', at: 0, by: null } as never)).toBe(false);
    expect(read(def.defaults())).toHaveProperty('body');
  });

  it('comes once, then its end, then never again', () => {
    const t: AutomationOnDate = { ...DAY, until };
    const [start, end] = [at('2027-01-14T09:00:00Z'), at('2027-02-14T09:00:00Z')];
    expect(nextMoment(t, 'UTC', at('2026-12-31T00:00:00Z'))).toBe(start);
    expect(nextMoment(t, 'UTC', start)).toBe(end);
    expect(nextMoment(t, 'UTC', end)).toBeNull();
    expect(nextMoment(DAY, 'UTC', start)).toBeNull();
    const def = ends.trigger('on_date')!;
    const data = (m: number) => ({ data: def.momentData!(t, m, 'UTC') });
    expect([isDateEnd(data(start)), isDateEnd(data(end))]).toEqual([false, true]);
    expect(def.momentData!(DAY, start, 'UTC')).toEqual({});
  });

  it('runs late within a day, and never after', () => {
    const start = at('2027-01-14T09:00:00Z');
    expect(latestMissed(DAY, 'UTC', start - 1, start + 23 * 3_600_000)).toBe(start);
    expect(latestMissed(DAY, 'UTC', start - 1, start + 25 * 3_600_000)).toBeNull();
    expect(latestMissed(DAY, 'UTC', start, start + 1)).toBeNull();
  });

  it('keeps to the rule’s own clock across a change', () => {
    // London, 28 March 2027: 01:00 goes to 02:00, so 01:30 is the first minute after.
    const spring = { ...DAY, on: '2027-03-28', at: '01:30' };
    expect(nextMoment(spring, 'Europe/London', at('2027-03-01T00:00:00Z'))).toBe(
      at('2027-03-28T01:00:00Z'),
    );
    // 31 October 2027: 01:30 comes twice, and the first counts.
    const autumn = { ...DAY, on: '2027-10-31', at: '01:30' };
    expect(nextMoment(autumn, 'Europe/London', at('2027-10-01T00:00:00Z'))).toBe(
      at('2027-10-31T00:30:00Z'),
    );
    expect(nextMoment({ ...DAY, on: '2027-07-01' }, 'Europe/London', 0)).toBe(
      at('2027-07-01T08:00:00Z'),
    );
  });
});

describe('Approval Given', () => {
  it('is left out where the app offers no approvals, and only it', () => {
    const none = defineItemKinds({
      itemWord: 'Space',
      collab: false,
      tabTemplates: false,
      approvals: false,
    });
    expect(none.trigger('approval_given')).toBeUndefined();
    expect(none.trigger('on_date')).toBeDefined();
  });

  it('is every app’s, about the item and by whoever approved last', () => {
    for (const kinds of [plain, ends]) {
      const def = kinds.trigger('approval_given')!;
      expect(def.hears).toEqual(['approval_given']);
      expect(def.personless).toBeUndefined();
      expect(
        def.said(
          { kind: 'approval_given' },
          { id: 'e', kind: 'approval_given', at: 0, by: { id: 'u', name: 'Ana', color: '' } },
          { itemWord: 'site' },
        ),
      ).toBe('Ana approved it');
    }
  });
});
