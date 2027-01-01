import { describe, expect, it } from 'vitest';
import { catchupStatus, type CadenceInput } from './cadence';

const base: CadenceInput = {
  rhythm: 'none',
  nudge: { mode: 'usual' },
  addedOn: '2026-01-01',
  catchups: [],
  today: '2026-06-01',
};
const status = (over: Partial<CadenceInput>) => catchupStatus({ ...base, ...over });

describe('the next catchup', () => {
  it('is the last one plus the rhythm, whatever order they come in', () => {
    const catchups = ['2026-05-20', '2026-05-27', '2026-05-13'];
    expect(status({ rhythm: 'weekly', catchups }).due).toBe('2026-06-03');
    expect(status({ rhythm: 'fortnightly', catchups }).due).toBe('2026-06-10');
    expect(status({ rhythm: 'monthly', catchups: ['2026-01-31'] }).due).toBe('2026-02-28');
  });
  it('counts from the day the person was added when there is none yet', () => {
    expect(status({ rhythm: 'weekly', addedOn: '2026-05-30' })).toMatchObject({
      last: null,
      due: '2026-06-06',
      overdue: false,
    });
  });
  it('is overdue the day after it was due, not on it', () => {
    expect(status({ rhythm: 'weekly', catchups: ['2026-05-25'] }).overdue).toBe(false);
    expect(status({ rhythm: 'weekly', catchups: ['2026-05-24'] }).overdue).toBe(true);
  });
  it('has none without a rhythm', () => {
    expect(status({ catchups: ['2026-01-02'] })).toMatchObject({ due: null, overdue: false });
  });
});

describe('the nudge', () => {
  it('waits for the rhythm and its grace', () => {
    expect(status({ rhythm: 'weekly', catchups: ['2026-05-23'] }).nudgeOn).toBe('2026-06-02');
    expect(status({ rhythm: 'fortnightly', catchups: ['2026-05-23'] }).nudgeOn).toBe('2026-06-10');
    expect(status({ rhythm: 'monthly', catchups: ['2026-05-23'] }).nudgeOn).toBe('2026-07-01');
  });
  it('takes the median of the last five gaps without a rhythm, once there are three catchups', () => {
    expect(status({ catchups: ['2026-05-01', '2026-05-11'] }).nudgeOn).toBeNull();
    expect(status({ catchups: ['2026-05-01', '2026-05-11', '2026-05-15'] }).nudgeOn).toBe(
      '2026-05-23',
    );
    const catchups = ['2024-01-01', '2026-01-01', '2026-01-11', '2026-01-21', '2026-01-31'];
    catchups.push('2026-02-10', '2026-05-20');
    expect(status({ catchups }).nudgeOn).toBe('2026-05-31');
  });
  it('takes a set number of days over either, and nothing when off', () => {
    const catchups = ['2026-05-20'];
    expect(status({ rhythm: 'weekly', catchups, nudge: { mode: 'days', days: 30 } }).nudgeOn).toBe(
      '2026-06-19',
    );
    expect(status({ rhythm: 'weekly', catchups, nudge: { mode: 'off' } }).nudgeOn).toBeNull();
  });
  it('ignores a second catchup on one day, and one dated ahead', () => {
    const catchups = ['2026-05-01', '2026-05-01', '2026-05-11', '2026-05-21', '2026-12-01'];
    expect(status({ catchups })).toMatchObject({ last: '2026-05-21', nudgeOn: '2026-06-01' });
  });
});
