import { describe, expect, it } from 'vitest';
import {
  PLAN_RECORD_CHOICES_MAX,
  PLAN_RECORD_FIELDS_MAX,
  PLAN_RECORD_VALUE_MAX,
  PLAN_RECORDS_MAX,
  isPlanRecordsDoorRead,
  readPlanRecordsAsk,
  recordText,
} from './plan-records';

const READ = {
  sourceName: 'Services',
  tabId: 'tab-1',
  fields: ['Service', 'Status'],
  records: [{ id: 'r1', n: '2', values: ['Payments', 'Down'] }],
  choices: { Status: [{ v: 'Down', c: '#e11d48' }, { v: 'Up' }] },
};

describe('plan records asks', () => {
  it('reads a rows ask and a cards ask, ignoring anything else', () => {
    expect(readPlanRecordsAsk({ kind: 'rows', sheetId: 's1', extra: 1 })).toEqual({
      kind: 'rows',
      sheetId: 's1',
    });
    expect(readPlanRecordsAsk({ kind: 'cards', boardId: 'tab-1' })).toEqual({
      kind: 'cards',
      boardId: 'tab-1',
    });
  });

  it.each([
    null,
    'rows',
    [],
    { kind: 'rows' },
    { kind: 'rows', sheetId: '' },
    { kind: 'rows', sheetId: 'a b' },
    { kind: 'cards', sheetId: 's1' },
    { kind: 'board', boardId: 'tab-1' },
  ])('refuses %j', (raw) => {
    expect(readPlanRecordsAsk(raw)).toBeNull();
  });
});

describe('a door read', () => {
  it('takes a well-formed read', () => {
    expect(isPlanRecordsDoorRead(READ)).toBe(true);
    expect(isPlanRecordsDoorRead({ ...READ, choices: {} })).toBe(true);
  });

  it.each([
    ['no object', null],
    ['a long name', { ...READ, sourceName: 'x'.repeat(201) }],
    ['no tab', { ...READ, tabId: 1 }],
    ['too many fields', { ...READ, fields: Array(PLAN_RECORD_FIELDS_MAX + 1).fill('F') }],
    ['a long field', { ...READ, fields: ['x'.repeat(PLAN_RECORD_VALUE_MAX + 1), 'Status'] }],
    ['too many records', { ...READ, records: Array(PLAN_RECORDS_MAX + 1).fill(READ.records[0]) }],
    ['a short record', { ...READ, records: [{ id: 'r1', n: '2', values: ['Payments'] }] }],
    ['a record without a place', { ...READ, records: [{ id: 'r1', values: ['a', 'b'] }] }],
    ['a number value', { ...READ, records: [{ id: 'r1', n: '2', values: ['a', 3] }] }],
    ['choices of no field', { ...READ, choices: { Owner: [] } }],
    ['choices not a list', { ...READ, choices: { Status: 'Up' } }],
    [
      'too many choices',
      { ...READ, choices: { Status: Array(PLAN_RECORD_CHOICES_MAX + 1).fill({ v: 'Up' }) } },
    ],
    ['a choice with a number colour', { ...READ, choices: { Status: [{ v: 'Up', c: 1 }] } }],
    ['choices as a list', { ...READ, choices: [] }],
  ])('refuses %s', (_name, v) => {
    expect(isPlanRecordsDoorRead(v)).toBe(false);
  });

  it('cuts a long value to the bound', () => {
    expect(recordText('x'.repeat(PLAN_RECORD_VALUE_MAX + 5))).toHaveLength(PLAN_RECORD_VALUE_MAX);
    expect(recordText('Up')).toBe('Up');
  });
});
