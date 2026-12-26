import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { collabKeyFor } from '@liveworkspace/api-kit/collab-key';
import { PlanRoom } from './plan-room/plan-room';

// What the room hands a Viewer (docs/specs/013-workspace/share-roles.md "Ids a Viewer sees"): a live op and a catch-up
// with other people's ids hidden, their own kept; Participants and Editors read every id.

const ALICE = 'user_alice';
const BOB = 'guest_00000000-0000-4000-8000-00000000b0b0';

type Socket = {
  sent: string[];
  attachment: unknown;
  send(data: string): void;
  serializeAttachment(value: unknown): void;
  deserializeAttachment(): unknown;
};
type Role = 'edit' | 'participate' | 'view';

let room: PlanRoom;
let sockets: Socket[];

beforeEach(() => {
  sockets = [];
  const none = { get: async () => undefined, put: async () => {}, delete: async () => {} };
  room = new PlanRoom({
    getWebSockets: () => sockets,
    acceptWebSocket: () => {},
    blockConcurrencyWhile: (fn: () => Promise<unknown>) => fn(),
    waitUntil: () => {},
    storage: {
      ...none,
      list: async () => new Map(),
      setAlarm: async () => {},
      deleteAlarm: async () => {},
      getAlarm: async () => null,
    },
  } as unknown as DurableObjectState);
});
afterEach(() => vi.restoreAllMocks());

function join(id: string, role: Role, extra: Record<string, unknown> = {}): Socket {
  const s: Socket = {
    sent: [],
    attachment: {
      presenceId: id,
      verifiedRole: role,
      presence: { id, key: `key-${id}`, name: id, color: '#abc', role },
      ...extra,
    },
    send: (data) => void s.sent.push(data),
    serializeAttachment: (value) => void (s.attachment = value),
    deserializeAttachment: () => s.attachment,
  };
  sockets.push(s);
  return s;
}
const send = (from: Socket, msg: unknown) =>
  room.webSocketMessage(from as unknown as WebSocket, JSON.stringify(msg));

const assigned = {
  id: 'box',
  type: 'shape',
  shape: 'rectangle',
  x: 0,
  y: 0,
  width: 100,
  height: 80,
  label: 'Ship it',
  actions: [
    {
      id: 'x1',
      name: 'Ship it',
      description: '',
      assignee: { userId: ALICE, memberId: 'mem-1', name: 'Alice' },
      teamId: null,
      assignerId: BOB,
      assignerName: 'Bob',
      status: 'open',
      createdAt: 1,
      updatedAt: 1,
    },
  ],
};
const update = {
  kind: 'op',
  op: { kind: 'el', tabId: 't1', op: { kind: 'update', element: assigned } },
};
const mention = (userId: string, name: string) => ({
  userId,
  memberId: `mem-${name}`,
  name,
  handle: name.toLowerCase(),
});
const commented = {
  kind: 'op',
  op: {
    kind: 'el-delta',
    tabId: 't1',
    elementId: 'box',
    delta: {
      kind: 'comment-add',
      comment: {
        id: 'c1',
        text: '@alice @bob',
        createdAt: 1,
        authorName: 'E',
        authorColor: '#fff',
        mentions: [mention(ALICE, 'Alice'), mention(BOB, 'Bob')],
      },
    },
  },
};

const frames = (s: Socket, kind: string) =>
  s.sent.map((f) => JSON.parse(f) as { kind: string }).filter((f) => f.kind === kind);
const lastAction = (s: Socket) =>
  (frames(s, 'op').at(-1) as unknown as { op: { op: { element: typeof assigned } } }).op.op.element
    .actions[0]!;

describe('PlanRoom: the ids a Viewer sees', () => {
  it('hides other people from a Viewer alone, live', () => {
    const editor = join('E', 'edit');
    const viewer = join('V', 'view', { collabKey: 'c'.repeat(32) });
    const others = [join('P', 'participate'), join('E2', 'edit')];
    send(editor, update);
    expect(lastAction(viewer)).toMatchObject({
      assignee: { userId: 'hidden', memberId: 'hidden', name: 'Alice' },
      assignerId: 'hidden',
      assignerName: 'Bob',
    });
    for (const s of others) expect(lastAction(s)).toEqual(assigned.actions[0]);
    send(editor, commented);
    const seen = JSON.stringify(frames(viewer, 'op').at(-1));
    expect(seen).toContain('"handle":"alice"');
    expect(seen).not.toMatch(/user_alice|guest_|mem-/);
    for (const s of others) expect(JSON.stringify(frames(s, 'op').at(-1))).toContain(ALICE);
  });

  it("keeps a signed-in Viewer's own id, so For You finds their action", async () => {
    const editor = join('E', 'edit');
    const alice = join('A', 'view', { collabKey: await collabKeyFor(ALICE) });
    send(editor, update);
    expect(lastAction(alice).assignee.userId).toBe(ALICE);
    expect(lastAction(alice).assignerId).toBe('hidden');
  });

  it('hides them in a catch-up too, with a session of no known role read as a Viewer', () => {
    const editor = join('E', 'edit');
    send(editor, update);
    send(editor, commented);
    const catchup = (s: Socket) => {
      send(s, { kind: 'sync', epoch: null, lastSeq: 0 });
      return JSON.stringify(frames(s, 'catchup')[0]);
    };
    for (const s of [join('L', 'view'), join('N', undefined as unknown as Role)]) {
      expect(catchup(s)).toContain('Alice');
      expect(catchup(s)).not.toMatch(/user_alice|guest_|mem-/);
    }
    expect(catchup(join('LP', 'participate'))).toContain(ALICE);
  });
});
