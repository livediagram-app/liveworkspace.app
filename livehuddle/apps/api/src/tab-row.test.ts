import { describeTabRows } from '@liveworkspace/api-core/testing/tab-row-suite';
import { describe, expect, it, vi } from 'vitest';
import { rowToTab, rowToTabSummary, type TabRow } from './tab-row';

// rowToTab + rowToTabSummary translate every D1 tab row into the
// wire-format DTOs the editor consumes. Every tab read in the
// product (open a document, switch tabs, copy a tab, share-link
// resolve) flows through one or the other; a regression that
// dropped a field, swapped id with documentId, or let the JSON blob
// override a real column would corrupt documents silently with no
// other surface signal. Pinning the contract here so the next
// reader can see what each invariant is.

// Helper: minimum-viable tab body JSON. The Tab shape requires id /
// name but those come from row columns, not the JSON blob, so the
// stored data is Omit<Tab, 'id' | 'name'>. `elements: []` is the
// canonical empty tab.
function bodyJson(extra: Record<string, unknown> = {}): string {
  return JSON.stringify({ elements: [], ...extra });
}

const baseRow = (override: Partial<TabRow> = {}): TabRow => ({
  id: 'tab-1',
  document_id: 'diag-1',
  name: 'Untitled',
  order_index: 0,
  data: bodyJson(),
  updated_at: 1_700_000_000_000,
  rev: 4,
  ...override,
});

describeTabRows({
  item: 'document',
  rowToTab,
  rowToTabSummary,
  baseRow,
  addsKind: false,
  squares: false,
  namesFiles: false,
});

describe('rowToTab', () => {
  it('migrates a tab saved against the retired Charcoal scheme (docs/specs/011-theme/retired-schemes.md)', () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const elements = [
      {
        id: 'a',
        type: 'shape',
        shape: 'signpost',
        x: 0,
        y: 0,
        width: 1,
        height: 1,
        fillColor: '#2c2c33',
        strokeColor: '#a1a1aa',
        textColor: '#e4e4e7',
      },
    ];
    const dto = rowToTab(
      baseRow({
        data: bodyJson({
          theme: 'charcoal',
          backgroundColor: '#2b2b33',
          patternColor: '#636373',
          elements,
        }),
      }),
    );
    expect(dto).toMatchObject({
      theme: 'brand',
      backgroundColor: '#0d121a',
      patternColor: '#1c2735',
    });
    expect(dto.elements[0]).not.toHaveProperty('fillColor');
  });

  it('freezes a legacy group out of the stored elements (docs/specs/009-elements/web-components-and-no-groups.md)', () => {
    const elements = [
      {
        id: 'a',
        type: 'shape',
        shape: 'signpost',
        x: 0,
        y: 0,
        width: 100,
        height: 40,
        groupId: 'g',
      },
      {
        id: 'b',
        type: 'shape',
        shape: 'signpost',
        x: 0,
        y: 60,
        width: 100,
        height: 40,
        groupId: 'g',
      },
      {
        id: 'arr',
        type: 'arrow',
        from: { kind: 'pinned-group', groupId: 'g', anchor: 'e' },
        to: { kind: 'free', x: 400, y: 50 },
      },
    ];
    const dto = rowToTab(baseRow({ data: bodyJson({ elements }) }));
    expect(dto.elements.some((el) => 'groupId' in el)).toBe(false);
    // A stored arrow is a retired element (part 4 of the element engine): its group end stays as stored.
    expect(dto.elements[2]).toMatchObject({
      from: { kind: 'pinned-group', groupId: 'g', anchor: 'e' },
    });
  });

  it('reads a stored whiteboard as a general tab that opens in Draw (docs/specs/007-editor/editor-modes.md)', () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const elements = [{ id: 's', type: 'shape', shape: 'square', x: 0, y: 0, width: 9, height: 9 }];
    const dto = rowToTab(baseRow({ data: bodyJson({ kind: 'whiteboard', elements }) }));
    expect(dto.kind).toBe('diagram');
    expect(dto.opensIn).toBe('draw');
    expect(dto.backgroundPattern).toBe('blank');
    // A board's square is a retired element now (not-in-livehuddle.md "The element engine", part 5): kept as stored.
    expect(dto.elements[0]).toEqual(elements[0]);
  });

  it('carries any per-tab settings serialised in the data blob through to the DTO', () => {
    // The data blob is the round-trip channel for things like theme,
    // background, etc. that don't have their own row columns.
    // The spread MUST land them on the result unchanged. A retired lock is dropped on read
    // (not-in-livehuddle.md "Element and Tab Locking").
    const dto = rowToTab(
      baseRow({
        data: bodyJson({
          theme: 'cobalt',
          background: { pattern: 'grid', color: '#ffffff', patternColor: '#cbd5e1' },
          locked: true,
          // Tab kind: tab state with no column of its own, so the blob is the only thing carrying it.
          kind: 'diagram',
        }),
      }),
    );
    expect((dto as unknown as { theme: string }).theme).toBe('cobalt');
    expect(dto).not.toHaveProperty('locked');
    expect((dto as unknown as { kind: string }).kind).toBe('diagram');
  });

  it('preserves elements from the parsed body in array order', () => {
    const els = [
      { id: 'el-a', type: 'shape', kind: 'signpost', x: 0, y: 0, width: 100, height: 80 },
      {
        id: 'el-b',
        type: 'shape',
        shape: 'desk',
        x: 10,
        y: 10,
        width: 50,
        height: 20,
        label: 'note',
      },
    ];
    const dto = rowToTab(baseRow({ data: JSON.stringify({ elements: els }) }));
    expect(dto.elements).toEqual(els);
  });
});
