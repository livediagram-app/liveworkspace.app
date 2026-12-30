import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Item } from '@liveworkspace/index-client';
import type { DriveConfigAnswer, DriveMarksAnswer, DriveSpaceSync } from '@liveworkspace/drive';
import { withDriveMarks } from './DriveMarks';
import { DriveReconnectBanner } from './DriveReconnectBanner';
import { DRIVE_MARKS_MIN_GAP_MS, useDriveMarks, type DriveMarksClient } from './useDriveMarks';
import { MY_WORK, stateOf } from './test-support';

const navigate = vi.hoisted(() => vi.fn());
vi.mock('../explorer/context', async (original) => ({
  ...(await original<object>()),
  useExplorer: () => ({ viewerId: 'user_me', navigate }),
}));

const CONFIG: DriveConfigAnswer = {
  enabled: true,
  connected: true,
  clientId: 'c',
};
const RUN: NonNullable<DriveSpaceSync['admin']> = {
  status: 'ok',
  reason: null,
  marks: [
    { id: 'a', kind: 'item', state: 'synced' },
    { id: 'b', kind: 'item', state: 'syncing' },
    { id: 'c', kind: 'item', state: 'waiting' },
  ],
  syncing: false,
  nextPassAt: null,
  lastSyncedAt: null,
  pending: [],
  pendingTotal: 0,
};
const answer = (over: Partial<typeof RUN> = {}): DriveMarksAnswer => ({
  spaces: [
    {
      space: MY_WORK,
      connectedBy: { name: 'Sam', you: true },
      paused: false,
      admin: { ...RUN, ...over },
    },
  ],
});
const SYNCED = answer({ marks: [{ id: 'a', kind: 'item', state: 'synced' }] });

function fake(config: Partial<DriveConfigAnswer> = {}) {
  return {
    config: vi.fn(async () => ({ ok: true as const, data: { ...CONFIG, ...config } })),
    marks: vi.fn(async () => ({ ok: true as const, data: answer() })),
  } satisfies DriveMarksClient;
}

/** How many marks the state holds for My Work. */
const held = (sync: ReturnType<typeof useDriveMarks>) =>
  sync.spaces.get(MY_WORK)?.run?.byId.size ?? 0;

const host = (client: DriveMarksClient) => ({ client, workspaceOrigin: 'https://lw.test' });

afterEach(() => sessionStorage.clear());

describe('useDriveMarks', () => {
  it('asks for marks only once the config says a space of theirs has a sync', async () => {
    const off = fake({ connected: false });
    renderHook(() => useDriveMarks(host(off)));
    await waitFor(() => expect(off.config).toHaveBeenCalledOnce());
    expect(off.marks).not.toHaveBeenCalled();

    const disabled = fake({ enabled: false, connected: true });
    renderHook(() => useDriveMarks(host(disabled)));
    await waitFor(() => expect(disabled.config).toHaveBeenCalledOnce());
    expect(disabled.marks).not.toHaveBeenCalled();
  });

  it('asks nothing without a host (a guest)', () => {
    const { result } = renderHook(() => useDriveMarks(null));
    expect(held(result.current)).toBe(0);
  });

  it('reads the marks once per mount, and again on focus at most every 30 s', async () => {
    const client = fake();
    let now = 1_000_000;
    const { result } = renderHook(() => useDriveMarks(host(client), () => now));
    await waitFor(() => expect(held(result.current)).toBe(3));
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
    await waitFor(() => expect(held(result.current)).toBe(3));
    expect(client.config).toHaveBeenCalledTimes(2);
  });

  it('clears the marks once a read finds Drive disconnected elsewhere', async () => {
    const client = fake();
    let now = 1_000_000;
    const { result } = renderHook(() => useDriveMarks(host(client), () => now));
    await waitFor(() => expect(held(result.current)).toBe(3));
    client.marks.mockResolvedValue({ ok: true as const, data: { spaces: [] } });
    now += DRIVE_MARKS_MIN_GAP_MS;
    await act(async () => void window.dispatchEvent(new Event('focus')));
    await waitFor(() => expect(held(result.current)).toBe(0));
    // No sync now: a later focus reads nothing.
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
        data: answer({ nextPassAt: start + 20_000 }),
      });
      client.marks.mockResolvedValue({ ok: true as const, data: SYNCED });
      const { result } = renderHook(() => useDriveMarks(host(client)));
      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(result.current.spaces.get(MY_WORK)?.run?.nextPassAt).toBe(start + 20_000);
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
      client.marks.mockResolvedValue({ ok: true as const, data: answer({ syncing: true }) });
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

  it('Sync Now asks for a pass of each space they run that isn’t paused, then reads', async () => {
    const client = fake();
    const more = (space: string, over: Partial<DriveSpaceSync>): DriveSpaceSync => ({
      ...answer().spaces[0]!,
      space,
      ...over,
    });
    client.marks.mockResolvedValue({
      ok: true as const,
      data: {
        spaces: [
          ...answer().spaces,
          more('t1', {}),
          more('t2', { paused: true, admin: { ...RUN, reason: 'admin' } }),
          more('t3', { admin: null }),
        ],
      },
    });
    const checkTeam = vi.fn(async () => ({ ok: true as const, data: {} as never }));
    const { result } = renderHook(() =>
      useDriveMarks({ ...host(client), team: { checkTeam } as never }),
    );
    await waitFor(() => expect(held(result.current)).toBe(3));
    await act(async () => {
      await result.current.checkNow();
    });
    expect(checkTeam.mock.calls).toEqual([[MY_WORK], ['t1']]);
    expect(client.marks).toHaveBeenCalledTimes(2);
  });

  it('keeps what it knew when a read of the marks fails', async () => {
    const client = fake();
    let now = 1_000_000;
    const { result } = renderHook(() => useDriveMarks(host(client), () => now));
    await waitFor(() => expect(held(result.current)).toBe(3));
    client.marks.mockResolvedValue({ ok: false, status: 503, error: 'failed' } as never);
    now += DRIVE_MARKS_MIN_GAP_MS;
    await act(async () => void window.dispatchEvent(new Event('focus')));
    await waitFor(() => expect(client.marks).toHaveBeenCalledTimes(2));
    expect(held(result.current)).toBe(3);
  });

  it('a change only the Explorer has seen brings a read once the service has had time to pass', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date', 'queueMicrotask'] });
    try {
      const client = fake();
      client.marks.mockResolvedValue({
        ok: true as const,
        data: SYNCED,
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
          space: MY_WORK,
          updatedAt: 1,
        });
        await vi.advanceTimersByTimeAsync(40_000);
      });
      expect(client.marks).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('withDriveMarks', () => {
  const item = (id: string) =>
    ({ id, ownerId: 'user_me', teamId: null, trashedAt: null, updatedAt: 5 }) as Item;

  it('draws the cloud beside the time, and nothing beside the name or in a space with no sync', async () => {
    const draw = withDriveMarks(undefined, stateOf({ marks: [...RUN.marks] }))!;
    render(
      <div>
        <span data-testid="a-time">{draw(item('a'), 'time')}</span>
        <span data-testid="a-title">{draw(item('a'), 'title')}</span>
        <span data-testid="z-time">{draw({ ...item('z'), teamId: 't1' }, 'time')}</span>
      </div>,
    );
    // The glyphs load from their own chunk as the first mark shows.
    await waitFor(() =>
      expect(
        screen.getByTestId('a-time').querySelector('[data-drive-mark="synced"]'),
      ).not.toBeNull(),
    );
    expect(screen.getByTestId('a-title').textContent).toBe('');
    expect(screen.getByTestId('z-time').innerHTML).toBe('');
  });

  it('draws after the host’s own mark', async () => {
    const draw = withDriveMarks(() => 'mine', stateOf({ marks: [...RUN.marks] }))!;
    render(<span data-testid="both">{draw(item('a'), 'time')}</span>);
    await waitFor(() =>
      expect(screen.getByTestId('both').querySelector('[data-drive-mark]')).not.toBeNull(),
    );
    expect(screen.getByTestId('both').textContent).toMatch(/^mine/);
  });

  it('leaves the host’s own marks as they are when there are no Drive marks', () => {
    const own = () => 'mine';
    expect(withDriveMarks(own, stateOf())).toBe(own);
  });

  it('marks a new item waiting before the service knows it, and notes it for the sync icon', async () => {
    const client = fake();
    const { result } = renderHook(() => useDriveMarks(host(client)));
    await waitFor(() => expect(held(result.current)).toBe(3));
    const draw = withDriveMarks(undefined, result.current)!;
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
  const marksOf = (state: 'waiting' | 'syncing' | 'synced' | 'failed') =>
    stateOf({ space: 'my_u', marks: [{ id: 'a', kind: 'item', state, uploadedAt: 1 }] });

  it('turns the ring quickly while syncing, then draws the check in once as it settles', () => {
    const view = (state: 'waiting' | 'syncing' | 'synced' | 'failed') => (
      <span>{withDriveMarks(undefined, marksOf(state))!(own, 'time')}</span>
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
  it('opens the space’s card to reconnect, and closes for the session', async () => {
    render(<DriveReconnectBanner space="t1" />);
    expect(await screen.findByText('Google Drive sync is paused.')).toBeTruthy();
    act(() => screen.getByRole('button', { name: 'Reconnect' }).click());
    expect(navigate).toHaveBeenLastCalledWith({
      kind: 'team',
      id: 't1',
      tab: 'people',
      at: 'drive',
    });
    act(() => screen.getByRole('button', { name: 'Dismiss' }).click());
    expect(screen.queryByText('Google Drive sync is paused.')).toBeNull();
    expect(sessionStorage.getItem('liveworkspace:drive-reconnect-banner-dismissed')).toBe('1');
  });
});

describe('useDriveMarks, asked to read again', () => {
  it('asks the config again after it said no space had a sync', async () => {
    const client = fake({ connected: false });
    const { result } = renderHook(() => useDriveMarks(host(client)));
    await waitFor(() => expect(client.config).toHaveBeenCalledOnce());
    client.config.mockResolvedValue({ ok: true, data: CONFIG });
    await act(() => result.current.reread());
    expect(client.marks).toHaveBeenCalledOnce();
    expect(held(result.current)).toBe(3);
  });

  it('reads once more when asked while a read is in flight, so an older answer never stands', async () => {
    const client = fake();
    let release = () => {};
    client.marks.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = () => resolve({ ok: true, data: answer() });
        }),
    );
    client.marks.mockResolvedValue({ ok: true, data: SYNCED });
    const { result } = renderHook(() => useDriveMarks(host(client)));
    await waitFor(() => expect(client.marks).toHaveBeenCalledOnce());
    await act(() => result.current.reread());
    await act(async () => release());
    await waitFor(() => expect(client.marks).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(held(result.current)).toBe(1));
  });
});
