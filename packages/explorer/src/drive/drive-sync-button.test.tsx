import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DriveSyncProvider, LazyDriveSyncButton } from './drive-context';
import { cloudSyncOpener, openCloudSyncByAddress } from './open-cloud-sync';
import {
  DriveSyncButton,
  panelHeading,
  SYNC_NOW_OFF,
  syncWords,
  whenWords,
} from './DriveSyncButton';
import { DriveSyncPill, syncPillName } from './DriveSyncPill';
import { DRIVE_OFF, type DriveSyncState } from './sync-state';
import { DriveSeen, type DriveMarks } from './useDriveMarks';

const marks = (over: Partial<DriveSyncState> = {}): DriveMarks => ({
  ...DRIVE_OFF,
  on: true,
  status: 'ok',
  lastSyncedAt: 0,
  ...over,
  seen: new DriveSeen(),
  checkNow: vi.fn(async () => {}),
});

const host = (openCloudSync = vi.fn()) => ({
  client: {} as never,
  workspaceOrigin: 'https://lw.test',
  openCloudSync,
});

// The popover from `sm` up, the sheet below it.
const realMatchMedia = window.matchMedia;
function screenIs(wide: boolean) {
  window.matchMedia = vi.fn(
    (query: string) =>
      ({
        media: query,
        matches: wide,
        addEventListener: () => {},
        removeEventListener: () => {},
      }) as unknown as MediaQueryList,
  );
}
afterEach(() => {
  window.matchMedia = realMatchMedia;
});

function renderIcon(m: DriveMarks, openCloudSync = vi.fn()) {
  render(
    <DriveSyncProvider host={host(openCloudSync)} marks={m}>
      <DriveSyncButton className="bar-chrome" />
      <DriveSyncPill />
    </DriveSyncProvider>,
  );
  return openCloudSync;
}

const icon = () => screen.getByRole('button', { name: /^Google Drive:/ });

async function openPanel(name: string) {
  fireEvent.click(icon());
  return screen.findByRole('dialog', { name });
}

describe('DriveSyncButton', () => {
  it('shows nothing, and no pill, while Drive isn’t connected', () => {
    render(
      <DriveSyncProvider host={host()} marks={marks({ on: false })}>
        <DriveSyncButton className="c" />
        <LazyDriveSyncButton className="c" />
        <DriveSyncPill />
      </DriveSyncProvider>,
    );
    expect(document.querySelector('[data-drive-sync]')).toBeNull();
    expect(document.querySelector('[data-drive-sync-pill]')).toBeNull();
    render(
      <DriveSyncProvider host={null} marks={marks()}>
        <DriveSyncButton className="c" />
      </DriveSyncProvider>,
    );
    expect(document.querySelector('[data-drive-sync]')).toBeNull();
  });

  it('loads from its own chunk once Drive is connected, in the bar’s chrome', async () => {
    render(
      <DriveSyncProvider host={host()} marks={marks()}>
        <LazyDriveSyncButton className="bar-chrome" />
      </DriveSyncProvider>,
    );
    const button = await screen.findByRole('button', { name: /^Google Drive:/ });
    expect(button.className).toBe('bar-chrome');
  });

  it('says synced quietly when nothing is on its way: the check, no ring, no red', () => {
    renderIcon(marks());
    expect(icon().getAttribute('aria-label')).toMatch(/^Google Drive: Synced to Google Drive\./);
    expect(icon().getAttribute('data-drive-sync')).toBe('synced');
    expect(icon().className).toBe('bar-chrome');
    expect(icon().getAttribute('aria-haspopup')).toBe('dialog');
    expect(icon().querySelector('[data-pace]')).toBeNull();
    expect(icon().querySelector('.text-red-600')).toBeNull();
  });

  it('turns slowly while changes wait, and opens a popover listing them with what changed', async () => {
    screenIs(true);
    const m = marks({
      pending: [
        { id: 'a', app: 'livediagram', name: 'Flow', change: 'saved' },
        { id: 'b', app: 'liveplanner', name: 'Plan', change: 'trashed' },
      ],
      pendingTotal: 2,
      nextPassAt: Date.now() + 20_000,
    });
    const openCloudSync = renderIcon(m);
    expect(icon().getAttribute('aria-label')).toBe('Google Drive: Waiting to sync. 2 changes');
    expect(icon().getAttribute('data-drive-sync')).toBe('waiting');
    expect(icon().querySelector('[data-pace="slow"]')).not.toBeNull();
    expect(icon().getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(icon());
    const panel = await screen.findByRole('dialog', { name: 'Waiting for Google Drive' });
    expect(panel.hasAttribute('data-responsive-popover')).toBe(true);
    expect(icon().getAttribute('aria-expanded')).toBe('true');
    expect(panel.textContent).toContain('Flow');
    expect(panel.textContent).toContain('Saved');
    expect(panel.textContent).toContain('In the Trash');
    expect(panel.textContent).toMatch(/Next sync in about 20 sec/);
    fireEvent.click(screen.getByRole('button', { name: 'Sync Now' }));
    await waitFor(() => expect(m.checkNow).toHaveBeenCalledOnce());
    fireEvent.click(screen.getByRole('button', { name: 'Cloud Sync Settings' }));
    expect(openCloudSync).toHaveBeenCalledOnce();
    // Escape closes it, focus back on the icon.
    fireEvent.keyDown(panel, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(document.activeElement).toBe(icon());
    expect(icon().getAttribute('aria-expanded')).toBe('false');
  });

  it('pressed again, closes its popover', async () => {
    screenIs(true);
    renderIcon(marks());
    fireEvent.click(icon());
    await screen.findByRole('dialog', { name: 'Google Drive' });
    fireEvent.click(icon());
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('adds what the Explorer saw on its way, and turns calmly while a pass runs', async () => {
    screenIs(true);
    const m = marks({ syncing: true });
    m.seen.note({ id: 'n', app: 'livediagram', name: 'Fresh', change: 'new', updatedAt: 1 });
    renderIcon(m);
    await waitFor(() =>
      expect(icon().getAttribute('aria-label')).toBe('Google Drive: Syncing… 1 change'),
    );
    // The bar's ring is slow in every phase; the arc alone tells syncing from waiting.
    expect(icon().querySelector('[data-pace="slow"]')).not.toBeNull();
    expect(icon().querySelector('[stroke-dasharray="72 100"]')).not.toBeNull();
    fireEvent.click(icon());
    const panel = await screen.findByRole('dialog');
    expect(panel.textContent).toContain('Fresh');
    expect(panel.textContent).toContain('New');
    expect(panel.textContent).toContain('Syncing now');
  });

  it('goes red when an item failed, listing it first', async () => {
    screenIs(true);
    renderIcon(
      marks({
        byId: new Map([['a', { id: 'a', kind: 'item', state: 'failed', notice: null }]]),
        pending: [{ id: 'a', app: 'livediagram', name: 'Flow', change: 'saved' }],
        pendingTotal: 1,
      }),
    );
    expect(icon().getAttribute('aria-label')).toBe(
      'Google Drive: Some changes couldn’t sync. Trying again automatically',
    );
    expect(icon().getAttribute('data-drive-sync')).toBe('attention');
    expect(icon().querySelector('.text-red-600')).not.toBeNull();
    fireEvent.click(icon());
    // The heading says the cause, in the hover card's words, over the list.
    const panel = await screen.findByRole('dialog', { name: 'Some changes couldn’t sync' });
    expect(panel.textContent).toContain('Couldn’t sync');
    expect(panel.querySelector('[data-drive-sync-reason]')).toBeNull();
  });

  it('needing reconnecting, says so in red and holds Sync Now', async () => {
    screenIs(true);
    const openCloudSync = renderIcon(marks({ needsReconnect: true }));
    expect(icon().getAttribute('aria-label')).toBe(
      'Google Drive: Google Drive needs reconnecting. Reconnect in Cloud Sync',
    );
    fireEvent.click(icon());
    await screen.findByRole('dialog', { name: 'Google Drive needs reconnecting' });
    // Sync Now is off, and the line saying why is its description, with the way to reconnect.
    const syncNow = screen.getByRole<HTMLButtonElement>('button', { name: 'Sync Now' });
    expect(syncNow.disabled).toBe(true);
    const reason = document.getElementById(syncNow.getAttribute('aria-describedby')!)!;
    expect(reason.textContent).toBe(`${SYNC_NOW_OFF} Reconnect`);
    fireEvent.click(within(reason).getByRole('button', { name: 'Reconnect' }));
    expect(openCloudSync).toHaveBeenCalledOnce();
  });

  it('a pass that failed heads the popover with the cause and says it tries again', async () => {
    screenIs(true);
    renderIcon(marks({ status: 'error' }));
    const panel = await openPanel('Can’t reach Google Drive');
    expect(panel.textContent).toContain('Trying again automatically');
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Sync Now' }).disabled).toBe(
      false,
    );
    expect(screen.getByRole('button', { name: 'Sync Now' }).hasAttribute('aria-describedby')).toBe(
      false,
    );
  });

  it('heads the popover by the phase', () => {
    expect(panelHeading('attention', 'Some changes couldn’t sync', 2)).toBe(
      'Some changes couldn’t sync',
    );
    expect(panelHeading('waiting', 'Waiting to sync', 2)).toBe('Waiting for Google Drive');
    expect(panelHeading('syncing', 'Syncing…', 1)).toBe('Waiting for Google Drive');
    expect(panelHeading('synced', 'Synced to Google Drive', 0)).toBe('Google Drive');
  });

  it('says everything is synced in an empty popover, and closes on a press outside', async () => {
    screenIs(true);
    renderIcon(marks());
    fireEvent.click(icon());
    expect((await screen.findByRole('dialog')).textContent).toContain('Everything is synced.');
    act(() => {
      document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('on a phone, opens the same content as a sheet', async () => {
    screenIs(false);
    renderIcon(
      marks({
        pending: [{ id: 'a', app: 'livediagram', name: 'Flow', change: 'new' }],
        pendingTotal: 1,
      }),
    );
    fireEvent.click(icon());
    const sheet = await screen.findByRole('dialog', { name: 'Waiting for Google Drive' });
    expect(sheet.hasAttribute('data-responsive-popover')).toBe(false);
    expect(sheet.textContent).toContain('Flow');
    expect(await screen.findByRole('button', { name: 'Sync Now' })).toBeTruthy();
  });
});

describe('syncWords and whenWords', () => {
  const s = (over: Partial<DriveSyncState> = {}) => ({ ...DRIVE_OFF, on: true, ...over });

  it('words each phase', () => {
    expect(syncWords('attention', s({ needsReconnect: true }), 0, 1)).toEqual({
      title: 'Google Drive needs reconnecting',
      detail: 'Reconnect in Cloud Sync',
    });
    expect(syncWords('attention', s({ status: 'error' }), 0, 1).title).toBe(
      'Can’t reach Google Drive',
    );
    expect(syncWords('syncing', s(), 0, 1).detail).toBe('Google Drive');
    expect(syncWords('waiting', s(), 1, 1).detail).toBe('1 change');
    expect(syncWords('synced', s(), 0, 1).detail).toBe('Up to date');
    expect(syncWords('synced', s({ lastSyncedAt: 0 }), 0, 120_000).detail).toBe(
      'Last synced 2 min ago',
    );
  });

  it('says when the next sync runs, or the last', () => {
    expect(whenWords(s({ syncing: true }), 1)).toBe('Syncing now');
    expect(whenWords(s({ nextPassAt: 3_000 }), 1_000)).toBe('Next sync in about 5 sec');
    expect(whenWords(s({ nextPassAt: 1_000 + 4 * 60_000 }), 1_000)).toBe(
      'Next sync in about 4 min',
    );
    expect(whenWords(s({ lastSyncedAt: 0 }), 60_000)).toBe('Last synced 1 min ago');
    expect(whenWords(s(), 1)).toBeNull();
  });
});

describe('DriveSyncPill', () => {
  it('opens Cloud Sync, named for what it is', () => {
    const openCloudSync = renderIcon(marks());
    const pill = screen.getByRole('button', { name: syncPillName(false) });
    expect(pill.textContent).toBe('Sync Enabled');
    expect(pill.querySelectorAll('svg path')).toHaveLength(6);
    fireEvent.click(pill);
    expect(openCloudSync).toHaveBeenCalledOnce();
  });
});

describe('DriveSeen', () => {
  it('keeps one entry per item, drops what the service caught up with, and tells once per batch', async () => {
    const seen = new DriveSeen();
    const told = vi.fn();
    seen.subscribe(told);
    seen.note({ id: 'a', app: 'livediagram', name: 'A', change: 'new', updatedAt: 1 }, 10);
    seen.note({ id: 'b', app: 'livediagram', name: 'B', change: 'new', updatedAt: 1 }, 10);
    // The same item at the same save: nothing new.
    seen.note({ id: 'a', app: 'livediagram', name: 'A', change: 'new', updatedAt: 1 }, 20);
    await Promise.resolve();
    expect(told).toHaveBeenCalledOnce();
    expect(seen.snapshot().map((s) => [s.id, s.seenAt])).toEqual([
      ['a', 10],
      ['b', 10],
    ]);
    seen.prune({
      ...DRIVE_OFF,
      on: true,
      byId: new Map([
        ['a', { id: 'a', kind: 'item', state: 'synced', notice: null, uploadedAt: 1 }],
      ]),
    });
    expect(seen.snapshot().map((s) => s.id)).toEqual(['b']);
    seen.clear();
    expect(seen.snapshot()).toEqual([]);
  });
});

describe('openCloudSyncByAddress', () => {
  it('stands in only for a host with no way of its own', () => {
    const own = vi.fn();
    expect(cloudSyncOpener(own)).toBe(own);
    expect(cloudSyncOpener(undefined)).toBe(openCloudSyncByAddress);
  });

  it('goes to this page with Settings named on Cloud Sync', () => {
    const assign = vi.fn();
    const original = window.location;
    Object.defineProperty(window, 'location', {
      value: { href: 'https://lw.test/explorer?x=1', assign },
      configurable: true,
    });
    try {
      openCloudSyncByAddress();
    } finally {
      Object.defineProperty(window, 'location', { value: original, configurable: true });
    }
    expect(assign).toHaveBeenCalledWith(
      'https://lw.test/explorer?x=1&settings=profile&section=cloud-sync',
    );
  });
});
