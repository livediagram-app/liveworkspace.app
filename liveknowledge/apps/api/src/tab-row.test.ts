import { describeTabRows } from '@liveworkspace/api-core/testing/tab-row-suite';
import { isKnowledgebasePage } from '@liveknowledge/document';
import { describe, expect, it } from 'vitest';
import { rowToTab, rowToTabSummary, type TabRow } from './tab-row';

// rowToTab + rowToTabSummary translate every stored tab row into the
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
  addsKind: true,
  squares: true,
  namesFiles: false,
});

describe('rowToTab', () => {
  it('reassembles the canonical TabDTO from row columns + parsed data', () => {
    const dto = rowToTab(baseRow());
    expect(dto).toMatchObject({
      id: 'tab-1',
      documentId: 'diag-1',
      name: 'Untitled',
      orderIndex: 0,
      updatedAt: 1_700_000_000_000,
      rev: 4,
      elements: [],
    });
    // A tab of no page kind reads as an empty article page (describe-to-set-up.md "The start screen").
    expect(isKnowledgebasePage(dto)).toBe(true);
  });

  it('carries any per-tab settings serialised in the data blob through to the DTO', () => {
    // The data blob is the round-trip channel for what has no row column of its own (a page's knowledge fields,
    // its mode). The spread MUST land them on the result unchanged.
    const dto = rowToTab(
      baseRow({
        data: bodyJson({
          theme: 'cobalt',
          knowledge: { owner: 'user_o', context: true },
          background: { pattern: 'grid', color: '#ffffff', patternColor: '#cbd5e1' },
          locked: true,
        }),
      }),
    );
    expect((dto as unknown as { knowledge: unknown }).knowledge).toEqual({
      owner: 'user_o',
      context: true,
    });
    // A tab has no style of its own (docs/specs/030-knowledgebase/page-surface.md "No tab has a style"): a stored
    // theme is dropped as the tab is read.
    expect(dto).not.toHaveProperty('theme');
    // A lock is not in liveknowledge: a stored one reads as unlocked (docs/specs/030-knowledgebase/page-surface.md
    // "What a page no longer has").
    expect(dto).not.toHaveProperty('locked');
  });
});

describe('rowToTabSummary', () => {
  it("carries the page's icon read out of the body, and drops one that is not an icon (page-surface.md)", () => {
    const icon = { emoji: '💻' };
    expect(rowToTabSummary(baseRow({ icon: JSON.stringify(icon) })).icon).toEqual(icon);
    expect(rowToTabSummary(baseRow({ icon: null })).icon).toBeUndefined();
    expect(rowToTabSummary(baseRow({ icon: '{"emoji":"not one"}' })).icon).toBeUndefined();
    expect(rowToTabSummary(baseRow({ icon: '{broken' })).icon).toBeUndefined();
  });

  it("carries the page's labels read out of the body, and drops what is not them (page-surface.md)", () => {
    expect(rowToTabSummary(baseRow({ labels: '["lbl_a","lbl_a","lbl_b"]' })).labels).toEqual([
      'lbl_a',
      'lbl_b',
    ]);
    expect(rowToTabSummary(baseRow({ labels: '[]' })).labels).toBeUndefined();
    expect(rowToTabSummary(baseRow({ labels: null })).labels).toBeUndefined();
    expect(rowToTabSummary(baseRow({ labels: '{broken' })).labels).toBeUndefined();
  });
});
