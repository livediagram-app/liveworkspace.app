import { describe, expect, it } from 'vitest';
import type { Bound, ItemNoun } from './bindings';

import type { StoredTabRow } from '../tab-row';

// A stored tab row as the wire shapes (@liveworkspace/api-core/tab-row, bound by each product). Every tab read (opening an
// item, switching tabs, copying a tab, a share link) flows through one mapper or the other, so a dropped field, a swapped
// id, or a JSON body that overrides a real column would corrupt items with no other signal. How a stored body is migrated
// is each product's, and so are its tests.
export function describeTabRows(
  f: ItemNoun & {
    rowToTab: Bound<[row: StoredTabRow], Record<string, unknown>>;
    rowToTabSummary: Bound<[row: StoredTabRow], Record<string, unknown>>;
    baseRow: Bound<[override?: Partial<StoredTabRow>], StoredTabRow>;
    /** Whether settling a stored tab gives one of no kind a kind (liveknowledge reads it as an article page). */
    addsKind: boolean;
    /** Whether a stored square reads as it is. In livehuddle it is a retired shape. */
    squares: boolean;
    /** Whether the outline names a renamed connected tab's file. */
    namesFiles: boolean;
  },
): void {
  const { item, rowToTab, rowToTabSummary, baseRow, addsKind, squares, namesFiles } = f;
  // Helper: minimum-viable tab body JSON. The Tab shape requires id /
  // name but those come from row columns, not the JSON blob, so the
  // stored data is Omit<Tab, 'id' | 'name'>. `elements: []` is the
  // canonical empty tab.
  function bodyJson(extra: Record<string, unknown> = {}): string {
    return JSON.stringify({ elements: [], ...extra });
  }

  describe('rowToTab', () => {
    it('carries the tab revision from its column, never from the body (docs/specs/024-agents/agent-changesets.md)', () => {
      expect(rowToTab(baseRow({ data: bodyJson({ rev: 99 }) })).rev).toBe(4);
    });

    if (!addsKind) {
      it('reassembles the canonical TabDTO from row columns + parsed data', () => {
        const dto = rowToTab(baseRow());
        expect(dto).toEqual({
          id: 'tab-1',
          [`${item}Id`]: 'diag-1',
          name: 'Untitled',
          orderIndex: 0,
          updatedAt: 1_700_000_000_000,
          rev: 4,
          elements: [],
        });
      });
    }

    if (squares) {
      it('preserves elements from the parsed body in array order', () => {
        const els = [
          { id: 'el-a', type: 'shape', kind: 'square', x: 0, y: 0, width: 100, height: 80 },
          { id: 'el-b', type: 'text', x: 10, y: 10, width: 50, height: 20, label: 'note' },
        ];
        const dto = rowToTab(baseRow({ data: JSON.stringify({ elements: els }) }));
        expect(dto.elements).toEqual(els);
      });
    }

    it('lets row columns override forged id / name / itemId in the data blob', () => {
      // Spread order matters: data first, row columns second. So even if
      // an attacker (or stale write) stuffed conflicting id / name /
      // itemId / orderIndex / updatedAt fields into the JSON blob,
      // the real row columns must win. This is the security-relevant
      // invariant of the mapper, separate from the round-trip contract.
      const forged = JSON.stringify({
        elements: [],
        id: 'attacker-id',
        name: 'attacker name',
        [`${item}Id`]: 'other-diagram',
        orderIndex: 999,
        updatedAt: 0,
      });
      const dto = rowToTab(baseRow({ data: forged }));
      expect(dto.id).toBe('tab-1');
      expect(dto.name).toBe('Untitled');
      expect(dto[`${item}Id`]!).toBe('diag-1');
      expect(dto.orderIndex).toBe(0);
      expect(dto.updatedAt).toBe(1_700_000_000_000);
    });

    it('takes folder from the row column and lets it override a forged data-blob folder (docs/specs/006-item/tab-folders.md)', () => {
      // folder is per-item link metadata read from the item_tabs
      // JOIN, never from tabs.data (the client strips it before saving).
      // A folder stuffed into the blob must not win.
      const dto = rowToTab(baseRow({ folder: 'Org', data: bodyJson({ folder: 'Forged' }) }));
      expect(dto.folder).toBe('Org');
    });

    it('maps a NULL / missing folder column to undefined (loose)', () => {
      expect(rowToTab(baseRow({ folder: null })).folder).toBeUndefined();
      expect(rowToTab(baseRow()).folder).toBeUndefined();
    });

    it('throws on invalid JSON in the data column (call sites can decide whether to filter or surface)', () => {
      // Documents the current contract: rowToTab does NOT silently
      // swallow malformed JSON. A regression that wrapped this in a
      // try/catch and returned a partial DTO would mask corruption.
      expect(() => rowToTab(baseRow({ data: '{not json' }))).toThrow();
    });
  });

  describe('rowToTabSummary', () => {
    // A renamed connected tab's file name, read from its body by the outline (connected-tabs.md "A tab's own name").
    if (namesFiles) {
      it("carries a connected tab's file name, and none on any other tab", () => {
        const connection = JSON.stringify({
          id: 'cn_abcdefghijklmnop',
          app: 'liveplanner',
          itemId: 'p1',
        });
        expect(
          rowToTabSummary(baseRow({ connection, target_name: 'Launch plan' })).targetName,
        ).toBe('Launch plan');
        expect(rowToTabSummary(baseRow({ connection, target_name: null }))).not.toHaveProperty(
          'targetName',
        );
        expect(rowToTabSummary(baseRow({ connection, target_name: '' }))).not.toHaveProperty(
          'targetName',
        );
        expect(rowToTabSummary(baseRow({ target_name: 'Stray' }))).not.toHaveProperty('targetName');
      });
    }

    it('returns only the columnar fields and never touches the data blob', () => {
      // The summary endpoint skips JSON parsing entirely (the editor's
      // tab list only needs id / name / order to render). The mapper
      // matching that intent means a query that SELECTs an empty
      // string for `data` (which db.ts does for the list endpoint) is
      // free, not a deserialise error.
      const dto = rowToTabSummary(baseRow({ data: 'this is not json and that is fine' }));
      expect(dto).toEqual({
        id: 'tab-1',
        [`${item}Id`]: 'diag-1',
        name: 'Untitled',
        orderIndex: 0,
        updatedAt: 1_700_000_000_000,
      });
    });

    it('preserves the order_index value verbatim (used to render the tab strip in order)', () => {
      // The tab bar relies on this to render tabs left-to-right in the
      // correct order. A regression that defaulted or clamped it would
      // shuffle the strip after every list call.
      expect(rowToTabSummary(baseRow({ order_index: 7 })).orderIndex).toBe(7);
      expect(rowToTabSummary(baseRow({ order_index: 0 })).orderIndex).toBe(0);
    });

    it('carries the per-item folder name, mapping NULL to undefined (docs/specs/006-item/tab-folders.md)', () => {
      expect(rowToTabSummary(baseRow({ folder: 'Org' })).folder).toBe('Org');
      expect(rowToTabSummary(baseRow({ folder: null })).folder).toBeUndefined();
    });
  });
}
