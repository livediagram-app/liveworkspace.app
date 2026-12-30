import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DriveSyncProvider, LazyDriveSyncButton, LazyDriveSyncPill } from './drive-context';
import {
  DriveSyncButton,
  notSyncingWords,
  panelHeading,
  syncWords,
  whenWords,
} from './DriveSyncButton';
import { DriveSyncPill } from './DriveSyncPill';
import { DRIVE_OFF } from './sync-state';
import { MY_WORK, stateOf, type SpaceOver } from './test-support';
import type { ExplorerView } from '../views';
import type { DriveTimes } from './sync-summary';
import { DriveSeen, type DriveMarks } from './useDriveMarks';

// The page the icon and the pill stand on: whose it is, what it shows, and where they go.
const page = vi.hoisted(() => ({
  navigate: vi.fn(),
  view: { kind: 'home' } as unknown,
}));
vi.mock('../explorer/context', async (original) => ({
  ...(await original<object>()),
  useExplorer: () => ({ viewerId: 'user_me', ...page }),
  useOptionalExplorer: () => ({ viewerId: 'user_me', ...page }),
}));
vi.mock('../teams/context', async (original) => ({
  ...(await original<object>()),
  useTeams: () => ({ teams: [{ id: 't1', name: 'Design' }] }),
}));
const showing = (view: ExplorerView) => void (page.view = view);

const marksOf = (...spaces: SpaceOver[]): DriveMarks => ({
  ...stateOf(...spaces),
  seen: new DriveSeen(),
  checkNow: vi.fn(async () => {}),
  reread: vi.fn(async () => {}),
});
/** My Work's sync alone, which last ran long ago. */
const marks = (run: NonNullable<SpaceOver['run']> = {}, items: SpaceOver['marks'] = []) =>
  marksOf({ run: { lastSyncedAt: 0, ...run }, marks: items });

const host = { client: {} as never, workspaceOrigin: 'https://lw.test' };
const CARD = [{ kind: 'people', at: 'drive' }];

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
  page.navigate.mockClear();
  showing({ kind: 'home' });
});

function renderIcon(m: DriveMarks) {
  render(
    <DriveSyncProvider host={host} marks={m}>
      <DriveSyncButton className="bar-chrome" />
    </DriveSyncProvider>,
  );
}

const icon = () => screen.getByRole('button', { name: /^Google Drive:/ });

async function openPanel(name: string) {
  fireEvent.click(icon());
  return screen.findByRole('dialog', { name });
}

describe('DriveSyncButton', () => {
  it('shows nothing with no sync, no host, or only spaces the person doesn’t run', () => {
    const nothing = (m: DriveMarks, h: typeof host | null = host) => {
      const { container, unmount } = render(
        <DriveSyncProvider host={h} marks={m}>
          <DriveSyncButton className="c" />
          <LazyDriveSyncButton className="c" />
          <DriveSyncPill space="t1" />
          <LazyDriveSyncPill space="t1" />
        </DriveSyncProvider>,
      );
      expect(container.innerHTML).toBe('');
      unmount();
    };
    nothing({ ...marks(), ...DRIVE_OFF });
    nothing(marks(), null);
    // A member of a synced space: no icon (its pill is another space's here).
    nothing(marksOf({ space: 't2', run: null }));
  });

  it('loads from its own chunk once Drive is connected, in the bar’s chrome', async () => {
    render(
      <DriveSyncProvider host={host} marks={marks()}>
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
    renderIcon(m);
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
    m.seen.note({
      id: 'n',
      app: 'livediagram',
      name: 'Fresh',
      change: 'new',
      space: MY_WORK,
      updatedAt: 1,
    });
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
      marks(
        {
          pending: [{ id: 'a', app: 'livediagram', name: 'Flow', change: 'saved' }],
          pendingTotal: 1,
        },
        [{ id: 'a', kind: 'item', state: 'failed' }],
      ),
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

  it('needing reconnecting, says so in red, holds Sync Now, and opens the space’s card', async () => {
    screenIs(true);
    renderIcon(marks({ status: 'needs_reconnect', reason: 'revoked' }));
    expect(icon().getAttribute('aria-label')).toBe(
      'Google Drive: Google Drive needs reconnecting. Reconnect in Google Drive Settings',
    );
    await openPanel('Google Drive needs reconnecting');
    // Sync Now is off, and the line saying why is its description.
    const syncNow = screen.getByRole<HTMLButtonElement>('button', { name: 'Sync Now' });
    expect(syncNow.disabled).toBe(true);
    const reason = document.getElementById(syncNow.getAttribute('aria-describedby')!)!;
    expect(reason.textContent).toBe(
      'Nothing in \u2068My Work\u2069 is syncing until Google Drive is reconnected.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Google Drive Settings' }));
    expect(page.navigate.mock.lastCall).toEqual(CARD);
    // The page moves on, so the popover goes.
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('with one space in trouble and another syncing, names the one and still syncs the other', async () => {
    screenIs(true);
    showing({ kind: 'dashboard' });
    renderIcon(marksOf({ run: { lastSyncedAt: 0 } }, { space: 't1', run: { reason: 'plan' } }));
    const panel = await openPanel('Google Drive sync is paused');
    expect(panel.textContent).toContain(
      'Nothing in \u2068Design\u2069 is syncing until it’s on Pro. Nothing in Drive is deleted.',
    );
    const syncNow = screen.getByRole<HTMLButtonElement>('button', { name: 'Sync Now' });
    expect(syncNow.disabled).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Google Drive Settings' }));
    // The one that needs an admin, not the one on screen.
    expect(page.navigate).toHaveBeenLastCalledWith({
      kind: 'team',
      id: 't1',
      tab: 'people',
      at: 'drive',
    });
  });

  it('is the plain cloud, not red, while an admin has paused it', async () => {
    screenIs(true);
    renderIcon(marks({ reason: 'admin' }));
    expect(icon().getAttribute('data-drive-sync')).toBe('paused');
    expect(icon().querySelector('.text-red-600')).toBeNull();
    expect(icon().querySelectorAll('path')).toHaveLength(1);
    const panel = await openPanel('Google Drive sync is paused');
    expect(panel.textContent).toContain('is syncing until an admin resumes it.');
    expect(panel.textContent).not.toContain('Everything is synced.');
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Sync Now' }).disabled).toBe(true);
  });

  it.each([
    [{ kind: 'team', id: 't1', folderId: 'f' }, 't1'],
    [{ kind: 'gallery', team: 't1' }, 't1'],
    [{ kind: 'folder', id: 'f' }, null],
    [{ kind: 'offline' }, null],
    [{ kind: 'team', id: 't9' }, null],
  ] as [ExplorerView, string | null][])(
    'Google Drive Settings opens the card of the space on screen (%j), else the first',
    async (view, team) => {
      screenIs(true);
      showing(view);
      renderIcon(marksOf({}, { space: 't1' }));
      await openPanel('Google Drive');
      fireEvent.click(screen.getByRole('button', { name: 'Google Drive Settings' }));
      expect(page.navigate).toHaveBeenLastCalledWith(
        team ? { kind: 'team', id: team, tab: 'people', at: 'drive' } : CARD[0],
      );
    },
  );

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
    expect(panelHeading('paused', 'Google Drive sync is paused', 1)).toBe(
      'Google Drive sync is paused',
    );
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
  const t = (over: Partial<DriveTimes> = {}): DriveTimes => ({
    syncing: false,
    nextPassAt: null,
    lastSyncedAt: null,
    ...over,
  });

  it('words each phase', () => {
    expect(syncWords('attention', 'revoked', t(), 0, 1).title).toBe(
      'Google Drive needs reconnecting',
    );
    expect(syncWords('attention', 'error', t(), 0, 1).title).toBe('Can’t reach Google Drive');
    expect(syncWords('attention', null, t(), 0, 1).title).toBe('Some changes couldn’t sync');
    expect(syncWords('attention', 'plan', t(), 0, 1).detail).toBe('The space needs Pro to sync');
    expect(syncWords('paused', null, t(), 0, 1).detail).toBe('Resume in Google Drive Settings');
    expect(syncWords('syncing', null, t(), 0, 1).detail).toBe('Google Drive');
    expect(syncWords('waiting', null, t(), 1, 1).detail).toBe('1 change');
    expect(syncWords('synced', null, t(), 0, 1).detail).toBe('Up to date');
    expect(syncWords('synced', null, t({ lastSyncedAt: 0 }), 0, 120_000).detail).toBe(
      'Last synced 2 min ago',
    );
  });

  it('says why a space isn’t syncing only for what an admin can right', () => {
    expect(notSyncingWords('admin_left', 'Design')).toBe(
      'Nothing in \u2068Design\u2069 is syncing: whoever connected it is no longer an admin.',
    );
    expect(notSyncingWords('error', 'Design')).toBeNull();
    expect(notSyncingWords('failed', 'Design')).toBeNull();
  });

  it('says when the next sync runs, or the last', () => {
    expect(whenWords(t({ syncing: true }), 1)).toBe('Syncing now');
    expect(whenWords(t({ nextPassAt: 3_000 }), 1_000)).toBe('Next sync in about 5 sec');
    expect(whenWords(t({ nextPassAt: 1_000 + 4 * 60_000 }), 1_000)).toBe(
      'Next sync in about 4 min',
    );
    expect(whenWords(t({ lastSyncedAt: 0 }), 60_000)).toBe('Last synced 1 min ago');
    expect(whenWords(t(), 1)).toBeNull();
  });
});

describe('DriveSyncPill', () => {
  const pillOf = async (space: string, m: DriveMarks) => {
    render(
      <DriveSyncProvider host={host} marks={m}>
        <LazyDriveSyncPill space={space} />
      </DriveSyncProvider>,
    );
    return screen.findByRole('button', { name: /: Google Drive$/ });
  };
  const describedAs = (el: HTMLElement) =>
    document.getElementById(el.getAttribute('aria-describedby')!)?.textContent;

  it('tells a member whose Drive it is, and opens the space’s card', async () => {
    const pill = await pillOf(
      't1',
      marksOf({ space: 't1', run: null, connectedBy: { name: 'Ada Lovelace', you: false } }),
    );
    expect(pill.textContent).toBe('Sync Enabled');
    expect(pill.querySelectorAll('svg path')).toHaveLength(6);
    expect(describedAs(pill)).toBe(
      'Files here are copied to \u2068Ada Lovelace\u2069’s Google Drive',
    );
    fireEvent.click(pill);
    expect(page.navigate).toHaveBeenLastCalledWith({
      kind: 'team',
      id: 't1',
      tab: 'people',
      at: 'drive',
    });
  });

  it('says Sync Paused, and your Google Drive on your own', async () => {
    const pill = await pillOf(MY_WORK, marks({ reason: 'plan' }));
    expect(pill.textContent).toBe('Sync Paused');
    expect(describedAs(pill)).toBe('Files here were copied to your Google Drive');
    fireEvent.click(pill);
    expect(page.navigate.mock.lastCall).toEqual(CARD);
  });
});

describe('DriveSeen', () => {
  it('keeps one entry per item, drops what the service caught up with, and tells once per batch', async () => {
    const seen = new DriveSeen();
    const told = vi.fn();
    seen.subscribe(told);
    seen.note(
      { id: 'a', app: 'livediagram', name: 'A', change: 'new', space: MY_WORK, updatedAt: 1 },
      10,
    );
    seen.note(
      { id: 'b', app: 'livediagram', name: 'B', change: 'new', space: MY_WORK, updatedAt: 1 },
      10,
    );
    // The same item at the same save: nothing new.
    seen.note(
      { id: 'a', app: 'livediagram', name: 'A', change: 'new', space: MY_WORK, updatedAt: 1 },
      20,
    );
    await Promise.resolve();
    expect(told).toHaveBeenCalledOnce();
    expect(seen.snapshot().map((s) => [s.id, s.seenAt])).toEqual([
      ['a', 10],
      ['b', 10],
    ]);
    seen.prune(stateOf({ marks: [{ id: 'a', kind: 'item', state: 'synced', uploadedAt: 1 }] }));
    expect(seen.snapshot().map((s) => s.id)).toEqual(['b']);
    seen.clear();
    expect(seen.snapshot()).toEqual([]);
  });
});
