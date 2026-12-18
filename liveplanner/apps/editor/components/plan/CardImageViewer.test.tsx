// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Item, ItemTypeDef } from '@liveplanner/items';
import { ItemPanel } from './ItemPanel';

// docs/specs/026-plan/plan-board.md "Viewing a card's pictures" (Work Tracker 1906): any picture on an open card opens
// full screen over it; the card stays open underneath with its tab, scroll and typing; Escape closes the viewer alone,
// then the card; previous and next walk every picture on the card; focus goes back to the picture pressed; a Viewer
// opens, downloads and opens them in a new tab through the plan's checked route.

vi.mock('@liveworkspace/workbench/hooks/ui/useIsMobileViewport', () => ({
  useIsMobileViewport: () => false,
}));
vi.mock('@/lib/api/item-history', () => ({
  fetchItemHistory: () => Promise.resolve({ entries: [], visited: [] }),
}));
const track = vi.hoisted(() => vi.fn<(...args: unknown[]) => void>());
vi.mock('@/lib/telemetry', () => ({ track: (...args: unknown[]) => track(...args) }));
const api = vi.hoisted(() => ({
  url: vi.fn<(scope: unknown, id: string) => Promise<string | null>>(),
  release: vi.fn(),
  original: vi.fn<(scope: unknown, id: string) => Promise<Blob | null>>(),
}));
vi.mock('@/lib/api/images', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api/images')>('@/lib/api/images');
  return {
    ...actual,
    apiImageUrl: api.url,
    releaseImageUrl: api.release,
    apiImageOriginal: api.original,
  };
});
const SCOPE = { ownerId: 'o1', projectId: 'p1', shareCode: 'share-1' };
const plan = vi.hoisted(() => ({ value: null as unknown }));
vi.mock('./PlanContext', () => ({ usePlan: () => plan.value }));

const TYPE: ItemTypeDef = {
  id: 'feedback',
  label: 'Feedback',
  newTitle: 'Feedback',
  glyph: 'task',
  color: '#2563eb',
  fields: ['title', 'description', 'f-shot', 'f-designs', 'attachments'],
  custom: [
    { id: 'f-shot', label: 'Screenshot', kind: 'image' },
    { id: 'f-designs', label: 'Designs', kind: 'image', multiple: true },
  ],
};
const PERSON = { id: 'p', name: 'Sam', color: '#2563eb' };
const ITEM: Item = {
  id: 'item-one',
  type: 'feedback',
  key: 1,
  rank: 'i',
  fields: {
    title: 'Broken button',
    'f-shot': 'shot',
    'f-designs': ['d1', 'd2'],
    attachments: [
      { id: 'a1', name: 'mock.png', size: 10, type: 'image/png' },
      { id: 'q', name: 'Quote.pdf', size: 10, type: 'application/pdf' },
    ],
  },
  rev: 1,
  createdAt: 0,
  updatedAt: 0,
  createdBy: PERSON,
  updatedBy: PERSON,
};

beforeEach(() => {
  plan.value = {
    itemsScope: SCOPE,
    items: new Map([[ITEM.id, ITEM]]),
    types: [TYPE],
    presence: new Map(),
    announce: vi.fn(),
    canEditCards: true,
  };
  track.mockReset();
  api.url.mockReset().mockImplementation(async (_s, id) => `blob:${id}`);
  api.release.mockReset();
  api.original.mockReset().mockResolvedValue(new Blob(['x'], { type: 'image/png' }));
});
afterEach(cleanup);

function panel(canEdit = true) {
  const onClose = vi.fn();
  render(
    <ItemPanel
      item={ITEM}
      types={[TYPE]}
      statuses={[]}
      people={[]}
      labels={new Map()}
      canEdit={canEdit}
      onSave={vi.fn()}
      onPatch={vi.fn()}
      onType={vi.fn()}
      onOpenItem={vi.fn()}
      onTrash={vi.fn()}
      onDuplicate={vi.fn()}
      onFlag={vi.fn()}
      onArchive={vi.fn()}
      onClose={onClose}
      trail={[ITEM]}
      statusNames={new Map()}
    />,
  );
  return { onClose, card: screen.getByRole('dialog', { name: /^Item/ }) };
}
const flush = () => act(async () => {});
const place = (viewer: HTMLElement) => within(viewer).getByText(/^\d+ of \d+$/).textContent;

describe('viewing a card’s pictures', () => {
  it('opens a picture over the card, which stays open with its typing, and closes the viewer alone', async () => {
    const { onClose, card } = panel();
    await flush();
    const title = within(card).getByRole('textbox', { name: 'Title' });
    fireEvent.change(title, { target: { value: 'Broken button on Save' } });

    const shot = await within(card).findByRole('button', { name: 'Screenshot: image' });
    shot.focus();
    fireEvent.click(shot);
    const viewer = await screen.findByRole('dialog', { name: 'Screenshot' });
    expect(track).toHaveBeenCalledWith('Plan', 'Opened', 'CardImage');
    // Every picture on the card, the PDF left out.
    expect(place(viewer)).toMatch(/ of 4$/);
    expect(screen.getByRole('dialog', { name: /^Item/ })).toBe(card);

    // Escape closes the viewer, not the card; focus goes back to the picture pressed; the typing is still there.
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Screenshot' })).toBeNull());
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: /^Item/ })).toBe(card);
    await waitFor(() => expect(document.activeElement).toBe(shot));
    expect(within(card).getByRole<HTMLInputElement>('textbox', { name: 'Title' }).value).toBe(
      'Broken button on Save',
    );

    // A second Escape then closes the card.
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it('walks every picture on the card in the panel’s order, by arrows and keys', async () => {
    const { card } = panel();
    await flush();
    fireEvent.click(await within(card).findByRole('button', { name: 'Designs: image 1 of 2' }));
    const viewer = await screen.findByRole('dialog', { name: 'Designs 1' });
    const start = Number(place(viewer)?.split(' ')[0]);
    fireEvent.click(within(viewer).getByRole('button', { name: 'Next Image' }));
    expect(await screen.findByRole('dialog', { name: 'Designs 2' })).toBe(viewer);
    expect(place(viewer)).toBe(`${start + 1} of 4`);
    fireEvent.keyDown(document, { key: 'ArrowLeft' });
    fireEvent.keyDown(document, { key: 'ArrowLeft' });
    expect(await screen.findByRole('dialog', { name: 'Screenshot' })).toBe(viewer);
    // Track the opening once, never a move.
    expect(track.mock.calls.filter((c) => c[2] === 'CardImage')).toHaveLength(1);
  });

  it('opens an attachment for a Viewer, who downloads it and opens it in a new tab through the checked route', async () => {
    const { card } = panel(false);
    await flush();
    fireEvent.click(await within(card).findByRole('button', { name: /^Open mock\.png/ }));
    const viewer = await screen.findByRole('dialog', { name: 'mock.png' });
    expect(await within(viewer).findByRole('img', { name: 'mock.png' })).toBeTruthy();
    expect(api.url).toHaveBeenCalledWith(SCOPE, 'a1');

    const save = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    Object.assign(URL, { createObjectURL: () => 'blob:whole', revokeObjectURL: vi.fn() });
    fireEvent.click(within(viewer).getByRole('button', { name: 'Download' }));
    await flush();
    expect(api.original).toHaveBeenCalledWith(SCOPE, 'a1');
    expect(save).toHaveBeenCalled();
    save.mockRestore();

    const tab = { location: { href: '' }, close: vi.fn() };
    const open = vi.spyOn(window, 'open').mockReturnValue(tab as never);
    fireEvent.click(within(viewer).getByRole('button', { name: 'Open in New Tab' }));
    await flush();
    expect(open).toHaveBeenCalledWith('', '_blank');
    expect(tab.location.href).toBe('blob:whole');
    open.mockRestore();
  });

  it('still opens a PDF attachment in a new tab, with no viewer', async () => {
    const { card } = panel(false);
    await flush();
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    Object.assign(URL, { createObjectURL: () => 'blob:pdf', revokeObjectURL: vi.fn() });
    fireEvent.click(await within(card).findByRole('button', { name: /^Open Quote\.pdf/ }));
    await flush();
    expect(open).toHaveBeenCalled();
    expect(screen.queryByRole('dialog', { name: 'Quote.pdf' })).toBeNull();
    open.mockRestore();
  });
});
