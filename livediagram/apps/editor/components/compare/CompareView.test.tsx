// @vitest-environment jsdom
// Compare Versions' view (docs/specs/013-workspace/compare-versions.md "The view", "Share roles"; blueprint CV5 to CV8,
// CV14, CV15, CV21, CV23).
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChangesetSummary } from '@livediagram/api-schema';
import { DOCUMENT_ENVELOPE_KIND, DOCUMENT_SCHEMA_VERSION } from '@livediagram/document';
import { everyKind, shapeAt, tabOf } from './__fixtures__/compare-tabs';

const api = vi.hoisted(() => ({
  apiListChangesets: vi.fn(),
  apiChangesetBefore: vi.fn(),
}));
vi.mock('@/lib/api-client', () => api);

import { CompareView, entryTitle, type CompareViewProps } from './CompareView';
import { snapshotTab, type PointsSource } from './useComparePoints';

const CHANGE: ChangesetSummary = {
  id: 'cs_1',
  tabId: 'tab-1',
  rev: 4,
  author: { name: 'Ana', color: '#000' },
  agent: true,
  credit: 'Claude for Ana',
  summary: 'add fraud check',
  counts: { added: 1, changed: 5, removed: 1 },
  revertOf: null,
  createdAt: Date.UTC(2026, 10, 15, 14, 32),
};

const { from, to } = everyKind();
const list = () => within(screen.getByRole('listbox', { name: 'Changes' }));

const source = (over: Partial<PointsSource> = {}): PointsSource => ({
  documentId: 'd1',
  ownerId: 'u1',
  shareCode: null,
  tabId: 'tab-1',
  snapshots: null,
  ...over,
});
const picker = (name: 'From' | 'To') => screen.getByRole<HTMLSelectElement>('combobox', { name });

function view(props: Partial<CompareViewProps> = {}) {
  const onClose = vi.fn();
  const onRevert = vi.fn().mockResolvedValue({ reverted: 6, kept: [] });
  render(
    <CompareView
      tab={to}
      source={source()}
      from={{ kind: 'change', id: 'cs_1' }}
      canRevert
      onRevert={onRevert}
      onClose={onClose}
      {...props}
    />,
  );
  return { onClose, onRevert };
}

beforeEach(() => {
  api.apiListChangesets.mockResolvedValue([CHANGE]);
  api.apiChangesetBefore.mockResolvedValue({ changeset: CHANGE, tab: from, kept: 0 });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('CompareView', () => {
  it('draws the change before against now, every change a row with its kinds', async () => {
    view();
    expect(await screen.findByRole('img', { name: 'Tab Checkout, 7 changes' })).toBeTruthy();
    expect(screen.getByRole('dialog', { name: 'Compare Versions' })).toBeTruthy();
    expect(api.apiListChangesets).toHaveBeenCalledWith('u1', 'd1', null, { tab: 'tab-1' });
    expect(api.apiChangesetBefore).toHaveBeenCalledWith('u1', 'd1', 'cs_1', null);
    const rows = list().getAllByRole('option');
    expect(rows).toHaveLength(7);
    const words = rows.map((r) => r.textContent);
    expect(words).toContain('Square “Fraud check”Added');
    expect(words).toContain('Square “Payment”Label “Pay” → “Payment”');
    const relabelled = rows.find((r) => r.getAttribute('data-compare-row') === 'word')!;
    expect(within(relabelled).getByRole('img', { name: 'Relabelled' })).toBeTruthy();
    for (const kind of [
      'added',
      'removed',
      'moved',
      'resized',
      'relabelled',
      'restyled',
      'changed',
    ])
      expect(document.querySelector(`[data-compare-kind="${kind}"]`)).not.toBeNull();
    // A move leaves a trail from where it was.
    expect(document.querySelector('[data-compare-mark="move"] line')).not.toBeNull();
    // From and To name the points.
    const fromPicker = picker('From');
    expect(fromPicker.value).toBe('change:cs_1');
    expect(fromPicker.selectedOptions[0]!.textContent).toMatch(/^Before “add fraud check” · /);
    expect(picker('To').value).toBe('now');
  });

  it('selects a change from the list and the keyboard, its mark drawn on top', async () => {
    view();
    await screen.findByRole('img', { name: /7 changes/ });
    fireEvent.click(list().getAllByRole('option')[1]!);
    const picked = await list().findByRole('option', { selected: true });
    const id = picked.getAttribute('data-compare-row')!;
    expect(
      document.querySelector(`[data-compare-mark="${id}"]`)!.getAttribute('data-selected'),
    ).toBe('true');
    const box = screen.getByRole('listbox', { name: 'Changes' });
    fireEvent.keyDown(box, { key: 'ArrowDown' });
    const next = await list().findByRole('option', { selected: true });
    expect(next).toBe(list().getAllByRole('option')[2]);
    expect(box.getAttribute('aria-activedescendant')).toBe(next.id);
    fireEvent.keyDown(box, { key: 'Home' });
    expect(await list().findByRole('option', { selected: true })).toBe(
      list().getAllByRole('option')[0],
    );
  });

  it('reverts the change through its own revert, after asking', async () => {
    const onReverted = vi.fn();
    const { onRevert } = view({ onReverted });
    await screen.findByRole('img', { name: /7 changes/ });
    fireEvent.click(screen.getByRole('button', { name: 'Revert This Change' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Revert' }));
    await waitFor(() => expect(onRevert).toHaveBeenCalledWith('cs_1'));
    expect(await screen.findByText('Reverted.')).toBeTruthy();
    expect(onReverted).toHaveBeenCalled();
    // Done: the button says so and can't revert the same change again.
    const done = await screen.findByRole('button', { name: 'Reverted' });
    expect((done as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(done);
    expect(screen.queryByRole('button', { name: 'Revert' })).toBeNull();
    expect(onRevert).toHaveBeenCalledTimes(1);
  });

  it('never says another change was reverted', async () => {
    api.apiListChangesets.mockResolvedValue([
      CHANGE,
      { ...CHANGE, id: 'cs_2', createdAt: CHANGE.createdAt + 1 },
    ]);
    view();
    await screen.findByRole('img', { name: /7 changes/ });
    fireEvent.click(screen.getByRole('button', { name: 'Revert This Change' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Revert' }));
    expect(await screen.findByText('Reverted.')).toBeTruthy();
    fireEvent.change(picker('From'), { target: { value: 'change:cs_2' } });
    expect(await screen.findByRole('button', { name: 'Revert This Change' })).toBeTruthy();
    expect(screen.queryByText('Reverted.')).toBeNull();
  });

  it('offers no revert for a change a later changeset already reverted', async () => {
    api.apiListChangesets.mockResolvedValue([
      CHANGE,
      { ...CHANGE, id: 'cs_2', revertOf: 'cs_1', createdAt: CHANGE.createdAt + 1 },
    ]);
    view();
    const done = await screen.findByRole('button', { name: 'Reverted' });
    expect((done as HTMLButtonElement).disabled).toBe(true);
  });

  it('offers no revert to a Viewer, or where From is not a change', async () => {
    view({ canRevert: false });
    await screen.findByRole('img', { name: /7 changes/ });
    expect(screen.queryByRole('button', { name: 'Revert This Change' })).toBeNull();
  });

  it('says so when the tab has nothing to compare with', async () => {
    api.apiListChangesets.mockResolvedValue([]);
    view({ from: null });
    expect(await screen.findByText('Nothing to compare yet')).toBeTruthy();
  });

  it('picks the newest point when opened without one', async () => {
    view({ from: null });
    expect(await screen.findByRole('img', { name: 'Tab Checkout, 7 changes' })).toBeTruthy();
  });

  it('says a version could not be read, and reads it again on Try Again', async () => {
    api.apiChangesetBefore.mockRejectedValueOnce(Object.assign(new Error('x'), { status: 500 }));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    view();
    expect(await screen.findByText('Couldn’t read this version')).toBeTruthy();
    expect(warn).toHaveBeenCalledWith('[compare] point-failed', { kind: 'change', status: 500 });
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(await screen.findByRole('img', { name: /7 changes/ })).toBeTruthy();
    warn.mockRestore();
  });

  it('swaps From and To', async () => {
    view();
    await screen.findByRole('img', { name: /7 changes/ });
    fireEvent.click(screen.getByRole('button', { name: 'Swap' }));
    await waitFor(() => expect(picker('From').value).toBe('now'));
    expect(await screen.findByRole('img', { name: /7 changes/ })).toBeTruthy();
    // Swapped, the addition reads as a removal.
    expect(
      screen.getAllByRole('option').find((r) => r.getAttribute('data-compare-row') === 'new')!
        .textContent,
    ).toContain('Removed');
  });

  it('reads a snapshot as its tab, and says no differences between a point and itself', async () => {
    const read = vi.fn().mockResolvedValue({
      snapshot: {},
      text: JSON.stringify({
        kind: DOCUMENT_ENVELOPE_KIND,
        schemaVersion: DOCUMENT_SCHEMA_VERSION,
        exportedAt: 1,
        document: { id: 'd1', name: 'D', presentation: null, tabs: [to] },
      }),
    });
    const listSnapshots = vi.fn().mockResolvedValue({
      snapshots: [
        { id: 's1', name: 'Launch', kind: 'manual', author: null, createdAt: 1, bytes: 1 },
      ],
    });
    view({
      source: source({ snapshots: { read, list: listSnapshots } }),
      from: { kind: 'snapshot', id: 's1' },
    });
    expect(await screen.findByText('No differences')).toBeTruthy();
    expect(read).toHaveBeenCalledWith('s1');
  });

  it('closes on Close', async () => {
    const { onClose } = view();
    await screen.findByRole('img', { name: /7 changes/ });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Close' })));
    expect(onClose).toHaveBeenCalled();
  });
});

describe('snapshotTab', () => {
  it("reads the open tab from a snapshot's file, an empty tab where it has none", () => {
    const file = (tabs: unknown[]) =>
      JSON.stringify({
        kind: DOCUMENT_ENVELOPE_KIND,
        schemaVersion: DOCUMENT_SCHEMA_VERSION,
        exportedAt: 1,
        document: { id: 'd1', name: 'D', presentation: null, tabs },
      });
    const now = tabOf([shapeAt('a', 0, 0)]);
    expect(snapshotTab(file([{ ...now, folder: 'F' }]), now.id).elements).toHaveLength(1);
    expect(snapshotTab(file([{ ...now, id: 'other' }]), now.id).elements).toEqual([]);
    expect(() => snapshotTab('nope', now.id)).toThrow('This snapshot could not be read.');
  });

  it('titles a row by its kind and label', () => {
    expect(entryTitle({ kind: 'square', label: 'Pay' })).toBe('Square “Pay”');
    expect(entryTitle({ kind: 'arrow', label: null })).toBe('Arrow');
  });
});
