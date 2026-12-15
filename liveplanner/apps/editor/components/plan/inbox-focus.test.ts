import { describe, expect, it } from 'vitest';
import { fieldTagOf, focusField, focusesField } from './inbox-focus';

// liveworkspace/docs/specs/004-index/inbox-reading.md "Where it opens, and what it marks".

describe('focusesField', () => {
  it('marks the field a focus names, and Due for a due row', () => {
    expect(focusesField({ kind: 'field', field: 'reviewer' }, 'reviewer')).toBe(true);
    expect(focusesField({ kind: 'field', field: 'reviewer' }, 'assignee')).toBe(false);
    expect(focusesField({ kind: 'due' }, 'due')).toBe(true);
    expect(focusesField({ kind: 'due' }, 'start')).toBe(false);
  });

  it('marks no field outside the Inbox, for a thread, or for a part with no field', () => {
    expect(focusesField(null, 'due')).toBe(false);
    expect(focusesField({ kind: 'thread', threadId: 't' }, 'comments')).toBe(false);
    expect(focusesField({ kind: 'field', field: 'due' }, undefined)).toBe(false);
  });
});

describe('focusField', () => {
  const threadField = (id: string) => (id === 't1' ? 'feedback' : undefined);
  it('opens on the named field, Due, or the field holding the thread', () => {
    expect(focusField({ kind: 'field', field: 'reviewer' }, threadField)).toBe('reviewer');
    expect(focusField({ kind: 'due' }, threadField)).toBe('due');
    expect(focusField({ kind: 'thread', threadId: 't1' }, threadField)).toBe('feedback');
    expect(focusField({ kind: 'thread', threadId: 't2' }, threadField)).toBeUndefined();
  });

  it('opens on the first tab for the card, a status move, or nothing', () => {
    expect(focusField({ kind: 'card' }, threadField)).toBeUndefined();
    expect(
      focusField({ kind: 'status', from: 'a', to: 'b', by: null, at: 0 }, threadField),
    ).toBeUndefined();
    expect(focusField(null, threadField)).toBeUndefined();
  });
});

describe('fieldTagOf', () => {
  it('says Due for a due row and Assigned to you for a field', () => {
    expect(fieldTagOf({ kind: 'due' })).toBe('Due');
    expect(fieldTagOf({ kind: 'field', field: 'assignee' })).toBe('Assigned to you');
  });
});
