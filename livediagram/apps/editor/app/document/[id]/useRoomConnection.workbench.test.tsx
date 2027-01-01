// @vitest-environment jsdom
import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { awaySince } from '@liveworkspace/workbench/lib/away-edits';
import type { RoomHandlers } from '@/lib/api-client';

// The room under a workbench session (docs/specs/013-workspace/blueprints/workbench-embeds.md "The
// workbench page" step 6, WB31): its end (close 4006) and an access change (4005) end the session
// instead of reloading a frame that cannot reload into another access path; outside a workbench an
// access change still reloads.

const { room } = vi.hoisted(() => ({
  room: { handlers: null as RoomHandlers | null, close: vi.fn() },
}));
vi.mock('@/lib/api-client', () => ({
  apiCreateRoomTicket: vi.fn(async () => ({ ticket: 'ticket' })),
  connectRoom: vi.fn((_doc: string, _self: unknown, handlers: RoomHandlers) => {
    room.handlers = handlers;
    return { send: vi.fn(), close: room.close };
  }),
}));

const { useRoomConnection } = await import('./useRoomConnection');

function mount(
  onWorkbenchEnded?: () => void,
  extra: Partial<Parameters<typeof useRoomConnection>[0]> = {},
) {
  const fn = new Proxy({} as Record<string, ReturnType<typeof vi.fn>>, {
    get: (t, k: string) => (t[k] ??= vi.fn()),
  });
  return renderHook(() =>
    useRoomConnection({
      ...(fn as unknown as Parameters<typeof useRoomConnection>[0]),
      hydrated: true,
      documentId: 'doc-1',
      documentServerStored: true,
      enabled: true,
      onWorkbenchEnded,
      ...extra,
      documentTeamId: null,
      selfParticipant: { id: 'user_1', name: 'Webber', color: '#0ea5e9', status: 'online' },
      sessionShareCode: null,
      lastSeenRef: { current: new Map() },
      selfParticipantRef: {
        current: { id: 'user_1', name: 'Webber', color: '#0ea5e9', status: 'online' },
      },
      saveBaseline: {
        tabs: { current: [] },
        name: { current: '' },
        journal: { current: { entries: [] } as never },
      },
      sessionShareCodeRef: { current: null },
      roomRef: { current: null },
    }),
  );
}

let reload: ReturnType<typeof vi.fn>;

beforeEach(() => {
  room.handlers = null;
  reload = vi.fn();
  vi.stubGlobal('location', { ...window.location, reload });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('useRoomConnection under a workbench session', () => {
  // liveworkspace one-explorer.md "Archived from elsewhere while open": the room's 4010 reaches the editor's handler,
  // which leaves for the Explorer; nothing reloads or ends the session in its place.
  it('hands an archive to the editor, in a workbench or not', async () => {
    for (const ended of [undefined, vi.fn()]) {
      room.handlers = null;
      const onItemArchived = vi.fn();
      const { unmount } = mount(ended, { onItemArchived });
      await waitFor(() => expect(room.handlers).not.toBeNull());
      room.handlers!.onItemArchived!();
      expect(onItemArchived).toHaveBeenCalledTimes(1);
      expect(reload).not.toHaveBeenCalled();
      if (ended) expect(ended).not.toHaveBeenCalled();
      unmount();
    }
  });

  it('ends the session when the room ends it', async () => {
    const ended = vi.fn();
    mount(ended);
    await waitFor(() => expect(room.handlers).not.toBeNull());

    room.handlers!.onWorkbenchEnded!();

    expect(ended).toHaveBeenCalledTimes(1);
    expect(reload).not.toHaveBeenCalled();
  });

  it('reads an access change as the session ending, never reloading', async () => {
    const ended = vi.fn();
    mount(ended);
    await waitFor(() => expect(room.handlers).not.toBeNull());

    room.handlers!.onAccessChanged!();

    expect(ended).toHaveBeenCalledTimes(1);
    expect(reload).not.toHaveBeenCalled();
  });

  it('still reloads on an access change outside a workbench, and ignores a workbench end', async () => {
    mount();
    await waitFor(() => expect(room.handlers).not.toBeNull());

    room.handlers!.onWorkbenchEnded!();
    room.handlers!.onAccessChanged!();

    expect(reload).toHaveBeenCalledTimes(1);
  });
});

// docs/specs/012-collaboration/resync-without-reload.md "Joining" and "Work done while disconnected".
describe('useRoomConnection as the room opens and drops', () => {
  const SETTERS = Object.fromEntries(
    [
      'markSeen',
      'onRoomJoined',
      'setFollowerIds',
      'setLiveAgents',
      'setLivePresence',
      'setRemoteAvatars',
      'setRemoteCursors',
      'setRemoteLaserTrails',
      'setRemoteSelections',
      'setRemoteTabFocus',
      'setRemoteViewports',
    ].map((name) => [name, vi.fn()]),
  );
  const roster = [{ id: 'p0', key: 'k', name: 'Bo', color: '#000' }];

  it('reads what changed before it joined once, and knows the edits made after a drop', async () => {
    const resyncFromServer = vi.fn(async () => undefined);
    const { unmount } = mount(undefined, { ...SETTERS, resyncFromServer } as never);
    await waitFor(() => expect(room.handlers).not.toBeNull());
    // A room never joined cannot have left an edit behind.
    room.handlers!.onClose!();
    expect(awaySince()).toBe(0);
    room.handlers!.onPresence(roster as never, []);
    room.handlers!.onPresence(roster as never, []);
    expect(resyncFromServer.mock.calls).toEqual([[{ joined: true }]]);
    room.handlers!.onClose!();
    expect(awaySince()).toBeGreaterThan(0);
    unmount();
    expect(awaySince()).toBe(0);
  });
});
