// @vitest-environment jsdom

// Plan boards export with their cards (docs/specs/026-plan/items.md "Copies and exports"): the image preview,
// the JSON file and the Markdown outline all read the project's items from the Plan context.

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createShape, type BoxedElement, type Tab } from '@liveplanner/project';
import { ITEM_TYPES, presetSetup, type Item } from '@liveplanner/items';
import { PlanProvider, type PlanContextValue } from '@/components/plan/PlanContext';
import { ExportTabDialog } from './ExportTabDialog';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
const download = vi.fn<(blob: Blob, name: string) => void>();
vi.mock('@/lib/export-tab', async (orig) => ({
  ...(await orig<typeof import('@/lib/export-tab')>()),
  downloadBlob: (blob: Blob, name: string) => download(blob, name),
}));
vi.mock('@liveworkspace/workbench/lib/icon-registry', async (orig) => ({
  ...(await orig<typeof import('@liveworkspace/workbench/lib/icon-registry')>()),
  ensureIconCatalogs: vi.fn(async () => {}),
}));

const person = { id: 'p', name: 'Sam', color: '#2563eb' };
const item: Item = {
  id: 'item-1',
  type: 'task',
  key: 7,
  rank: 'i',
  fields: { title: 'Write the spec', status: 'todo' },
  rev: 1,
  createdAt: 0,
  updatedAt: 0,
  createdBy: person,
  updatedBy: person,
};
const board = {
  ...createShape('plan-board', 0, 0),
  id: 'board',
  planBoard: presetSetup('kanban'),
} as BoxedElement;
const tab: Tab = { id: 't', name: 'Plan', elements: [board] };
// Only what the export reads from the context.
const plan = {
  items: new Map([[item.id, item]]),
  types: ITEM_TYPES,
  itemTypes: { catalogue: null },
} as unknown as PlanContextValue;

const open = () =>
  render(
    <PlanProvider value={plan}>
      <ExportTabDialog tab={tab} projectName="Doc" onClose={vi.fn()} />
    </PlanProvider>,
  );

afterEach(cleanup);

describe('ExportTabDialog, Plan', () => {
  it('previews the board with its cards', async () => {
    open();
    fireEvent.click(screen.getByRole('button', { name: /PNG/ }));
    // The dialog renders in a portal, so the preview is read from the page.
    await waitFor(() => expect(document.body.innerHTML).toContain('Write the spec'));
  });

  it('puts the cards in the JSON file', () => {
    open();
    fireEvent.click(screen.getByRole('button', { name: /JSON/ }));
    const text = screen.getByRole<HTMLTextAreaElement>('textbox').value;
    expect(JSON.parse(text)).toHaveProperty('items', [item]);
  });

  it('lists the cards in the Markdown outline', () => {
    open();
    fireEvent.click(screen.getByRole('button', { name: /Markdown/ }));
    expect(screen.getByRole<HTMLTextAreaElement>('textbox').value).toContain(
      '- T-7 Write the spec (Task)',
    );
  });

  // docs/specs/020-import-export/export-fidelity.md "CSV files": Excel reads the download as UTF-8; Copy has no mark.
  it('leads the downloaded CSV with a byte order mark', async () => {
    render(
      <PlanProvider value={plan}>
        <ExportTabDialog tab={{ ...tab, kind: 'board' }} projectName="Doc" onClose={vi.fn()} />
      </PlanProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: /CSV/ }));
    expect(screen.getByRole<HTMLTextAreaElement>('textbox').value.startsWith('\uFEFF')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Download .csv' }));
    await waitFor(() => expect(download).toHaveBeenCalled());
    const [blob] = download.mock.calls[0]!;
    const bytes = new Uint8Array(await blob.arrayBuffer());
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
  });
});
