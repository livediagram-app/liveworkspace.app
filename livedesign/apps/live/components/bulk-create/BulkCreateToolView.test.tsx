// @vitest-environment jsdom
// Bulk Create's view (docs/specs/007-editor/bulk-create.md "The view", "Keyboard and screen readers"): CSV and Sheet
// data read and refused in plain words, fields connected from the keyboard and by pressing an element, Preview
// stepping through the first rows without changing the template, Create adding a page per row in one edit, and the
// result's lists and exports.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { layOutPages, pagesOf, type Page, type Tab } from '@livedesign/design';
import { createSelectionStore } from '@liveworkspace/workbench/lib/selection-store';
import { bulkCreateEdits } from '@/hooks/editor/bulk-create-edits';
import { localPreview } from '@/lib/drag-preview';

const host = vi.hoisted(() => ({ ctx: {} as Record<string, unknown> }));
vi.mock('@/app/design/[id]/EditorContext', () => ({ useEditorContext: () => host.ctx }));
vi.mock('@liveworkspace/workbench/components/label-editor/plain-text-hug-measure', () => ({
  measureDrawnText: () => () => () => ({ width: 40, height: 16 }),
}));
vi.mock('@/lib/current-page-kind', () => ({ currentPageIdNow: () => 'p1' }));
const tracked = vi.hoisted(() => [] as string[]);
vi.mock('@/lib/telemetry', () => ({ track: (...a: string[]) => tracked.push(a.join('·')) }));
vi.mock('@/lib/import-images/browser', () => ({
  createBrowserImportImageSession: () => ({
    store: async () => ({ ok: true, imageId: 'img-stored', width: 4, height: 3, kind: 'uploaded' }),
  }),
}));
vi.mock('@liveworkspace/workbench/lib/image-search/pick', () => ({
  downloadImage: async (url: string) =>
    url.includes('missing') ? 'status-404' : new Blob([new Uint8Array([1])], { type: 'image/png' }),
}));
const exported = vi.hoisted(() => ({ fn: vi.fn(async (_opts: Record<string, unknown>) => true) }));
vi.mock('./bulk-export', () => ({ exportBulkPages: exported.fn }));
const index = vi.hoisted(() => ({
  listItems: vi.fn(),
  listSheets: vi.fn(),
  readPlanRecords: vi.fn(),
}));
vi.mock('@liveworkspace/workbench/lib/index-client', () => ({ indexClient: index }));

import { BulkCreateToolView } from './BulkCreateToolView';
import { bulkCreatePeek, setBulkCreatePeek } from './bulk-create-open';

const a4: Page = { id: 'p1', orientation: 'portrait' };
const rect = layOutPages([a4])[0]!.rect;
const template = (): Tab => ({
  id: 't',
  name: 'Badges',
  pages: [a4],
  elements: [
    {
      id: 'name',
      type: 'text',
      x: rect.x + 20,
      y: rect.y + 20,
      width: 200,
      height: 40,
      label: 'Jane Doe',
    },
    {
      id: 'photo',
      type: 'image',
      x: rect.x + 20,
      y: rect.y + 100,
      width: 80,
      height: 80,
      imageId: 'old',
    },
  ],
});

let selection = createSelectionStore();
const focusPage = vi.fn();
const state = { latest: null as unknown as Tab };
// The editor the view reads, from the harness's tab: its page edits are the real ones, committed into that tab.
function expose(tab: Tab, setTab: (change: (t: Tab) => Tab) => void) {
  state.latest = tab;
  host.ctx = {
    activeTab: tab,
    tabs: [tab],
    designId: 'd1',
    designName: 'Event',
    imageContext: null,
    selfParticipant: { id: 'me' },
    selectionStore: selection,
    pagesMode: {
      pages: layOutPages(pagesOf(tab)),
      focusPage,
      edit: {
        bulk: bulkCreateEdits({
          tabId: 't',
          tab,
          commitTab: (change) => setTab((t) => change(t) ?? t),
          onGoTo: focusPage,
          mayEdit: () => true,
        }),
      },
    },
  };
}

function Harness({ initial, sheet = false }: { initial: Tab; sheet?: boolean }) {
  const [tab, setTab] = useState(initial);
  expose(tab, setTab);
  return <BulkCreateToolView sheet={sheet} />;
}

beforeEach(() => {
  selection = createSelectionStore();
  tracked.length = 0;
  index.listItems.mockResolvedValue({ items: [{ id: 'plan1', title: 'Guests' }] });
  index.listSheets.mockResolvedValue({
    sheets: [
      { id: 's1', name: 'Sheet 1', tabId: 'x', a1: 'A1:B3' },
      { id: 's2', name: 'Huge', tabId: 'y', a1: 'A1:B701' },
    ],
  });
  index.readPlanRecords.mockResolvedValue({
    itemId: 'plan1',
    itemName: 'Guests',
    kind: 'rows',
    sourceName: 'Sheet 1',
    tabId: 'x',
    fields: ['Name', 'Photo'],
    records: [
      { id: 'r1', n: 1, values: ['Ana', 'https://x.test/a.png'] },
      { id: 'r2', n: 2, values: ['Bo', 'https://x.test/missing.png'] },
    ],
    choices: {},
    readAt: '2026-12-18T00:00:00Z',
  });
});
afterEach(cleanup);

const useCsv = async (text: string) => {
  fireEvent.click(screen.getByRole('button', { name: /^CSV/ }));
  fireEvent.change(screen.getByLabelText('Paste CSV, first row the column names'), {
    target: { value: text },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Use This CSV' }));
};
const CSV =
  'Name,Photo\nAna,https://x.test/a.png\nBo,https://x.test/missing.png\nA name far too long to fit in this box on any number of lines it holds,\n';

describe('BulkCreateToolView', () => {
  it('reads a pasted CSV, connects a field from the keyboard, and saves it on the template', async () => {
    render(<Harness initial={template()} />);
    expect(screen.getByText('A page per row')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Create Pages' }).hasAttribute('disabled')).toBe(
      true,
    );
    await useCsv(CSV);
    expect(await screen.findByText('3 rows · 2 columns')).toBeTruthy();
    expect(screen.getByText('Read 3 rows')).toBeTruthy();
    fireEvent.change(screen.getByRole('combobox', { name: 'Column for Jane Doe' }), {
      target: { value: 'Name' },
    });
    await waitFor(() => expect(pagesOf(state.latest)[0]!.bulkFields).toEqual({ name: 'Name' }));
    expect(screen.getByText('Name connected to Jane Doe')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Create 3 Pages' }).hasAttribute('disabled')).toBe(
      false,
    );
    // The template's elements never change.
    expect(state.latest.elements).toEqual(template().elements);
  });

  it('reads an uploaded CSV saved in Windows-1252 with its accents and currency signs', async () => {
    const { container } = render(<Harness initial={template()} />);
    fireEvent.click(screen.getByRole('button', { name: /^CSV/ }));
    const bytes = Uint8Array.from('Pr\xe9nom,Price \xa3\nZo\xeb,5\n', (c) => c.charCodeAt(0));
    fireEvent.change(container.querySelector('input[type="file"]')!, {
      target: { files: [new File([bytes], 'badges.csv')] },
    });
    expect((await screen.findAllByText('Price £')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Prénom').length).toBeGreaterThan(0);
  });

  it('lights the row of an element pressed on the page and connects it with a chip', async () => {
    render(<Harness initial={template()} />);
    await useCsv(CSV);
    act(() => selection.setSelection({ selectedId: 'photo', multiSelectedIds: new Set() }));
    const chip = await screen.findByRole('button', { name: '{Photo}' });
    fireEvent.click(chip);
    await waitFor(() => expect(pagesOf(state.latest)[0]!.bulkFields).toEqual({ photo: 'Photo' }));
    expect(screen.getByRole('button', { name: '{Photo}' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    // Its name selects it on the page.
    fireEvent.click(screen.getByRole('button', { name: 'Jane Doe' }));
    expect(selection.get().selectedId).toBe('name');
  });

  it('previews the first rows on the template, quietly, without changing it', async () => {
    render(<Harness initial={template()} />);
    await useCsv(CSV);
    fireEvent.change(screen.getByRole('combobox', { name: 'Column for Jane Doe' }), {
      target: { value: 'Name' },
    });
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Preview on the template' }));
    await waitFor(() =>
      expect(localPreview()?.changed.get('name')).toMatchObject({ label: 'Ana' }),
    );
    expect(localPreview()?.quiet).toBe(true);
    expect(screen.getByRole('button', { name: 'Previous row' }).hasAttribute('disabled')).toBe(
      true,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Next row' }));
    expect(screen.getByText('Row 2 of 3')).toBeTruthy();
    await waitFor(() => expect(localPreview()?.changed.get('name')).toMatchObject({ label: 'Bo' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Preview on the template' }));
    await waitFor(() => expect(localPreview()).toBeNull());
    expect(state.latest.elements).toEqual(template().elements);
  });

  it('creates a page per row after the template in one edit, then lists overflow and misses, and exports', async () => {
    render(<Harness initial={template()} />);
    await useCsv(CSV);
    fireEvent.change(screen.getByRole('combobox', { name: 'Column for Jane Doe' }), {
      target: { value: 'Name' },
    });
    fireEvent.change(screen.getByRole('combobox', { name: 'Column for Picture' }), {
      target: { value: 'Photo' },
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Create 3 Pages' }));
    expect(await screen.findByText('Made 3 pages after Page 1.')).toBeTruthy();
    const pages = pagesOf(state.latest);
    expect(pages.map((p) => p.name)).toEqual([
      undefined,
      'Ana',
      'Bo',
      expect.stringMatching(/^A name far/),
    ]);
    expect(tracked).toContain('Tab·Changed·BulkCreateCsv');
    const overflow = screen.getByRole('region', { name: "Text that doesn't fit (1)" });
    fireEvent.click(within(overflow).getByRole('button', { name: /Row 3 · Name \(Jane Doe\)/ }));
    expect(focusPage).toHaveBeenCalledWith(pages[3]!.id);
    const misses = screen.getByRole('region', { name: "Pictures that didn't load (1)" });
    expect(within(misses).getByText('Row 2 · Photo (Picture)')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Download PDF' }));
    await waitFor(() => expect(exported.fn).toHaveBeenCalled());
    expect(exported.fn.mock.calls[0]![0]).toMatchObject({ format: 'pdf', designName: 'Event' });
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(await screen.findByRole('button', { name: 'Create 3 Pages' })).toBeTruthy();
  });

  it('refuses more than 500 rows and a list with no rows, in plain words', async () => {
    render(<Harness initial={template()} />);
    await useCsv(`Name\n${'x\n'.repeat(501)}`);
    expect(
      await screen.findByText(
        'This list has 501 rows. Bulk Create makes at most 500 pages at a time: use 500 rows or fewer.',
      ),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Create Pages' }).hasAttribute('disabled')).toBe(
      true,
    );
    fireEvent.change(screen.getByLabelText('Paste CSV, first row the column names'), {
      target: { value: 'Name\n' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Use This CSV' }));
    expect(await screen.findByText('There are no rows under the column names.')).toBeTruthy();
  });

  it('never takes up a refused list when a new pick clears its refusal', async () => {
    render(<Harness initial={template()} />);
    await useCsv(`Name\n${'x\n'.repeat(501)}`);
    expect(await screen.findByText(/This list has 501 rows/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Sheet/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Guests' }));
    await waitFor(() => expect(screen.queryByText(/This list has 501 rows/)).toBeNull());
    expect(screen.queryByText('501 rows · 1 column')).toBeNull();
    expect(screen.getByRole('button', { name: 'Create Pages' }).hasAttribute('disabled')).toBe(
      true,
    );
  });

  it("reads a Sheet's rows with the person's own access, and refuses one past the cap unread", async () => {
    render(<Harness initial={template()} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Guests' }));
    fireEvent.click(await screen.findByRole('button', { name: /Huge/ }));
    expect(
      await screen.findByText(
        'This list has 700 rows. Bulk Create makes at most 500 pages at a time: use 500 rows or fewer.',
      ),
    ).toBeTruthy();
    expect(index.readPlanRecords).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Sheet 1/ }));
    expect(await screen.findByText('Guests · Sheet 1')).toBeTruthy();
    expect(index.readPlanRecords).toHaveBeenCalledWith('plan1', { kind: 'rows', sheetId: 's1' });
  });

  it('says when nothing on the template can take a column', () => {
    render(<Harness initial={{ ...template(), elements: [] }} />);
    expect(
      screen.getByText('Nothing on this page can take a column. Add a text or a picture to it.'),
    ).toBeTruthy();
  });

  it('peeks at the template on a phone: connects the element pressed, steps the preview, and comes back', async () => {
    const { rerender } = render(<Harness initial={template()} sheet />);
    await useCsv(CSV);
    focusPage.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Show on Template' }));
    const bar = await screen.findByRole('region', { name: 'Bulk Create' });
    expect(bulkCreatePeek()).toBe(true);
    // The template is framed, whatever page the view was on.
    expect(focusPage).toHaveBeenCalledWith('p1');
    expect(
      within(bar).getByText('Press a text or a picture on the template to connect it.'),
    ).toBeTruthy();
    act(() => selection.setSelection({ selectedId: 'name', multiSelectedIds: new Set() }));
    fireEvent.click(await within(bar).findByRole('button', { name: '{Name}' }));
    await waitFor(() => expect(pagesOf(state.latest)[0]!.bulkFields).toEqual({ name: 'Name' }));
    // Back to the view, Preview on, and the stepper rides in the bar.
    fireEvent.click(within(bar).getByRole('button', { name: 'Back to Bulk Create' }));
    expect(screen.queryByRole('region', { name: 'Bulk Create' })).toBeNull();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Preview on the template' }));
    fireEvent.click(screen.getByRole('button', { name: 'Show on Template' }));
    const again = await screen.findByRole('region', { name: 'Bulk Create' });
    fireEvent.click(within(again).getByRole('button', { name: 'Next row' }));
    expect(within(again).getByText('Row 2 of 3')).toBeTruthy();
    await waitFor(() => expect(localPreview()?.changed.get('name')).toMatchObject({ label: 'Bo' }));
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(bulkCreatePeek()).toBe(false);
    // A wide window never peeks.
    act(() => setBulkCreatePeek(true));
    rerender(<Harness initial={template()} sheet={false} />);
    await waitFor(() => expect(bulkCreatePeek()).toBe(false));
    expect(screen.queryByRole('button', { name: 'Show on Template' })).toBeNull();
  });
});
