// @vitest-environment jsdom
// The host (docs/specs/009-elements/data-links.md "Link to Data", "Data Rules"): Unlink keeps the shape exactly as it
// looks now and drops the link; Save writes the rules on every shape a key link joined, with each one's matched look,
// in one step; the Resources row is offered to an Editor only, and opens Data Rules on a linked shape.
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useContext, useEffect } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { statusColourRules, type Element, type ShapeDataLink } from '@livediagram/document';
import type { PlanRecordsRead } from '@liveworkspace/index-client';
import { DataLinksHost } from './DataLinksHost';
import { DataLinkStoreContext, type DataLinkStore } from './data-link-store';
import { dataLinkMenuItem } from './data-link-menu-item';
import { DataLinkChrome } from './DataLinkChrome';

const index = vi.hoisted(() => ({ readPlanRecords: vi.fn() }));
vi.mock('@liveworkspace/workbench/lib/index-client', () => ({ indexClient: index }));
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

afterEach(() => vi.clearAllMocks());

const READ: PlanRecordsRead = {
  itemId: 'P1',
  itemName: 'Infra Status',
  kind: 'rows',
  sourceName: 'Services',
  tabId: 't2',
  fields: ['Service', 'Status'],
  records: [
    { id: 'r1', n: '2', values: ['Payments', 'Down'] },
    { id: 'r2', n: '3', values: ['Search', 'Up'] },
  ],
  choices: {},
  readAt: 1,
};
const keyLink = (value: string): ShapeDataLink => ({
  plan: 'P1',
  source: { kind: 'key', sheetId: 's1', column: 'Service', value },
  rules: statusColourRules('Status'),
  base: { fillColor: '#ffffff' },
});
const shape = (id: string, label: string, link?: ShapeDataLink) =>
  ({
    id,
    type: 'shape',
    shape: 'square',
    x: 0,
    y: 0,
    width: 100,
    height: 60,
    label,
    fillColor: '#ffffff',
    ...(link ? { dataLink: link } : {}),
  }) as Element;

const grabbed: { store: DataLinkStore | null } = { store: null };
function Grab() {
  const store = useContext(DataLinkStoreContext);
  useEffect(() => {
    grabbed.store = store;
  });
  return null;
}

function host(elements: Element[], canEdit = true, chrome = false) {
  index.readPlanRecords.mockResolvedValue(READ);
  const commit = vi.fn();
  const tree = (contextMenuOpen: boolean) => (
    <DataLinksHost
      elements={elements}
      itemId="D1"
      canEdit={canEdit}
      signedIn
      commit={commit}
      tick={vi.fn()}
      grantOf={async () => null}
      ready
      offered
      contextMenuOpen={contextMenuOpen}
    >
      <Grab />
      {chrome ? <div data-element-id="a" /> : null}
      {chrome ? (
        <DataLinkChrome
          element={elements[0] as never}
          isSelected
          isEditing={false}
          textColor="#0f172a"
        />
      ) : null}
    </DataLinksHost>
  );
  const { rerender } = render(tree(false));
  return {
    commit,
    container: document.body,
    menu: (on: boolean) => rerender(tree(on)),
  };
}

describe('the host', () => {
  it('unlinks keeping the look a reader sees, and saves rules on a key set', async () => {
    const elements = [
      shape('a', 'Payments', keyLink('Payments')),
      shape('b', 'Search', keyLink('Search')),
      shape('c', 'Other'),
    ];
    const { commit } = host(elements);
    await waitFor(() => expect(grabbed.store?.view('a')?.state).toBe('live'));
    act(() => grabbed.store!.actions.openRules('a'));
    fireEvent.click(await screen.findByRole('button', { name: 'Unlink' }));
    const unlinked = (commit.mock.calls[0]![0] as (els: Element[]) => Element[])(elements);
    expect(unlinked[0]).toMatchObject({ fillColor: '#fff1f2', strokeColor: '#e11d48' });
    expect(unlinked[0]).not.toHaveProperty('dataLink');
    expect(unlinked[1]).toBe(elements[1]);

    act(() => grabbed.store!.actions.openRules('a'));
    fireEvent.click(await screen.findByRole('button', { name: 'Remove rule 3' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    const saved = (commit.mock.calls[1]![0] as (els: Element[]) => Element[])(
      elements,
    ) as (Element & {
      dataLink?: ShapeDataLink;
      fillColor?: string;
    })[];
    // Both shapes the key link joined take the rules; Payments (Down) no longer matches and goes back to its base.
    expect(saved[0]!.dataLink!.rules).toHaveLength(2);
    expect(saved[1]!.dataLink!.rules).toHaveLength(2);
    expect(saved[0]!.fillColor).toBe('#ffffff');
    expect(saved[1]!.fillColor).toBe('#ecfdf5');
    expect(saved[2]).toBe(elements[2]);
  });

  it('offers Link to Data to an Editor, Data Rules on a linked shape, and nothing to a Viewer', async () => {
    const elements = [shape('a', 'Payments', keyLink('Payments')), shape('c', 'Other')];
    host(elements);
    await waitFor(() => expect(grabbed.store?.view('a')?.state).toBe('live'));
    expect(dataLinkMenuItem(elements[1] as never)?.label).toBe('Link to Data…');
    const linked = dataLinkMenuItem(elements[0] as never)!;
    expect(linked).toMatchObject({
      label: 'Data Rules…',
      state: 'Infra Status › Services',
      on: true,
    });
  });

  it('offers nothing to a Viewer', async () => {
    const elements = [shape('c', 'Other')];
    host(elements, false);
    await waitFor(() => expect(grabbed.store).not.toBeNull());
    expect(dataLinkMenuItem(elements[0] as never)).toBeNull();
  });

  // docs/specs/009-elements/data-links.md "The row card": it steps aside while either dialog is open, so it never
  // covers Move Up, Unlink or Unlink All.
  it('hides the row card while Data Rules or Link to Data is open', async () => {
    const elements = [shape('a', 'Payments', { ...keyLink('Payments'), label: 'Status' })];
    host(elements, true, true);
    await waitFor(() => expect(grabbed.store?.view('a')?.state).toBe('live'));
    act(() => grabbed.store!.actions.openCard('a'));
    expect(await screen.findByRole('dialog', { name: 'Linked record' })).toBeTruthy();
    act(() => grabbed.store!.actions.openRules('a'));
    expect(await screen.findByRole('button', { name: 'Unlink' })).toBeTruthy();
    expect(screen.queryByRole('dialog', { name: 'Linked record' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByRole('dialog', { name: 'Linked record' })).toBeTruthy();
  });

  // The element's context menu opens beside the shape where the card sits: the card steps aside while it is open,
  // so it never covers the menu's rows, and comes back when it closes.
  it('hides the row card while the context menu is open', async () => {
    const elements = [shape('a', 'Payments', { ...keyLink('Payments'), label: 'Status' })];
    const { menu } = host(elements, true, true);
    await waitFor(() => expect(grabbed.store?.view('a')?.state).toBe('live'));
    act(() => grabbed.store!.actions.openCard('a'));
    expect(await screen.findByRole('dialog', { name: 'Linked record' })).toBeTruthy();
    menu(true);
    expect(screen.queryByRole('dialog', { name: 'Linked record' })).toBeNull();
    menu(false);
    expect(await screen.findByRole('dialog', { name: 'Linked record' })).toBeTruthy();
  });

  it('draws the label line under the name, and the badge on the corner', async () => {
    const elements = [
      shape('a', 'Payments', { ...keyLink('Payments'), label: 'Status', badge: 'Status' }),
    ];
    const { container } = host(elements, true, true);
    await waitFor(() => expect(container.querySelector('[data-data-link-label]')).not.toBeNull());
    expect(container.querySelector('[data-data-link-label]')!.textContent).toBe('Down');
    expect(
      container.querySelector('[data-data-link-badge]')!.closest('.-right-2\\.5'),
    ).not.toBeNull();
  });
});
