import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ItemView } from '../shared/types';
import { resetChrome } from '../test/setup';

const rpc = vi.hoisted(() => ({
  shareLink: vi.fn(async () => 'https://www.liveplanner.app/project/shared?s=abc'),
  trash: vi.fn(async () => undefined),
  pin: vi.fn(async () => undefined),
  openInPanel: vi.fn(async () => undefined),
}));
vi.mock('./rpc', () => ({ rpc }));

import { useItemMenu } from './ItemMenu';

const item: ItemView = {
  id: 'plan1',
  app: 'liveplanner',
  title: 'Q1 Launch',
  url: 'https://www.liveplanner.app/project/plan1',
  teamId: null,
  updatedAt: 1,
  summary: null,
  editor: null,
  call: null,
};

const host = { onOpen: vi.fn(), onPinned: vi.fn(), onTrashed: vi.fn() };

function Card({ pinned = new Set<string>() }: { pinned?: Set<string> }) {
  const menu = useItemMenu({ ...host, pinned });
  return (
    <>
      <button type="button" onContextMenu={menu.onContextMenu(item)}>
        Q1 Launch
      </button>
      {menu.element}
    </>
  );
}

const writeText = vi.fn(async () => undefined);
beforeEach(() => {
  resetChrome();
  vi.clearAllMocks();
  Object.assign(navigator, { clipboard: { writeText } });
});
afterEach(cleanup);

const openMenu = () =>
  fireEvent.contextMenu(screen.getByRole('button', { name: 'Q1 Launch' }), {
    clientX: 40,
    clientY: 50,
  });

describe('item menu', () => {
  it('opens on a right-click and opens the item', () => {
    render(<Card />);
    openMenu();
    expect(screen.getByRole('menu', { name: 'Q1 Launch' })).toBeTruthy();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Open' }));
    expect(host.onOpen).toHaveBeenCalledWith(item);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('makes a view link, copies it and says so', async () => {
    render(<Card />);
    openMenu();
    await act(async () =>
      fireEvent.click(screen.getByRole('menuitem', { name: 'Copy View Link' })),
    );
    expect(rpc.shareLink).toHaveBeenCalledWith({ id: 'plan1', level: 'view' });
    expect(writeText).toHaveBeenCalledWith('https://www.liveplanner.app/project/shared?s=abc');
    expect(await screen.findByText('View link copied')).toBeTruthy();
  });

  it('says why when a share link is refused', async () => {
    rpc.shareLink.mockRejectedValueOnce(new Error('Only its editors can share this plan'));
    render(<Card />);
    openMenu();
    await act(async () =>
      fireEvent.click(screen.getByRole('menuitem', { name: 'Copy Edit Link' })),
    );
    expect(await screen.findByRole('alert')).toHaveProperty(
      'textContent',
      'Only its editors can share this plan',
    );
  });

  it('asks before moving to the Trash, then tells the list', async () => {
    render(<Card />);
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Move to Trash' }));
    expect(rpc.trash).not.toHaveBeenCalled();
    expect(screen.getByText(/It can be restored from there/)).toBeTruthy();
    await act(async () => fireEvent.click(screen.getByRole('menuitem', { name: 'Move to Trash' })));
    expect(rpc.trash).toHaveBeenCalledWith({ id: 'plan1' });
    expect(host.onTrashed).toHaveBeenCalledWith(item);
  });

  it('pins and unpins, offers the side panel, and closes on Escape', async () => {
    const { unmount } = render(<Card pinned={new Set(['plan1'])} />);
    openMenu();
    await act(async () => fireEvent.click(screen.getByRole('menuitem', { name: 'Unpin' })));
    expect(rpc.pin).toHaveBeenCalledWith({ id: 'plan1', on: false });
    expect(host.onPinned).toHaveBeenCalledWith(item, false);
    unmount();
    render(<Card />);
    openMenu();
    await act(async () =>
      fireEvent.click(screen.getByRole('menuitem', { name: 'Open in Side Panel' })),
    );
    expect(rpc.openInPanel).toHaveBeenCalledWith({ itemId: 'plan1' });
    openMenu();
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  });
});
