// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Tab } from '@livediagram/document';
import { parseElementsPayload } from './clipboard-payload';
import { changedElements, lateEditsOf, leaveLateNote, takeLateNote } from './late-edits';

// What to send for History and what to copy (github-diagrams.md "Unsaved when it locks").

const el = (id: string, label: string) =>
  ({ id, type: 'shape', shape: 'square', x: 0, y: 0, width: 10, height: 10, label }) as never;
const tab = (id: string, name: string, elements: unknown[], folder?: string) =>
  ({ id, name, elements, ...(folder ? { folder } : {}) }) as unknown as Tab;
const none = { changedTabs: [], deletedIds: [], orderChanged: false };

afterEach(() => {
  window.sessionStorage.clear();
  vi.restoreAllMocks();
});

describe('lateEditsOf', () => {
  it('takes the changed tabs whole, and copies the changed elements and words alone', () => {
    const was = tab('t1', 'One', [el('a', 'Kept'), el('b', 'Old')], 'F');
    const now = tab('t1', 'One', [was.elements[0], el('b', 'Typed late')], 'F');
    const { body, copy } = lateEditsOf({
      tabs: [now],
      saved: [was],
      changed: { ...none, changedTabs: [now] },
    });
    expect(body.tabs).toHaveLength(1);
    expect(body.tabs[0]).not.toHaveProperty('folder');
    expect(body.tabs[0]!.elements).toHaveLength(2);
    expect(body).not.toHaveProperty('order');
    expect(body).not.toHaveProperty('presentation');
    expect(
      parseElementsPayload(copy.elements)?.map((e) => (e as { label?: string }).label),
    ).toEqual(['Typed late']);
    expect(copy.words).toBe('Typed late');
  });

  it('sends the order for a tab named, moved, added or removed, and copies a new name', () => {
    const was = [tab('t1', 'One', []), tab('t2', 'Two', [])];
    const now = [tab('t1', 'Renamed', [], 'F')];
    const { body, copy } = lateEditsOf({
      tabs: now,
      saved: was,
      changed: { changedTabs: now, deletedIds: ['t2'], orderChanged: true },
    });
    expect(body.order).toEqual([{ id: 't1', name: 'Renamed', folder: 'F' }]);
    expect(copy).toEqual({ elements: null, words: 'Renamed' });
  });

  it('takes the deck when it changed, cleared or not, and copies its names and notes', () => {
    const deck = JSON.stringify({
      decks: [
        { slides: [{ id: 's', tabId: 't1', elementIds: [], name: 'Intro', notes: 'Say hi' }] },
      ],
    });
    const of = (presentation: string | null) =>
      lateEditsOf({ tabs: [], saved: [], changed: none, presentation });
    expect(of(deck)).toEqual({
      body: { tabs: [], presentation: deck },
      copy: { elements: null, words: 'Intro\nSay hi' },
    });
    expect(of(null).body).toEqual({ tabs: [], presentation: null });
  });

  it('counts an element by its content, not by its object', () => {
    const was = tab('t1', 'One', [el('a', 'Same')]);
    expect(changedElements(tab('t1', 'One', [el('a', 'Same')]), was)).toEqual([]);
    expect(changedElements(was, undefined)).toHaveLength(1);
  });
});

describe('the note across a reload', () => {
  const note = { documentId: 'd1', outcome: 'history' as const, tabIds: ['t1'], edits: null };
  it('is read once, by its own diagram', () => {
    expect(takeLateNote('d1')).toBeNull();
    expect(leaveLateNote(note)).toBe(true);
    expect(takeLateNote('d2')).toBeNull();
    expect(takeLateNote('d1')).toEqual(note);
    expect(takeLateNote('d1')).toBeNull();
  });
  it('says when it could not be left, and shrugs at one it can’t read', () => {
    window.sessionStorage.setItem('livediagram:github-late:v1', '{');
    expect(takeLateNote('d1')).toBeNull();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });
    expect(leaveLateNote(note)).toBe(false);
  });
});
