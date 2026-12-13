import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DriveSyncProvider, openCloudSyncByAddress } from './drive-context';
import { DriveSyncFoot, syncWords, whenWords } from './DriveSyncFoot';
import { DriveSyncPill, SYNC_PILL_NAME } from './DriveSyncPill';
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

function renderFoot(m: DriveMarks, openCloudSync = vi.fn()) {
  render(
    <DriveSyncProvider host={host(openCloudSync)} marks={m}>
      <DriveSyncFoot />
      <DriveSyncPill />
    </DriveSyncProvider>,
  );
  return openCloudSync;
}

const row = () => screen.getByRole('button', { name: /^Google Drive:/ });

describe('DriveSyncFoot', () => {
  it('shows nothing, and no pill, while Drive isn’t connected', () => {
    render(
      <DriveSyncProvider host={host()} marks={marks({ on: false })}>
        <DriveSyncFoot />
        <DriveSyncPill />
      </DriveSyncProvider>,
    );
    expect(document.querySelector('[data-drive-sync-foot]')).toBeNull();
    expect(document.querySelector('[data-drive-sync-pill]')).toBeNull();
    render(
      <DriveSyncProvider host={null} marks={marks()}>
        <DriveSyncFoot />
      </DriveSyncProvider>,
    );
    expect(document.querySelector('[data-drive-sync-foot]')).toBeNull();
  });

  it('says synced quietly when nothing is on its way', () => {
    renderFoot(marks());
    expect(row().getAttribute('aria-label')).toMatch(/^Google Drive: Synced to Google Drive\./);
    expect(
      document.querySelector('[data-drive-sync-foot]')!.getAttribute('data-drive-sync-foot'),
    ).toBe('synced');
    expect(row().querySelector('[data-pace]')).toBeNull();
  });

  it('turns while changes wait, and opens a panel listing them with what changed', async () => {
    const m = marks({
      pending: [
        { id: 'a', app: 'livediagram', name: 'Flow', change: 'saved' },
        { id: 'b', app: 'liveplanner', name: 'Plan', change: 'trashed' },
      ],
      pendingTotal: 2,
      nextPassAt: Date.now() + 20_000,
    });
    const openCloudSync = renderFoot(m);
    expect(row().getAttribute('aria-label')).toBe('Google Drive: Waiting to sync. 2 changes');
    expect(row().querySelector('[data-pace="slow"]')).not.toBeNull();
    expect(row().getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(row());
    const panel = await screen.findByRole('region', { name: 'Waiting for Google Drive' });
    expect(row().getAttribute('aria-expanded')).toBe('true');
    expect(row().getAttribute('aria-controls')).toBe(panel.id);
    expect(panel.textContent).toContain('Flow');
    expect(panel.textContent).toContain('Saved');
    expect(panel.textContent).toContain('In the Trash');
    expect(panel.textContent).toMatch(/Next sync in about 20 sec/);
    fireEvent.click(screen.getByRole('button', { name: 'Sync Now' }));
    await waitFor(() => expect(m.checkNow).toHaveBeenCalledOnce());
    fireEvent.click(screen.getByRole('button', { name: 'Cloud Sync Settings' }));
    expect(openCloudSync).toHaveBeenCalledOnce();
    // Escape closes the panel alone, focus back on the row.
    fireEvent.keyDown(panel, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('region')).toBeNull());
    expect(document.activeElement).toBe(row());
  });

  it('adds what the Explorer saw on its way, and says syncing while a pass runs', async () => {
    const m = marks({ syncing: true });
    m.seen.note({ id: 'n', app: 'livediagram', name: 'Fresh', change: 'new', updatedAt: 1 });
    renderFoot(m);
    await waitFor(() =>
      expect(row().getAttribute('aria-label')).toBe('Google Drive: Syncing…. 1 change'),
    );
    expect(row().querySelector('[data-pace="quick"]')).not.toBeNull();
    fireEvent.click(row());
    const panel = await screen.findByRole('region');
    expect(panel.textContent).toContain('Fresh');
    expect(panel.textContent).toContain('New');
    expect(panel.textContent).toContain('Syncing now');
  });

  it('warns when an item failed, listing it first', async () => {
    renderFoot(
      marks({
        byId: new Map([['a', { id: 'a', kind: 'item', state: 'failed', notice: null }]]),
        pending: [{ id: 'a', app: 'livediagram', name: 'Flow', change: 'saved' }],
        pendingTotal: 1,
      }),
    );
    expect(row().getAttribute('aria-label')).toBe(
      'Google Drive: Some changes couldn’t sync. Trying again automatically',
    );
    fireEvent.click(row());
    expect((await screen.findByRole('region')).textContent).toContain('Couldn’t sync');
  });

  it('says everything is synced in an empty panel, and closes on a press outside', async () => {
    renderFoot(marks());
    fireEvent.click(row());
    expect((await screen.findByRole('region')).textContent).toContain('Everything is synced.');
    act(() => {
      document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    });
    await waitFor(() => expect(screen.queryByRole('region')).toBeNull());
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
    const openCloudSync = renderFoot(marks());
    const pill = screen.getByRole('button', { name: SYNC_PILL_NAME });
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
