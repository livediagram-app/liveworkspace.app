// A card type says what it is for (docs/specs/026-plan/item-types.md "A type says what it is for", Work Tracker 1644).
import { describe, expect, it } from 'vitest';
import { READY_MADE_CARD_TYPES } from './brought-types';
import { TEMPLATE_CARD_TYPES } from './template-card-types';
import { TYPE_PURPOSES, TYPE_PURPOSE_MAX, typePurpose } from './type-purposes';

const MADE = [...READY_MADE_CARD_TYPES, ...TEMPLATE_CARD_TYPES];

describe('TYPE_PURPOSES', () => {
  it('has a line for every type liveplanner makes, under its own name', () => {
    for (const t of MADE) {
      expect(TYPE_PURPOSES[t.id], t.id).toBeDefined();
      expect(TYPE_PURPOSES[t.id]!.label, t.id).toBe(t.label);
    }
  });

  it('holds no line for a type liveplanner no longer makes', () => {
    const ids = new Set(MADE.map((t) => t.id));
    expect(Object.keys(TYPE_PURPOSES).filter((id) => !ids.has(id))).toEqual([]);
  });

  it('keeps every line short, plain and without a full stop or a field count', () => {
    for (const [id, { purpose }] of Object.entries(TYPE_PURPOSES)) {
      expect(purpose.length, id).toBeLessThanOrEqual(TYPE_PURPOSE_MAX);
      expect(purpose, id).not.toMatch(/\.$/);
      expect(purpose, id).not.toMatch(/\d+ fields?/);
      expect(purpose, id).not.toMatch(/\u2014/);
    }
  });
});

describe('typePurpose', () => {
  it('reads the catalogue line for a type that keeps its name, in any case', () => {
    expect(typePurpose({ id: 'task', label: 'Task', fields: [] })).toBe(
      'A piece of work with an owner and a due date',
    );
    expect(typePurpose({ id: 'task', label: ' task ', fields: [] })).toBe(
      'A piece of work with an owner and a due date',
    );
  });

  it('makes one from the fields for a renamed type', () => {
    expect(
      typePurpose({ id: 'task', label: 'Chore', fields: ['title', 'checklist', 'assignee'] }),
    ).toBe('A card with an owner and a checklist');
  });

  it('names at most three fields, in its own order, joined in words', () => {
    expect(
      typePurpose({
        id: 'customer-call',
        label: 'Customer Call',
        fields: ['labels', 'votes', 'due', 'start', 'assignee', 'checklist'],
      }),
    ).toBe('A card with an owner, a due date and a start date');
    expect(typePurpose({ id: 'x', label: 'X', fields: ['votes'] })).toBe('A card with votes');
  });

  it('falls back to a title and notes for a type with none of those fields', () => {
    expect(typePurpose({ id: 'x', label: 'X', fields: ['title', 'description'] })).toBe(
      'A card with a title and notes',
    );
  });

  it('never reads a line from the prototype chain', () => {
    expect(typePurpose({ id: 'constructor', label: 'Constructor', fields: [] })).toBe(
      'A card with a title and notes',
    );
  });
});
