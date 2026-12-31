import { describeTabRows } from '@liveworkspace/api-core/testing/tab-row-suite';
import { describe, expect, it } from 'vitest';
import { rowToTab, rowToTabSummary, type TabRow } from './tab-row';

// rowToTab + rowToTabSummary translate every D1 tab row into the
// wire-format DTOs the editor consumes. Every tab read in the
// product (open a project, switch tabs, copy a tab, share-link
// resolve) flows through one or the other; a regression that
// dropped a field, swapped id with projectId, or let the JSON blob
// override a real column would corrupt projects silently with no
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
  plan_id: 'diag-1',
  name: 'Untitled',
  order_index: 0,
  data: bodyJson(),
  updated_at: 1_700_000_000_000,
  rev: 4,
  ...override,
});

describeTabRows({
  item: 'project',
  rowToTab,
  rowToTabSummary,
  baseRow,
  addsKind: false,
  squares: true,
  namesFiles: true,
});

describe('rowToTab', () => {
  it('carries any per-tab settings serialised in the data blob through to the DTO', () => {
    // The data blob is the round-trip channel for things like theme,
    // background, locked, etc. that don't have their own row columns.
    // The spread MUST land them on the result unchanged.
    const dto = rowToTab(
      baseRow({
        data: bodyJson({
          theme: 'cobalt',
          background: { pattern: 'grid', color: '#ffffff', patternColor: '#cbd5e1' },
          locked: true,
          // Tab kind (docs/specs/026-plan/plan-tabs.md): tab state with no column of its own, so
          // the blob is the only thing carrying it.
          kind: 'board',
        }),
      }),
    );
    expect((dto as unknown as { theme: string }).theme).toBe('cobalt');
    expect((dto as unknown as { locked: boolean }).locked).toBe(true);
    expect((dto as unknown as { kind: string }).kind).toBe('board');
  });
});
