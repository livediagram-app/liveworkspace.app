import { describe, expect, it, vi } from 'vitest';
import { editorCandidate, editorCandidates, type EditorSearchRow } from './editor-candidates';

const LIBRARY = { kind: 'document', noun: 'Canvas' };

const keyed = (row: EditorSearchRow) => {
  const c = editorCandidate(row, LIBRARY, () => {});
  return c && { key: c.key, label: c.label, kind: c.kind, hint: c.hint };
};

describe('an editor’s search rows as things to find', () => {
  it('name each kind and where it is; files and the index’s items share one key', () => {
    expect(keyed({ kind: 'document', id: 'd1', name: 'Flow', team: { name: 'Studio' } })).toEqual({
      key: 'item:d1',
      label: 'Flow',
      kind: 'Canvas',
      hint: 'in Studio',
    });
    expect(keyed({ kind: 'workspace', id: 'd1', name: 'Flow', app: 'liveplanner' })).toMatchObject({
      key: 'item:d1',
      kind: 'Plan',
    });
    expect(keyed({ kind: 'workspace', id: 'w', name: 'W', app: 'nope' })).toMatchObject({
      kind: 'Workspace',
    });
    expect(keyed({ kind: 'shared', id: 's1', name: 'S' })).toMatchObject({
      key: 'item:s1',
      kind: 'Shared With You',
    });
    expect(
      keyed({ kind: 'element', tabId: 't1', tabName: 'Flow', elementId: 'e1', label: 'Retry' }),
    ).toEqual({ key: 'element:t1:e1', label: 'Retry', kind: 'Element', hint: 'on Flow' });
    expect(
      keyed({ kind: 'setting', id: 'theme', name: 'Theme', categoryLabel: 'Appearance' }),
    ).toEqual({ key: 'setting:theme', label: 'Theme', kind: 'Setting', hint: 'in Appearance' });
    expect(keyed({ kind: 'setting', id: 'x', name: 'X' })).toEqual({
      key: 'setting:x',
      label: 'X',
      kind: 'Setting',
      hint: undefined,
    });
    expect(keyed({ kind: 'help', id: 'h', name: 'Shortcuts' })).toMatchObject({
      kind: 'Help Article',
    });
    expect(keyed({ kind: 'card', name: 'Fix login' })).toEqual({
      key: 'card:Fix login',
      label: 'Fix login',
      kind: 'Card',
      hint: undefined,
    });
    expect(keyed({ kind: 'command' })).toMatchObject({ label: 'Untitled', kind: 'Action' });
  });

  it('leave the palette’s adds out, and open the row through the host', () => {
    const open = vi.fn();
    const rows: EditorSearchRow[] = [
      { kind: 'palette', id: 'p', name: 'Square' },
      { kind: 'tab', id: 't', name: 'Flow' },
    ];
    const found = editorCandidates([{ items: rows }], LIBRARY, open);
    expect(found.map((c) => c.key)).toEqual(['tab:t']);
    found[0]!.open();
    expect(open).toHaveBeenCalledWith(rows[1]);
  });
});
