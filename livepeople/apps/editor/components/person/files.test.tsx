// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FULL, ME, onScreen, wide } from '@/test/on-screen';
import { DashboardView } from './DashboardView';
import { ConnectDialog, CreateFileDialog } from './FileDialogs';

const index = vi.hoisted(() => ({
  listItems: vi.fn(),
  lookupItems: vi.fn(),
  grant: vi.fn(async () => ({ grant: 'g' })),
  makeBeside: vi.fn(),
  takeBackConnection: vi.fn(async () => {}),
}));
vi.mock('@liveworkspace/workbench/lib/index-client', async (real) => ({
  ...(await real<object>()),
  indexClient: index,
}));
vi.mock('@liveworkspace/workbench/components/live-embed/LiveEmbedView', () => ({
  LiveEmbedView: ({ liveItem }: { liveItem: { itemId: string } }) => (
    <p>{`embed of ${liveItem.itemId}`}</p>
  ),
}));
const item = (id: string, app: string, title: string) => ({
  id,
  app,
  title,
  kind: 'x',
  sharedVia: null,
  teamId: null,
  ownerId: ME.id,
  createdAt: 1,
  savedAt: 1,
  updatedAt: 1,
  openedAt: 1,
  folderId: null,
});
const FILES = [
  { id: 'f1', app: 'liveplanner' as const, itemId: 'i1', addedOn: '2026-09-01' },
  { id: 'f2', app: 'livesites' as const, itemId: 'i2', addedOn: '2026-09-02' },
];
beforeEach(() => {
  index.listItems.mockReset().mockResolvedValue({ items: [], cursor: null });
  index.lookupItems
    .mockReset()
    .mockResolvedValue({ items: [item('i1', 'liveplanner', 'Growth Plan')] });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe.each([390, 1300, 2400])('the Dashboard at %ipx', (px) => {
  it('names only what the reader may open, and shows it live', async () => {
    wide(px);
    onScreen(<DashboardView />, { file: { ...FULL, files: FILES } });
    expect(await screen.findByRole('region', { name: 'Growth Plan' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'A File You Can’t Open' })).toBeTruthy();
    expect(screen.getByText('embed of i1')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Open in livesites/ })).toBeTruthy();
  });
});

it('offers a viewer nothing to connect or disconnect', async () => {
  wide(1300);
  onScreen(<DashboardView />, { file: { ...FULL, files: FILES }, level: 'view' });
  expect(screen.queryByRole('button', { name: /Connect|Create/ })).toBeNull();
  fireEvent.click(screen.getAllByRole('button', { name: 'More Options' })[0]!);
  expect(await screen.findByText('Open')).toBeTruthy();
  expect(screen.queryByText('Disconnect')).toBeNull();
});

it('disconnects a file without touching the file itself', async () => {
  wide(1300);
  const page = onScreen(<DashboardView />, { file: { ...FULL, files: FILES } });
  fireEvent.click(screen.getAllByRole('button', { name: 'More Options' })[0]!);
  fireEvent.click(await screen.findByText('Disconnect'));
  await waitFor(() => expect(page.file().files).toHaveLength(1));
});

describe('connecting', () => {
  it('stores only which file it is, and tries again after a failed search', async () => {
    const page = onScreen(<ConnectDialog onClose={vi.fn()} />);
    index.listItems.mockReset().mockRejectedValueOnce(new Error('down'));
    fireEvent.change(screen.getByLabelText('Search files'), {
      target: { value: 'growth' },
    });
    const again = await screen.findByRole('button', { name: 'Try Again' });
    index.listItems.mockResolvedValue({
      items: [item('i1', 'liveplanner', 'Growth Plan'), item('p9', 'livepeople', 'Someone')],
      cursor: null,
    });
    fireEvent.click(again);
    expect(await screen.findByText('Growth Plan')).toBeTruthy();
    expect(screen.queryByText('Someone')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Growth Plan|^Connect/ }));
    await waitFor(() => expect(page.file().files).toHaveLength(1));
    expect(JSON.stringify(page.file().files)).not.toContain('Growth Plan');
  });

  it('makes a file beside the person and connects it', async () => {
    index.makeBeside.mockResolvedValue({ connection: { id: 'x', itemId: 'made' } });
    const onClose = vi.fn();
    const page = onScreen(<CreateFileDialog onClose={onClose} />);
    fireEvent.click(screen.getAllByRole('listitem')[0]!.querySelector('button')!);
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(page.file().files).toMatchObject([{ itemId: 'made' }]);
  });
});
