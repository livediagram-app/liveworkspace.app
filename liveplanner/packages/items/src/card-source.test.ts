import { describe, expect, it } from 'vitest';
import { builtInFieldOf, cardSourceOf, isCardDateField } from './card-source';
import { ITEM_TYPES } from './item-types';
import type { Item } from './item';

const person = { id: 'p', name: 'Sam', color: '#000000' };
const item = (key: number, fields: Item['fields'], type = 'task'): Item => ({
  id: `i${key}xxxxx`,
  type,
  key,
  rank: 'i',
  fields,
  rev: 1,
  createdAt: 0,
  updatedAt: 0,
  createdBy: person,
  updatedBy: person,
});

describe('cardSourceOf', () => {
  const types = [
    ...ITEM_TYPES,
    {
      ...ITEM_TYPES[0],
      id: 'risk',
      label: 'Risk',
      custom: [{ id: 'f-sev', label: 'Severity', kind: 'number' as const }],
    },
  ];
  const src = cardSourceOf(
    [
      item(2, {
        title: 'B',
        status: 'done~x1',
        assignee: person,
        due: '2026-10-08',
        labels: ['a', 'b'],
        estimate: 3,
        checklist: [{ text: 'x', done: true }],
      }),
      item(1, { title: 'A', 'f-sev': 5 }, 'risk'),
      item(3, { title: 'Gone', archived: true }),
      item(4, { title: 'Bin', status: 'trash' }),
    ],
    types,
    { statusNames: new Map([['done~x1', 'Done']]), version: 4 },
  );
  it('lists live cards in key order', () => {
    expect(src.cards().map((c) => c.key)).toEqual([1, 2]);
    expect(src.version).toBe(4);
  });
  it('reads fields by panel names', () => {
    const b = { key: 2 };
    expect(src.fieldOf(b, 'State')).toBe('Done');
    expect(src.fieldOf(b, 'Assigned to')).toBe('Sam');
    expect(src.fieldOf(b, 'Due')).toBe(46303);
    expect(src.fieldOf(b, 'Labels')).toBe('a, b');
    expect(src.fieldOf(b, 'Number')).toBe(2);
    expect(src.fieldOf(b, 'Type')).toBe('Task');
    expect(src.fieldOf(b, 'estimate')).toBe(3);
    expect(src.fieldOf(b, 'Description')).toBeNull();
    expect(src.fieldOf({ key: 1 }, 'severity')).toBe(5);
    expect(src.fieldOf({ key: 1 }, 'State')).toBeNull();
    expect(src.fieldOf({ key: 9 }, 'Title')).toBeUndefined();
    expect(src.fieldOf(b, 'Nope')).toBeUndefined();
    expect(src.knowsField('Severity')).toBe(true);
    expect(src.knowsField('Nope')).toBe(false);
  });
});

describe('builtInFieldOf', () => {
  it('reads a built-in field by any name people use, and nothing else', () => {
    expect(builtInFieldOf(' State ')).toBe('status');
    expect(builtInFieldOf('Owner')).toBe('assignee');
    expect(builtInFieldOf('Card Type')).toBe('#type');
    expect(builtInFieldOf('Number')).toBe('#key');
    expect(builtInFieldOf('Severity')).toBeUndefined();
    expect(isCardDateField('Due Date')).toBe(true);
    expect(isCardDateField('start')).toBe(true);
    expect(isCardDateField('Title')).toBe(false);
  });
});

describe('cardSourceOf, times and ranges', () => {
  it('reads a Date and Time as its UTC instant and a Date Range as its interval, a phone as typed', () => {
    const types = [
      {
        ...ITEM_TYPES[0],
        id: 'event',
        label: 'Event',
        custom: [
          { id: 'f-call', label: 'Call', kind: 'datetime' as const },
          { id: 'f-when', label: 'When', kind: 'daterange' as const },
          { id: 'f-phone', label: 'Phone', kind: 'phone' as const },
        ],
      },
    ];
    const src = cardSourceOf(
      [
        item(
          1,
          {
            title: 'A',
            'f-call': '2026-10-31T17:00:00Z[Europe/London]',
            'f-when': ['2026-10-31', '2026-11-02'],
            'f-phone': '+44 20 7946 0958',
          },
          'event',
        ),
        item(2, { title: 'B', 'f-call': 'nope' }, 'event'),
      ],
      types,
    );
    expect(src.fieldOf({ key: 1 }, 'Call')).toBe('2026-10-31T17:00:00Z');
    expect(src.fieldOf({ key: 1 }, 'When')).toBe('2026-10-31/2026-11-02');
    expect(src.fieldOf({ key: 1 }, 'Phone')).toBe('+44 20 7946 0958');
    expect(src.fieldOf({ key: 2 }, 'Call')).toBeNull();
    expect(src.fieldOf({ key: 2 }, 'When')).toBeNull();
  });
});

describe('cardSourceOf, people and cards', () => {
  const several = [
    { id: 'f-crew', label: 'Crew', kind: 'person' as const, multiple: true },
    { id: 'f-lead', label: 'Lead', kind: 'person' as const },
    { id: 'f-needs', label: 'Needs', kind: 'card' as const, linkType: 'task', multiple: true },
    { id: 'f-far', label: 'Elsewhere', kind: 'card' as const, linkType: 'x', linkPlan: 'plan2' },
  ];
  const types = [{ ...ITEM_TYPES.find((t) => t.id === 'task')!, custom: several }];
  const src = cardSourceOf(
    [
      item(1, {
        title: 'A',
        'f-crew': [person, { id: 'q', name: 'Kim', color: '#111111' }],
        'f-lead': person,
        'f-needs': ['i2xxxxx', 'i3xxxxx', 'gone'],
        'f-far': 'far1',
      }),
      item(2, { title: 'B' }),
      item(3, { title: 'C', archived: true }),
      item(4, { title: 'D', 'f-needs': ['i3xxxxx'], 'f-crew': [] }),
    ],
    types,
  );
  it('reads everyone a Person field names', () => {
    expect(src.fieldOf({ key: 1 }, 'Crew')).toBe('Sam, Kim');
    expect(src.fieldOf({ key: 1 }, 'Lead')).toBe('Sam');
    expect(src.fieldOf({ key: 4 }, 'Crew')).toBeNull();
  });
  it('names the cards a Card field links to, never their ids', () => {
    const needs = src.fieldOf({ key: 1 }, 'Needs');
    expect(needs).toMatch(/^\S+2 B$/);
    expect(src.fieldOf({ key: 1 }, 'Elsewhere')).toBe('far1');
    expect(src.fieldOf({ key: 4 }, 'Needs')).toBeNull();
  });
});

describe('cardSourceOf, a field name two card types share', () => {
  it("reads each card's own type's field", () => {
    const base = ITEM_TYPES[0]!;
    const typed = (id: string, field: string) => ({
      ...base,
      id,
      label: id,
      custom: [{ id: field, label: 'Cost', kind: 'number' as const }],
    });
    const src = cardSourceOf(
      [item(1, { 'f-a': 3 }, 'one'), item(2, { 'f-b': 4 }, 'two')],
      [typed('one', 'f-a'), typed('two', 'f-b')],
    );
    expect(src.fieldOf({ key: 1 }, 'Cost')).toBe(3);
    expect(src.fieldOf({ key: 2 }, 'Cost')).toBe(4);
  });
});
