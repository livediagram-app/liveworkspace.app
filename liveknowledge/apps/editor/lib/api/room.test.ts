// @vitest-environment jsdom

import { describeRoom } from '@liveworkspace/editor-suites/room-suite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DOCUMENT_FORMAT } from '@liveknowledge/api-schema';
import {
  resetServerReleaseForTests,
  serverBuild,
  serverFormat,
} from '@liveworkspace/workbench/lib/server-release';
import { ROOM_FULL_CLOSE, ROOM_FULL_RETRY_MS } from '@liveknowledge/api-schema';
import { connectRoom, ROOM_SEQUENCE_ACK_TIMEOUT_MS } from './room';

describeRoom({ connectRoom });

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
  it('notes the document format number the room sends on joining', () => {
    // docs/specs/016-platform/new-version-prompt.md.
    const room = connectRoom(
      'd1',
      { id: 'me', name: 'Me', color: '#000' },
      { onPresence() {}, onOp() {} },
    );
    const socket = FakeSocket.all[0]!;
    socket.fire('open');
    socket.fire('message', { kind: 'format', format: DOCUMENT_FORMAT + 1, build: 'b2' });
    expect(serverFormat()).toBe(DOCUMENT_FORMAT + 1);
    expect(serverBuild()).toBe('b2');
    room.close();
    resetServerReleaseForTests();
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
  it('holds changes made while the socket is down and sends them, in order, on reconnect', () => {
    const room = connectRoom(
      'd1',
      { id: 'me', name: 'Me', color: '#000' },
      { onPresence() {}, onOp() {} },
    );
    const first = FakeSocket.all[0]!;
    first.fire('open');
    first.fire('close');
    const tick = (done: boolean) =>
      ({
        kind: 'op',
        op: {
          kind: 'el-delta',
          tabId: 't',
          elementId: 'e',
          delta: { kind: 'check', index: 0, text: 'a', done },
        },
      }) as const;
    room.send(tick(true));
    room.send({ kind: 'op', op: { kind: 'cursor', x: 1, y: 2 } } as never);
    room.send(tick(false));
    vi.runOnlyPendingTimers();
    const second = FakeSocket.all[1]!;
    second.fire('open');
    expect(second.sent.map((m) => m.op?.kind ?? m.kind)).toEqual([
      'hello',
      'sync',
      'el-delta',
      'el-delta',
    ]);
    expect(
      second.sent.slice(2).map((m) => (m.op as unknown as { delta: { done: boolean } }).delta.done),
    ).toEqual([true, false]);
  });
  it('says the page being edited again on a reconnect, and that it stopped', async () => {
    const room = connectRoom(
      'd1',
      { id: 'me', name: 'Me', color: '#000' },
      { onPresence() {}, onOp() {} },
      { ticket: 'first', mintTicket: async () => 'second' },
    );
    const editing = (tabId: string | null) =>
      ({ kind: 'op', op: { kind: 'page-editing', tabId } }) as const;
    FakeSocket.all[0]!.fire('open');
    room.send(editing('t1'));
    FakeSocket.all[0]!.fire('close');
    await vi.runOnlyPendingTimersAsync();
    FakeSocket.all[1]!.fire('open');
    expect(FakeSocket.all[1]!.sent).toContainEqual(editing('t1'));
    room.send(editing(null));
    FakeSocket.all[1]!.fire('close');
    await vi.runOnlyPendingTimersAsync();
    FakeSocket.all[2]!.fire('open');
    expect(FakeSocket.all[2]!.sent).not.toContainEqual(editing('t1'));
  });
  // A save waits for the room to sequence its ledger deltas before it writes
  // (docs/specs/012-collaboration/collab-race-hardening.md phase 6).
  describe('sequence', () => {
    const tick = {
      kind: 'el-delta',
      tabId: 't',
      elementId: 'e',
      delta: { kind: 'check', index: 0, text: 'a', done: true },
    } as const;
    const open = () => {
      const room = connectRoom(
        'd1',
        { id: 'me', name: 'Me', color: '#000' },
        { onPresence() {}, onOp() {} },
      );
      const socket = FakeSocket.all[0]!;
      socket.fire('open');
      return { room, socket };
    };
    const answer = (socket: FakeSocket, frame: unknown) => socket.receive(JSON.stringify(frame));

    it('sends the op with a ref and resolves once the room names that ref', async () => {
      const { room, socket } = open();
      const first = room.sequence(tick);
      const second = room.sequence(tick);
      const refs = socket.sent.slice(-2).map((m) => (m as { ref?: number }).ref);
      expect(refs).toEqual([1, 2]);
      expect(socket.sent.at(-1)).toMatchObject({ kind: 'op', op: { kind: 'el-delta' } });

      const settled: boolean[] = [];
      void first.then((ok) => settled.push(ok));
      answer(socket, { kind: 'cursor', epoch: 'e1', seq: 9 });
      await Promise.resolve();
      expect(settled).toEqual([]);

      answer(socket, { kind: 'cursor', epoch: 'e1', seq: 10, ref: 1 });
      await expect(first).resolves.toBe(true);
      answer(socket, { kind: 'cursor', epoch: 'e1', seq: 11, ref: 2 });
      await expect(second).resolves.toBe(true);
      expect(room.cursor()).toEqual({ epoch: 'e1', seq: 11 });
    });

    // docs/specs/012-collaboration/realtime-conflict-resolution.md "An invalid element".
    it('answers false at once when the room refuses the op, and logs it', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const { room, socket } = open();
      const pending = room.sequence(tick);
      answer(socket, { kind: 'op-refused', op: 'el', reason: 'invalid-element', field: 'from' });
      answer(socket, {
        kind: 'op-refused',
        op: 'el',
        reason: 'invalid-element',
        elementId: 'e',
        field: 'from',
        ref: 1,
      });
      await expect(pending).resolves.toBe(false);
      expect(warn).toHaveBeenCalledWith('[room] op refused', {
        op: 'el',
        reason: 'invalid-element',
        field: 'from',
      });
      warn.mockRestore();
    });

    it('gives up after ROOM_SEQUENCE_ACK_TIMEOUT_MS, and logs it', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const { room } = open();
      const pending = room.sequence(tick);
      vi.advanceTimersByTime(ROOM_SEQUENCE_ACK_TIMEOUT_MS);
      await expect(pending).resolves.toBe(false);
      expect(warn).toHaveBeenCalledWith('[room] op not confirmed in time', {
        kind: 'el-delta',
        timeoutMs: ROOM_SEQUENCE_ACK_TIMEOUT_MS,
      });
      warn.mockRestore();
    });

    it('answers false at once when the socket drops, and ignores a late ref', async () => {
      const { room, socket } = open();
      const pending = room.sequence(tick);
      socket.fire('close');
      await expect(pending).resolves.toBe(false);
      expect(() => answer(socket, { kind: 'cursor', epoch: 'e1', seq: 3, ref: 1 })).not.toThrow();
      room.close();
    });

    it('holds the op in the outbox while the socket is down, and answers false', async () => {
      const { room, socket } = open();
      socket.fire('close');
      await expect(room.sequence(tick)).resolves.toBe(false);
      vi.runOnlyPendingTimers();
      const second = FakeSocket.all[1]!;
      second.fire('open');
      expect(second.sent.map((m) => m.op?.kind ?? m.kind)).toEqual(['hello', 'sync', 'el-delta']);
      expect(second.sent[2]).not.toHaveProperty('ref');
    });

    it('answers false after close, sending nothing', async () => {
      const { room, socket } = open();
      room.close();
      const sent = socket.sent.length;
      await expect(room.sequence(tick)).resolves.toBe(false);
      expect(socket.sent).toHaveLength(sent);
    });
  });
});

// The room ends every session when the document goes to the Trash
// (docs/specs/013-workspace/trash.md): close code 4004. The client hears it
// and stops, rather than reconnecting into an upgrade that will be refused.
describe('connectRoom when the document is trashed', () => {
  class ClosingSocket {
    static all: ClosingSocket[] = [];
    readyState = 1;
    private listeners: Record<string, ((e: { code?: number }) => void)[]> = {};
    constructor() {
      ClosingSocket.all.push(this);
    }
    addEventListener(type: string, fn: (e: { code?: number }) => void) {
      (this.listeners[type] ??= []).push(fn);
    }
    send() {}
    close() {}
    fire(type: string, event: { code?: number } = {}) {
      for (const fn of this.listeners[type] ?? []) fn(event);
    }
  }

  beforeEach(() => {
    ClosingSocket.all = [];
    vi.stubGlobal('WebSocket', ClosingSocket);
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('reports it once and never reconnects', () => {
    const onDocumentTrashed = vi.fn();
    connectRoom(
      'd1',
      { id: 'me', name: 'Me', color: '#000' },
      { onPresence() {}, onOp() {}, onDocumentTrashed },
    );
    ClosingSocket.all[0]!.fire('open');
    ClosingSocket.all[0]!.fire('close', { code: 4004 });
    vi.runAllTimers();

    expect(onDocumentTrashed).toHaveBeenCalledTimes(1);
    expect(ClosingSocket.all).toHaveLength(1);
  });

  // A document trashed between the editor's load and its join: the upgrade is refused (the browser
  // reports only an abnormal close, never opened), so the room says so and the editor asks the api.
  it('reports a join refused before the socket opened, and still retries', () => {
    const onRefused = vi.fn();
    connectRoom(
      'd1',
      { id: 'me', name: 'Me', color: '#000' },
      { onPresence() {}, onOp() {}, onRefused },
    );
    ClosingSocket.all[0]!.fire('close', { code: 1006 });
    expect(onRefused).toHaveBeenCalledTimes(1);
    vi.runOnlyPendingTimers();
    expect(ClosingSocket.all).toHaveLength(2);
  });

  it('does not call a drop after the socket opened a refusal', () => {
    const onRefused = vi.fn();
    connectRoom(
      'd1',
      { id: 'me', name: 'Me', color: '#000' },
      { onPresence() {}, onOp() {}, onRefused },
    );
    ClosingSocket.all[0]!.fire('open');
    ClosingSocket.all[0]!.fire('close', { code: 1006 });
    expect(onRefused).not.toHaveBeenCalled();
  });

  // An access change (docs/specs/015-api/api.md "Access changes end the sessions they affect"):
  // close 4005. The connector stops and hands over, so the editor reloads into the access path
  // instead of reconnecting into a join the gates may refuse.
  it('reports an access change once and never reconnects', () => {
    const onAccessChanged = vi.fn();
    const onDocumentTrashed = vi.fn();
    connectRoom(
      'd1',
      { id: 'me', name: 'Me', color: '#000' },
      { onPresence() {}, onOp() {}, onAccessChanged, onDocumentTrashed },
    );
    ClosingSocket.all[0]!.fire('open');
    ClosingSocket.all[0]!.fire('close', { code: 4005 });
    vi.runAllTimers();

    expect(onAccessChanged).toHaveBeenCalledTimes(1);
    expect(onDocumentTrashed).not.toHaveBeenCalled();
    expect(ClosingSocket.all).toHaveLength(1);
  });

  // A workbench session whose pairing or token ended (docs/specs/013-workspace/workbench-embeds.md):
  // close 4006. The page turns read-only; the connector never reconnects.
  it('reports a workbench end once and never reconnects', () => {
    const onWorkbenchEnded = vi.fn();
    const onAccessChanged = vi.fn();
    connectRoom(
      'd1',
      { id: 'me', name: 'Me', color: '#000' },
      { onPresence() {}, onOp() {}, onWorkbenchEnded, onAccessChanged },
    );
    ClosingSocket.all[0]!.fire('open');
    ClosingSocket.all[0]!.fire('close', { code: 4006 });
    vi.runAllTimers();

    expect(onWorkbenchEnded).toHaveBeenCalledTimes(1);
    expect(onAccessChanged).not.toHaveBeenCalled();
    expect(ClosingSocket.all).toHaveLength(1);
  });

  // docs/specs/015-api/api.md "Room size": a full room closes with ROOM_FULL_CLOSE. The editor is told once
  // per spell of being turned away, and the connector tries again every ROOM_FULL_RETRY_MS, never giving up.
  it('reports a full room once and keeps trying, slowly', () => {
    const onRoomFull = vi.fn();
    const onRefused = vi.fn();
    connectRoom(
      'd1',
      { id: 'me', name: 'Me', color: '#000' },
      { onPresence() {}, onOp() {}, onRoomFull, onRefused },
    );
    for (let i = 0; i < 10; i++) {
      const socket = ClosingSocket.all[i]!;
      socket.fire('open');
      socket.fire('close', { code: ROOM_FULL_CLOSE });
      vi.advanceTimersByTime(ROOM_FULL_RETRY_MS - 1);
      expect(ClosingSocket.all).toHaveLength(i + 1);
      vi.advanceTimersByTime(1);
    }
    expect(ClosingSocket.all).toHaveLength(11);
    expect(onRoomFull).toHaveBeenCalledTimes(1);
    expect(onRefused).not.toHaveBeenCalled();
  });

  it('tries a full room again as soon as the tab is shown, not only on the minute', () => {
    const onRoomFull = vi.fn();
    connectRoom(
      'd1',
      { id: 'me', name: 'Me', color: '#000' },
      { onPresence() {}, onOp() {}, onRoomFull },
    );
    ClosingSocket.all[0]!.fire('open');
    ClosingSocket.all[0]!.fire('close', { code: ROOM_FULL_CLOSE });
    expect(ClosingSocket.all).toHaveLength(1);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(ClosingSocket.all).toHaveLength(2);
    // The minute's retry it replaced never fires a second socket on top.
    vi.advanceTimersByTime(ROOM_FULL_RETRY_MS);
    expect(ClosingSocket.all).toHaveLength(2);
  });

  it('still reconnects after an ordinary drop', () => {
    const onDocumentTrashed = vi.fn();
    connectRoom(
      'd1',
      { id: 'me', name: 'Me', color: '#000' },
      { onPresence() {}, onOp() {}, onDocumentTrashed },
    );
    ClosingSocket.all[0]!.fire('close', { code: 1006 });
    vi.runOnlyPendingTimers();

    expect(onDocumentTrashed).not.toHaveBeenCalled();
    expect(ClosingSocket.all).toHaveLength(2);
  });
});
