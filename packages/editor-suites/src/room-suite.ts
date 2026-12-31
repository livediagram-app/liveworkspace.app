import {
  ROOM_KEEPALIVE_IDLE_MS,
  ROOM_KEEPALIVE_TIMEOUT_MS,
  roomQueryString,
} from '@liveworkspace/workbench/lib/room-client';
import type { Bound } from './bindings';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

export type RoomBindings = {
  connectRoom: Bound<
    [
      itemId: string,
      self: { id: string; name: string; color: string },
      handlers: {
        onPresence: () => void;
        onOp: () => void;
        onCollabKey?: (key: string) => void;
      } & Record<string, unknown>,
      opts?: object,
    ],
    { close: () => void; cursor: () => unknown; send: Bound<[op: object], void> } & Record<
      string,
      unknown
    >
  >;
};

/** A product's room connector (docs/specs/012-collaboration/realtime-conflict-resolution.md): its ticket, keepalive, reconnects, cursor and outbox. */
export function describeRoom({ connectRoom }: RoomBindings): void {
  // docs/specs/015-api/api.md "Realtime model": the upgrade URL is logged, so it carries the spent-on-use
  // ticket and nothing else; the share code, the owner id, its signature and the share password go to the
  // ticket mint as headers.
  describe('roomQueryString (the room upgrade carries only the ticket)', () => {
    it('carries the ticket as `t`', () => {
      expect(roomQueryString('T')).toBe('t=T');
    });

    it('is empty without a ticket', () => {
      expect(roomQueryString(null)).toBe('');
      expect(roomQueryString('')).toBe('');
    });

    it('url-encodes the ticket', () => {
      expect(roomQueryString('a b&c')).toBe('t=a+b%26c');
    });
  });

  // The reconnect cursor (docs/specs/012-collaboration/realtime-conflict-resolution.md, Level 1). The room skips the sender when it
  // relays an op, so the client's own ops only ever reach its cursor through a
  // `cursor` frame; without one a reconnect asked for them back and re-applied
  // its own deltas, applying each twice.
  describe('connectRoom reconnect cursor', () => {
    class FakeSocket {
      static OPEN = 1;
      static all: FakeSocket[] = [];
      readyState = 1;
      sent: unknown[] = [];
      private listeners: Record<string, ((e: { data?: string }) => void)[]> = {};
      constructor() {
        FakeSocket.all.push(this);
      }
      addEventListener(type: string, fn: (e: { data?: string }) => void) {
        (this.listeners[type] ??= []).push(fn);
      }
      send(data: string) {
        this.sent.push(JSON.parse(data));
      }
      close() {}
      fire(type: string, data?: unknown) {
        for (const fn of this.listeners[type] ?? [])
          fn(data === undefined ? {} : { data: JSON.stringify(data) });
      }
    }
    beforeEach(() => {
      FakeSocket.all = [];
      vi.stubGlobal('WebSocket', FakeSocket);
      vi.useFakeTimers();
    });
    afterEach(() => {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    });
    function reconnectSync(frames: unknown[]) {
      const room = connectRoom(
        'd1',
        { id: 'me', name: 'Me', color: '#000' },
        { onPresence() {}, onOp() {} },
      );
      const first = FakeSocket.all[0]!;
      first.fire('open');
      for (const f of frames) first.fire('message', f);
      first.fire('close');
      vi.runOnlyPendingTimers();
      const second = FakeSocket.all[1]!;
      second.fire('open');
      room.close();
      return second.sent.find((m) => (m as { kind: string }).kind === 'sync');
    }
    it('asks only for what followed its own last op', () => {
      expect(
        reconnectSync([
          { kind: 'cursor', epoch: 'E', seq: 0 },
          { kind: 'op', from: 'peer', op: { kind: 'noop' }, seq: 1, epoch: 'E' },
          { kind: 'cursor', epoch: 'E', seq: 2 },
        ]),
      ).toEqual({ kind: 'sync', epoch: 'E', lastSeq: 2 });
    });
    it('adopts the cursor from joining, so a quiet session does not ask for the whole log', () => {
      expect(reconnectSync([{ kind: 'cursor', epoch: 'E', seq: 7 }])).toEqual({
        kind: 'sync',
        epoch: 'E',
        lastSeq: 7,
      });
    });
    it("ignores another epoch's cursor, leaving the catch-up to reconcile", () => {
      expect(
        reconnectSync([
          { kind: 'cursor', epoch: 'E', seq: 3 },
          { kind: 'cursor', epoch: 'OTHER', seq: 9 },
        ]),
      ).toEqual({ kind: 'sync', epoch: 'E', lastSeq: 3 });
    });
  });

  describe('connectRoom outbox (docs/specs/012-collaboration/collab-race-hardening.md)', () => {
    // A frame the client sent, as far as these tests read it.
    type Sent = { kind: string; op?: { kind: string } };
    class FakeSocket {
      static OPEN = 1;
      static all: FakeSocket[] = [];
      readyState = 0;
      sent: Sent[] = [];
      private listeners: Record<string, ((e: { data?: string }) => void)[]> = {};
      url: string;
      constructor(url = '') {
        this.url = url;
        FakeSocket.all.push(this);
      }
      addEventListener(type: string, fn: (e: { data?: string }) => void) {
        (this.listeners[type] ??= []).push(fn);
      }
      send(data: string) {
        this.sent.push(JSON.parse(data) as Sent);
      }
      close() {}
      fire(type: string) {
        if (type === 'open') this.readyState = 1;
        if (type === 'close') this.readyState = 3;
        for (const fn of this.listeners[type] ?? []) fn({});
      }
      receive(data: string) {
        for (const fn of this.listeners.message ?? []) fn({ data });
      }
    }
    beforeEach(() => {
      FakeSocket.all = [];
      vi.stubGlobal('WebSocket', FakeSocket);
      vi.useFakeTimers();
    });
    afterEach(() => {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    });
    // A longer outage (a laptop asleep, wifi gone for a minute) outlasts the backoff's attempts: the
    // connector then waits for the network or the tab and starts again, rather than staying down for good.
    it('starts a fresh round of attempts once back online after using them all up', () => {
      const room = connectRoom(
        'd1',
        { id: 'me', name: 'Me', color: '#000' },
        { onPresence() {}, onOp() {} },
      );
      FakeSocket.all[0]!.fire('open');
      FakeSocket.all[0]!.fire('close');
      for (let i = 0; i < 6; i++) {
        vi.runOnlyPendingTimers();
        FakeSocket.all[FakeSocket.all.length - 1]!.fire('close');
      }
      vi.runAllTimers();
      const parkedAt = FakeSocket.all.length;
      expect(parkedAt).toBe(7);
      // Still hidden: a tab in the background waits until it is shown.
      const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
      document.dispatchEvent(new Event('visibilitychange'));
      expect(FakeSocket.all).toHaveLength(parkedAt);
      visibility.mockReturnValue('visible');
      window.dispatchEvent(new Event('online'));
      expect(FakeSocket.all).toHaveLength(parkedAt + 1);
      // A second wake while that round runs starts nothing more.
      document.dispatchEvent(new Event('visibilitychange'));
      expect(FakeSocket.all).toHaveLength(parkedAt + 1);
      visibility.mockRestore();
      room.close();
    });
    it('starts nothing on a wake while it still has attempts, nor once closed', () => {
      const room = connectRoom(
        'd1',
        { id: 'me', name: 'Me', color: '#000' },
        { onPresence() {}, onOp() {} },
      );
      FakeSocket.all[0]!.fire('open');
      window.dispatchEvent(new Event('online'));
      expect(FakeSocket.all).toHaveLength(1);
      room.close();
      window.dispatchEvent(new Event('online'));
      expect(FakeSocket.all).toHaveLength(1);
    });
    it('reconnects with a freshly minted ticket, since the room spends each one it admits', async () => {
      const mintTicket = vi.fn(async () => 'second');
      connectRoom(
        'd1',
        { id: 'me', name: 'Me', color: '#000' },
        { onPresence() {}, onOp() {} },
        { ticket: 'first', mintTicket },
      );
      const first = FakeSocket.all[0]!;
      expect(first.url).toContain('t=first');
      first.fire('open');
      first.fire('close');
      await vi.runOnlyPendingTimersAsync();
      expect(mintTicket).toHaveBeenCalledOnce();
      expect(FakeSocket.all[1]!.url).toContain('t=second');
    });
    it('mints its first ticket itself when it starts without one', async () => {
      const mintTicket = vi.fn(async () => 'first');
      connectRoom(
        'd1',
        { id: 'me', name: 'Me', color: '#000' },
        { onPresence() {}, onOp() {} },
        { mintTicket },
      );
      // No socket until the ticket is in hand: an upgrade without one is refused.
      expect(FakeSocket.all).toHaveLength(0);
      await vi.runOnlyPendingTimersAsync();
      expect(mintTicket).toHaveBeenCalledOnce();
      expect(FakeSocket.all[0]!.url).toContain('t=first');
    });
    // realtime-conflict-resolution.md "A ticket mint that gets no answer opens no socket": a laptop waking before its
    // wifi used to open a ticketless socket on every attempt, which the room refused and the editor then probed.
    it('opens no socket while the mint gets no answer, and parks once the attempts are used up', async () => {
      const mintTicket = vi.fn(async (): Promise<string | null> => {
        throw new Error('room ticket mint unreachable');
      });
      const onRefused = vi.fn();
      connectRoom(
        'd1',
        { id: 'me', name: 'Me', color: '#000' },
        { onPresence() {}, onOp() {}, onRefused },
        { mintTicket },
      );
      for (let i = 0; i < 10; i++) await vi.runOnlyPendingTimersAsync();
      expect(FakeSocket.all).toHaveLength(0);
      expect(onRefused).not.toHaveBeenCalled();
      // The first mint and the backoff's six attempts, then nothing until the network is back.
      expect(mintTicket).toHaveBeenCalledTimes(7);
      mintTicket.mockResolvedValue('first');
      window.dispatchEvent(new Event('online'));
      await vi.runOnlyPendingTimersAsync();
      expect(mintTicket).toHaveBeenCalledTimes(8);
      expect(FakeSocket.all[0]!.url).toContain('t=first');
    });
    it('mints again on reconnect after a mint that failed', async () => {
      // A failed mint leaves no ticket: that upgrade is refused, and the next attempt must not give up on tickets.
      const mintTicket = vi.fn(async () => 'second');
      connectRoom(
        'd1',
        { id: 'me', name: 'Me', color: '#000' },
        { onPresence() {}, onOp() {} },
        { ticket: '', mintTicket },
      );
      expect(FakeSocket.all[0]!.url).not.toContain('?');
      FakeSocket.all[0]!.fire('close');
      await vi.runOnlyPendingTimersAsync();
      expect(mintTicket).toHaveBeenCalledOnce();
      expect(FakeSocket.all[1]!.url).toContain('t=second');
    });
    // docs/specs/024-agents/agent-changesets.md "Held elements": the room holds an element from an agent only
    // while it knows the selection, and a new socket is a session it knows nothing about.
    it('says the selection and tab made before the first socket opened, once it opens', async () => {
      let release: (t: string) => void = () => {};
      const mintTicket = vi.fn(() => new Promise<string>((r) => (release = r)));
      const room = connectRoom(
        'd1',
        { id: 'me', name: 'Me', color: '#000' },
        { onPresence() {}, onOp() {} },
        { mintTicket },
      );
      room.send({ kind: 'op', op: { kind: 'tab-focus', tabId: 't1' } });
      room.send({ kind: 'op', op: { kind: 'select', elementId: 'old', tabId: 't1' } });
      room.send({ kind: 'op', op: { kind: 'select', elementId: 'api', tabId: 't1' } });
      release('first');
      await vi.runOnlyPendingTimersAsync();
      const socket = FakeSocket.all[0]!;
      socket.fire('open');
      const ops = socket.sent.filter((m) => (m as { kind: string }).kind === 'op');
      expect(ops).toEqual([
        { kind: 'op', op: { kind: 'tab-focus', tabId: 't1' } },
        { kind: 'op', op: { kind: 'select', elementId: 'api', tabId: 't1' } },
      ]);
      expect((socket.sent[0] as { kind: string }).kind).toBe('hello');
    });
    it('says the latest selection again on a reconnect', async () => {
      const room = connectRoom(
        'd1',
        { id: 'me', name: 'Me', color: '#000' },
        { onPresence() {}, onOp() {} },
        { ticket: 'first', mintTicket: async () => 'second' },
      );
      const first = FakeSocket.all[0]!;
      first.fire('open');
      room.send({ kind: 'op', op: { kind: 'select', elementId: 'api', tabId: 't1' } });
      first.fire('close');
      await vi.runOnlyPendingTimersAsync();
      const second = FakeSocket.all[1]!;
      second.fire('open');
      expect(second.sent).toContainEqual({
        kind: 'op',
        op: { kind: 'select', elementId: 'api', tabId: 't1' },
      });
    });
    it('closes cleanly while its first ticket is still being minted', async () => {
      let release: (t: string) => void = () => {};
      const room = connectRoom(
        'd1',
        { id: 'me', name: 'Me', color: '#000' },
        { onPresence() {}, onOp() {} },
        { mintTicket: () => new Promise<string>((r) => (release = r)) },
      );
      room.close();
      release('late');
      await vi.runOnlyPendingTimersAsync();
      expect(FakeSocket.all).toHaveLength(0);
    });
    it('never puts a credential other than the ticket on the upgrade URL', async () => {
      connectRoom(
        'd1',
        { id: 'owner-secret', name: 'Me', color: '#000' },
        { onPresence() {}, onOp() {} },
        { ticket: 'first', mintTicket: async () => 'second' },
      );
      const url = new URL(FakeSocket.all[0]!.url);
      expect([...url.searchParams.keys()]).toEqual(['t']);
      expect(url.href).not.toContain('owner-secret');
    });
    it("never sends a comment's author id", () => {
      const room = connectRoom(
        'd1',
        { id: 'me', name: 'Me', color: '#000' },
        { onPresence() {}, onOp() {} },
      );
      const socket = FakeSocket.all[0]!;
      socket.fire('open');
      room.send({
        kind: 'op',
        op: {
          kind: 'el-delta',
          tabId: 't',
          elementId: 'e',
          delta: {
            kind: 'comment-add',
            comment: {
              id: 'c',
              text: 'hi',
              createdAt: 1,
              authorName: 'A',
              authorColor: '#000',
              authorId: 'owner-secret',
            },
          },
        },
      });
      expect(JSON.stringify(socket.sent)).not.toContain('owner-secret');
    });
    it('reports no cursor while the socket is down', () => {
      const room = connectRoom(
        'd1',
        { id: 'me', name: 'Me', color: '#000' },
        { onPresence() {}, onOp() {} },
      );
      expect(room.cursor()).toBeNull();
    });
  });

  // docs/specs/012-collaboration/realtime-conflict-resolution.md "Keepalive": a socket that dies without a close event
  // is found by an unanswered ping and reconnected; quiet alone never drops one.
  describe('connectRoom keepalive', () => {
    class Socket {
      static OPEN = 1;
      static all: Socket[] = [];
      readyState = 0;
      sent: string[] = [];
      closed = false;
      private listeners: Record<string, ((e: { data?: string; code?: number }) => void)[]> = {};
      url: string;
      constructor(url = '') {
        this.url = url;
        Socket.all.push(this);
      }
      addEventListener(type: string, fn: (e: { data?: string }) => void) {
        (this.listeners[type] ??= []).push(fn);
      }
      send(data: string) {
        this.sent.push(data);
      }
      close() {
        this.closed = true;
        this.readyState = 2;
      }
      fire(type: string, e: { data?: string; code?: number } = {}) {
        if (type === 'open') this.readyState = 1;
        for (const fn of this.listeners[type] ?? []) fn(e);
      }
      pings() {
        return this.sent.filter((d) => d === 'ping').length;
      }
    }
    beforeEach(() => {
      Socket.all = [];
      vi.stubGlobal('WebSocket', Socket);
      vi.useFakeTimers();
    });
    afterEach(() => {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    });
    const connect = () =>
      connectRoom('d1', { id: 'me', name: 'Me', color: '#000' }, { onPresence() {}, onOp() {} });

    it('pings an idle socket, and an answer keeps it', () => {
      const room = connect();
      const s = Socket.all[0]!;
      s.fire('open');
      vi.advanceTimersByTime(ROOM_KEEPALIVE_IDLE_MS);
      expect(s.pings()).toBe(1);
      s.fire('message', { data: 'pong' });
      vi.advanceTimersByTime(ROOM_KEEPALIVE_TIMEOUT_MS * 2);
      expect(s.closed).toBe(false);
      expect(Socket.all).toHaveLength(1);
      room.close();
    });

    it('sends no ping while traffic arrives', () => {
      const room = connect();
      const s = Socket.all[0]!;
      s.fire('open');
      for (let i = 0; i < 10; i++) {
        vi.advanceTimersByTime(ROOM_KEEPALIVE_IDLE_MS / 2);
        s.fire('message', { data: JSON.stringify({ kind: 'presence', participants: [] }) });
      }
      expect(s.pings()).toBe(0);
      room.close();
    });

    it('drops a socket whose ping goes unanswered, and reconnects', () => {
      const room = connect();
      const s = Socket.all[0]!;
      s.fire('open');
      vi.advanceTimersByTime(ROOM_KEEPALIVE_IDLE_MS + ROOM_KEEPALIVE_TIMEOUT_MS + 5_000);
      expect(s.closed).toBe(true);
      vi.advanceTimersByTime(1_000);
      expect(Socket.all).toHaveLength(2);
      // The dead socket's own close event, when it finally comes, starts nothing more.
      s.fire('close', { code: 1006 });
      vi.advanceTimersByTime(1_000);
      expect(Socket.all).toHaveLength(2);
      room.close();
    });

    it('never drops a quiet socket whose pings are answered, however slow its timers run', () => {
      const room = connect();
      const s = Socket.all[0]!;
      s.fire('open');
      // A background tab: the browser runs the tick once a minute. The clock jumps between ticks with no tick in
      // between, and each ping's pong arrives at once, long before the next (late) tick looks.
      for (let i = 0; i < 5; i++) {
        vi.setSystemTime(Date.now() + 55_000);
        vi.advanceTimersByTime(5_000);
        if (s.sent.at(-1) === 'ping') s.fire('message', { data: 'pong' });
      }
      expect(s.pings()).toBeGreaterThan(1);
      expect(s.closed).toBe(false);
      expect(Socket.all).toHaveLength(1);
      room.close();
    });
  });

  // docs/specs/013-workspace/share-roles.md "The collab key": the room tells this session the key it pinned on it.
  describe('connectRoom collab key', () => {
    const KEY = '0123456789abcdef0123456789abcdef';
    class KeySocket {
      static OPEN = 1;
      static last: KeySocket | null = null;
      readyState = 1;
      private listeners: Record<string, ((e: { data?: unknown }) => void)[]> = {};
      constructor() {
        KeySocket.last = this;
      }
      addEventListener(type: string, fn: (e: { data?: unknown }) => void) {
        (this.listeners[type] ??= []).push(fn);
      }
      send() {}
      close() {}
      fire(type: string, data?: unknown) {
        for (const fn of this.listeners[type] ?? []) fn({ data });
      }
    }
    afterEach(() => vi.unstubAllGlobals());

    it('hands on the key the room pinned, and ignores one of the wrong shape', () => {
      vi.stubGlobal('WebSocket', KeySocket);
      const keys: string[] = [];
      const room = connectRoom(
        'd1',
        { id: 'me', name: 'Me', color: '#000' },
        { onPresence() {}, onOp() {}, onCollabKey: (key) => keys.push(key) },
      );
      const socket = KeySocket.last!;
      socket.fire('open');
      socket.fire('message', JSON.stringify({ kind: 'collab-key', key: 'not-a-key' }));
      socket.fire('message', JSON.stringify({ kind: 'collab-key', key: KEY }));
      expect(keys).toEqual([KEY]);
      room.close();
    });
  });
}
