import { describe, expect, it, vi } from 'vitest';
import { migrateIncomingElements, migrateIncomingTab, migrateStoredTab } from './stored-tab';
import type { Tab } from './index';

// Everything a stored tab needs settled on the way in, in one call: the api's tab read, the thumbnail render, the
// offline store and a file import all run this.
describe('migrateStoredTab', () => {
  it('returns the same tab when there is nothing to migrate', () => {
    const tab: Tab = {
      id: 't',
      name: 'T',
      elements: [{ id: 'a', type: 'sticky', x: 0, y: 0, width: 1, height: 1 }],
    };
    expect(migrateStoredTab(tab)).toBe(tab);
  });
});

// Untrusted input (an api write, a realtime peer, a file, a paste) is migrated BEFORE it is validated, and the
// migrations read an element's fields. One a migration cannot read must reach validation as it came, to be refused
// there, never throw: a step chip whose label was a number once threw in a settle step, so a tab PUT answered 500 and
// a file import broke instead of being refused.
describe('migrating untrusted input', () => {
  const box = {
    id: 'a',
    type: 'shape',
    shape: 'square',
    x: 0,
    y: 0,
    width: 10,
    height: 10,
    label: 'A',
  };
  // An element no migration can read: its kind throws when read.
  const unreadable = Object.defineProperty({ ...box, id: 's' }, 'shape', {
    enumerable: true,
    get() {
      throw new Error('unreadable');
    },
  });

  it('hands a tab that a migration cannot read back as it came', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const tab = { id: 't', name: 'T', elements: [box, unreadable] };
    expect(migrateIncomingTab(tab)).toBe(tab);
    expect(warn).toHaveBeenCalledWith('[migrate] incoming-unreadable', { elements: 2 });
    warn.mockRestore();
  });

  it('hands elements that a migration cannot read back as they came, non-objects dropped', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const out = migrateIncomingElements([box, unreadable, 7]);
    expect(out).toHaveLength(2);
    expect(out[0]).toBe(box);
    expect(out[1]).toBe(unreadable);
    warn.mockRestore();
  });

  it('still migrates input it can read', () => {
    // A diagram kind Plan has no is dropped (docs/specs/009-elements/retired-kinds.md).
    const step = { ...box, id: 's', shape: 'step' };
    expect(migrateIncomingElements([box, step])).toEqual([box]);
  });
});
