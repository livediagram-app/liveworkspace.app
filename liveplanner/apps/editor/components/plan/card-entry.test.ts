// A board's title box rules (docs/specs/026-plan/plan-board.md "Add a card", Work Tracker 1642).
import { describe, expect, it } from 'vitest';
import { ITEM_TYPES, type ItemTypeDef } from '@liveplanner/items';
import {
  entryChipLabel,
  entryChoosable,
  entryDefaultType,
  entryKey,
  entryTitle,
} from './card-entry';

const task = ITEM_TYPES.find((t) => t.id === 'task')!;
const note = ITEM_TYPES.find((t) => t.id === 'note')!;
const bug: ItemTypeDef = {
  ...task,
  id: 'bug',
  label: 'Bug',
  statuses: ['triage', 'fixing', 'done'],
  defaultStatus: 'triage',
  templates: [{ id: 'crash', name: 'Crash', fields: {} }],
};
const story: ItemTypeDef = { ...task, id: 'story', label: 'Story', statuses: ['todo', 'done'] };

describe('entryDefaultType', () => {
  it('takes the first type whose Default State is the column’s', () => {
    expect(entryDefaultType([story, bug], 'triage')?.id).toBe('bug');
  });

  it('else the first type that uses the column’s status', () => {
    expect(entryDefaultType([bug, story], 'todo')?.id).toBe('story');
  });

  it('else the board’s first type, and none on a board that takes none', () => {
    expect(entryDefaultType([bug, story], 'nowhere')?.id).toBe('bug');
    expect(entryDefaultType([], 'todo')).toBeUndefined();
  });

  it('takes the first legacy type, which uses every status', () => {
    expect(entryDefaultType([task, note], 'doing')?.id).toBe('task');
  });
});

describe('entryTitle', () => {
  it('trims, and reads a box of only spaces as empty', () => {
    expect(entryTitle('  Fix login  ')).toBe('Fix login');
    expect(entryTitle('   ')).toBe('');
    expect(entryTitle('')).toBe('');
  });

  it('makes a pasted line break a space', () => {
    expect(entryTitle('Fix\nlogin\r\nbug')).toBe('Fix login bug');
  });
});

describe('entryKey', () => {
  it('adds on Enter, opens on Shift+Enter and closes on Escape', () => {
    expect(entryKey({ key: 'Enter', shiftKey: false })).toBe('add');
    expect(entryKey({ key: 'Enter', shiftKey: true })).toBe('open');
    expect(entryKey({ key: 'Escape', shiftKey: false })).toBe('cancel');
    expect(entryKey({ key: 'a', shiftKey: false })).toBeNull();
  });

  it('leaves a composing keyboard’s Enter alone', () => {
    expect(entryKey({ key: 'Enter', shiftKey: false, isComposing: true })).toBeNull();
    expect(entryKey({ key: 'Enter', shiftKey: false, keyCode: 229 })).toBeNull();
  });
});

describe('the type chip', () => {
  it('is a button only when there is another type or a template to pick', () => {
    expect(entryChoosable([task])).toBe(false);
    expect(entryChoosable([task, note])).toBe(true);
    expect(entryChoosable([bug])).toBe(true);
  });

  it('names the type, and its template once one is picked', () => {
    expect(entryChipLabel(bug, undefined)).toBe('Bug');
    expect(entryChipLabel(bug, { type: 'bug', fields: {}, template: 'crash' })).toBe('Bug · Crash');
    expect(entryChipLabel(bug, { type: 'bug', fields: {}, template: 'gone' })).toBe('Bug');
  });
});
