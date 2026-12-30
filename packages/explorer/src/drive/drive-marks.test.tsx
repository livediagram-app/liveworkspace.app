import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Item } from '@liveworkspace/index-client';
import type {
  DriveConfigAnswer,
  DriveConnectionAnswer,
  DriveMarksAnswer,
} from '@liveworkspace/drive';
import { withDriveMarks } from './DriveMarks';
import { DriveReconnectBanner } from './DriveReconnectBanner';
import { DRIVE_MARKS_MIN_GAP_MS, useDriveMarks, type DriveMarksClient } from './useDriveMarks';

const CONFIG: DriveConfigAnswer = {
  enabled: true,
  connected: true,
  clientId: 'c',
};
const CONNECTION: DriveConnectionAnswer = {
  connected: true,
  included: true,
  reason: null,
  status: 'ok',
  rootFolderName: 'liveworkspace',
  connectedAt: 0,
  lastSyncedAt: 0,
  syncing: false,
  progress: null,
  items: 2,
  notices: [],
  pendingSwitchUntil: null,
};
const MARKS: DriveMarksAnswer = {
  marks: [
    { id: 'a', kind: 'item', state: 'synced', notice: null },
    { id: 'b', kind: 'item', state: 'syncing', notice: null },
    { id: 'c', kind: 'item', state: 'waiting', notice: 'unseen_folder' },
  ],
};

function fake(
  config: Partial<DriveConfigAnswer> = {},
  connection: DriveConnectionAnswer = CONNECTION,
) {
  return {
    config: vi.fn(async () => ({ ok: true as const, data: { ...CONFIG, ...config } })),
    marks: vi.fn(async () => ({ ok: true as const, data: MARKS })),
    connection: vi.fn(async () => ({ ok: true as const, data: connection })),
    check: vi.fn(async () => ({ ok: true as const, data: undefined as unknown })),
  } satisfies DriveMarksClient;
}

const host = (client: DriveMarksClient) => ({ client, workspaceOrigin: 'https://lw.test' });

afterEach(() => sessionStorage.clear());

describe('useDriveMarks', () => {
  it('asks for marks only once the config says the person is connected', async () => {
    const off = fake({ connected: false });
    renderHook(() => useDriveMarks(host(off)));
    await waitFor(() => expect(off.config).toHaveBeenCalledOnce());
    expect(off.marks).not.toHaveBeenCalled();
    expect(off.connection).not.toHaveBeenCalled();

    const disabled = fake({ enabled: false, connected: true });
    renderHook(() => useDriveMarks(host(disabled)));
    await waitFor(() => expect(disabled.config).toHaveBeenCalledOnce());
    expect(disabled.marks).not.toHaveBeenCalled();
  });

  it('asks nothing without a host (a guest)', () => {
    const { result } = renderHook(() => useDriveMarks(null));
    expect(result.current.byId.size).toBe(0);
  });

  it('reads the marks once per mount, and again on focus at most every 30 s', async () => {
    const client = fake();
    let now = 1_000_000;
    const { result } = renderHook(() => useDriveMarks(host(client), () => now));
    await waitFor(() => expect(result.current.byId.size).toBe(3));
    expect(client.marks).toHaveBeenCalledTimes(1);
    expect(client.config).toHaveBeenCalledTimes(1);

    now += DRIVE_MARKS_MIN_GAP_MS - 1;
    await act(async () => void window.dispatchEvent(new Event('focus')));
    expect(client.marks).toHaveBeenCalledTimes(1);

    now += 1;
    await act(async () => void window.dispatchEvent(new Event('focus')));
    await waitFor(() => expect(client.marks).toHaveBeenCalledTimes(2));
    // The config isn't asked again.
    expect(client.config).toHaveBeenCalledTimes(1);
  });

  it('asks the config again on focus after a failed read, rather than taking it as not connected', async () => {
    const client = fake();
    client.config.mockResolvedValueOnce({ ok: false } as never);
    let now = 1_000_000;
    const { result } = renderHook(() => useDriveMarks(host(client), () => now));
    await waitFor(() => expect(client.config).toHaveBeenCalledTimes(1));
    expect(client.marks).not.toHaveBeenCalled();
    now += DRIVE_MARKS_MIN_GAP_MS;
    await act(async () => void window.dispatchEvent(new Event('focus')));
    await waitFor(() => expect(result.current.byId.size).toBe(3));
    expect(client.config).toHaveBeenCalledTimes(2);
  });

  it('clears the marks once a read finds Drive disconnected elsewhere', async () => {
    const client = fake();
    let now = 1_000_000;
    const { result } = renderHook(() => useDriveMarks(host(client), () => now));
    await waitFor(() => expect(result.current.byId.size).toBe(3));
    client.connection.mockResolvedValue({
      ok: true as const,
      data: { ...CONNECTION, connected: false },
    });
    now += DRIVE_MARKS_MIN_GAP_MS;
    await act(async () => void window.dispatchEvent(new Event('focus')));
    await waitFor(() => expect(result.current.byId.size).toBe(0));
    // Not connected now: a later focus reads nothing.
    now += DRIVE_MARKS_MIN_GAP_MS;
    await act(async () => void window.dispatchEvent(new Event('focus')));
    expect(client.marks).toHaveBeenCalledTimes(2);
  });

  it('reads again just after the next pass is due while anything waits, and stops once all is synced', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    try {
      const client = fake();
      const start = Date.now();
      client.marks.mockResolvedValueOnce({
        ok: true as const,
        data: { ...MARKS, nextPassAt: start + 20_000, pending: [], pendingTotal: 0 },
      });
      const synced = {
        marks: [{ id: 'a', kind: 'item' as const, state: 'synced' as const, notice: null }],
      };
      client.marks.mockResolvedValue({ ok: true as const, data: synced });
      const { result } = renderHook(() => useDriveMarks(host(client)));
      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(result.current.nextPassAt).toBe(start + 20_000);
      expect(client.marks).toHaveBeenCalledTimes(1);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(20_000 + 4_000 - 1);
      });
      expect(client.marks).toHaveBeenCalledTimes(1);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1);
      });
      expect(client.marks).toHaveBeenCalledTimes(2);
      // All synced now: nothing more until a focus.
      await act(async () => {
        await vi.advanceTimersByTimeAsync(10 * 60_000);
      });
      expect(client.marks).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('reads every 5 s while a pass runs, and not while the tab is hidden', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    try {
      const client = fake();
      client.marks.mockResolvedValue({ ok: true as const, data: { ...MARKS, syncing: true } });
      renderHook(() => useDriveMarks(host(client)));
      await act(async () => {
        await vi.advanceTimersByTimeAsync(5_000);
      });
      expect(client.marks).toHaveBeenCalledTimes(2);
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
      await act(async () => void document.dispatchEvent(new Event('visibilitychange')));
      await act(async () => {
        await vi.advanceTimersByTimeAsync(60_000);
      });
      expect(client.marks).toHaveBeenCalledTimes(2);
      Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
      await act(async () => void document.dispatchEvent(new Event('visibilitychange')));
      await act(async () => {
        await vi.advanceTimersByTimeAsync(5_000);
      });
      expect(client.marks).toHaveBeenCalledTimes(3);
    } finally {
      vi.useRealTimers();
    }
  });

  it('Sync Now asks the service to pass, then reads', async () => {
    const client = fake();
    const { result } = renderHook(() => useDriveMarks(host(client)));
    await waitFor(() => expect(result.current.on).toBe(true));
    await act(async () => {
      await result.current.checkNow();
    });
    expect(client.check).toHaveBeenCalledOnce();
    expect(client.marks).toHaveBeenCalledTimes(2);
  });

  it('a change only the Explorer has seen brings a read once the service has had time to pass', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date', 'queueMicrotask'] });
    try {
      const client = fake();
      client.marks.mockResolvedValue({
        ok: true as const,
        data: {
          marks: [{ id: 'a', kind: 'item' as const, state: 'synced' as const, notice: null }],
        },
      });
      const { result } = renderHook(() => useDriveMarks(host(client)));
      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(client.marks).toHaveBeenCalledTimes(1);
      await act(async () => {
        result.current.seen.note({
          id: 'n',
          app: 'livediagram',
          name: 'N',
          change: 'new',
          updatedAt: 1,
        });
        await vi.advanceTimersByTimeAsync(40_000);
      });
      expect(client.marks).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('says when the connection needs reconnecting', async () => {
    const client = fake({}, { ...CONNECTION, status: 'needs_reconnect' });
    const { result } = renderHook(() => useDriveMarks(host(client)));
    await waitFor(() => expect(result.current.needsReconnect).toBe(true));
  });
});

describe('withDriveMarks', () => {
  const item = (id: string) => ({ id }) as Item;

  it('draws the cloud beside the time, and the unseen-folder mark beside the name instead', async () => {
    const client = fake();
    const { result } = renderHook(() => useDriveMarks(host(client)));
    await waitFor(() => expect(result.current.byId.size).toBe(3));
    const render2 = withDriveMarks(undefined, result.current)!;
    render(
      <div>
        <span data-testid="a-time">{render2(item('a'), 'time')}</span>
        <span data-testid="a-title">{render2(item('a'), 'title')}</span>
        <span data-testid="c-time">{render2(item('c'), 'time')}</span>
        <span data-testid="c-title">{render2(item('c'), 'title')}</span>
        <span data-testid="z-time">{render2(item('z'), 'time')}</span>
      </div>,
    );
    // The glyphs load from their own chunk as the first mark shows.
    await waitFor(() =>
      expect(
        screen.getByTestId('a-time').querySelector('[data-drive-mark="synced"]'),
      ).not.toBeNull(),
    );
    expect(screen.getByTestId('a-title').textContent).toBe('');
    expect(screen.getByTestId('c-time').querySelector('[data-drive-mark]')).toBeNull();
    await waitFor(() =>
      expect(screen.getByTestId('c-title').querySelector('[data-drive-notice]')).not.toBeNull(),
    );
    // An item the service doesn't mirror: nothing.
    expect(screen.getByTestId('z-time').innerHTML).toBe('');
  });

  it('leaves the host’s own marks as they are when there are no Drive marks', () => {
    const own = () => 'mine';
    expect(withDriveMarks(own, { on: false, byId: new Map() })).toBe(own);
  });

  it('marks a new own item waiting before the service knows it, and notes it for the sync icon', async () => {
    const client = fake();
    const { result } = renderHook(() => useDriveMarks(host(client)));
    await waitFor(() => expect(result.current.byId.size).toBe(3));
    const draw = withDriveMarks(undefined, result.current, 'user_me')!;
    const fresh = {
      ...item('new'),
      ownerId: 'user_me',
      teamId: null,
      trashedAt: null,
      title: 'Fresh',
      app: 'livediagram',
      updatedAt: 5,
    } as Item;
    const team = { ...fresh, id: 'team', teamId: 't1' } as Item;
    render(
      <div>
        <span data-testid="fresh">{draw(fresh, 'time')}</span>
        <span data-testid="team">{draw(team, 'time')}</span>
      </div>,
    );
    const mark = screen.getByTestId('fresh').querySelector('[data-drive-mark="waiting"]')!;
    expect(mark.getAttribute('aria-label')).toBe('Waiting to sync to Google Drive');
    // The ring turns slowly while it waits.
    expect(mark.querySelector('.lw-drive-ring')!.getAttribute('data-pace')).toBe('slow');
    expect(screen.getByTestId('team').innerHTML).toBe('');
    await waitFor(() => expect(result.current.seen.snapshot().map((s) => s.id)).toEqual(['new']));
  });
});

describe('DriveSyncMark', () => {
  const own = {
    id: 'a',
    ownerId: 'u',
    teamId: null,
    trashedAt: null,
    title: 'A',
    app: 'livediagram',
    updatedAt: 1,
  } as Item;
  const marksOf = (state: 'waiting' | 'syncing' | 'synced' | 'failed') => ({
    on: true,
    byId: new Map([['a', { id: 'a', kind: 'item' as const, state, notice: null, uploadedAt: 1 }]]),
  });

  it('turns the ring quickly while syncing, then draws the check in once as it settles', () => {
    const view = (state: 'waiting' | 'syncing' | 'synced' | 'failed') => (
      <span>{withDriveMarks(undefined, marksOf(state), 'u')!(own, 'time')}</span>
    );
    const { container, rerender } = render(view('syncing'));
    const ring = container.querySelector('[data-drive-mark="syncing"] .lw-drive-ring')!;
    expect(ring.getAttribute('data-pace')).toBe('quick');
    expect(container.querySelector('[data-drive-mark]')!.getAttribute('aria-label')).toBe(
      'Syncing to Google Drive…',
    );
    rerender(view('synced'));
    expect(container.querySelector('[data-drive-mark="synced"] .lw-drive-check-in')).not.toBeNull();
    // Synced from the start: the check is simply there.
    const still = render(view('synced'));
    expect(still.container.querySelector('.lw-drive-check-in')).toBeNull();
    // A failure after a sync draws no check.
    rerender(view('failed'));
    expect(container.querySelector('[data-drive-mark="failed"]')!.getAttribute('aria-label')).toBe(
      'Couldn’t sync to Google Drive. Trying again automatically.',
    );
  });
});

describe('DriveReconnectBanner', () => {
  it('offers Reconnect and closes for the session', async () => {
    render(<DriveReconnectBanner workspaceOrigin="https://lw.test" />);
    expect(await screen.findByText('Google Drive sync is paused.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Reconnect' })).toBeTruthy();
    act(() => screen.getByRole('button', { name: 'Dismiss' }).click());
    expect(screen.queryByText('Google Drive sync is paused.')).toBeNull();
    expect(sessionStorage.getItem('liveworkspace:drive-reconnect-banner-dismissed')).toBe('1');
  });
});
