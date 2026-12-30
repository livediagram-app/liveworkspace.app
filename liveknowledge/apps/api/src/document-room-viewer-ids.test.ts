import {
  describeViewerIds,
  viewerRoom,
  type RoomSocket,
} from '@liveworkspace/api-kit/testing/room-suites';
import { expect, it, vi } from 'vitest';

const { store } = vi.hoisted(() => ({
  store: { data: '{"elements":[]}', rev: 0 } as { data: string | null; rev: number },
}));
vi.mock('./db', async (orig) => ({
  ...(await orig<typeof import('./db')>()),
  getTabRow: async () =>
    store.data === null ? null : { data: store.data, rev: store.rev, updatedAt: 0 },
}));

import { DocumentRoom } from './document-room/document-room';
import { replayForSocket } from './document-room/document-room-sockets';

// The ids a Viewer sees in the realtime room (docs/specs/013-workspace/share-roles.md "Ids a Viewer sees"): the suite
// every product's room runs.
describeViewerIds({ Room: DocumentRoom, idKey: 'documentId', store });

const ALICE = 'user_alice';
const BOB = 'guest_00000000-0000-4000-8000-00000000b0b0';
const lastOp = (s: RoomSocket) =>
  s.sent.map((f) => JSON.parse(f) as { kind: string }).findLast((f) => f.kind === 'op');

// A page's people (Work Tracker 1479): its owner, verifier and approval reach a Viewer as stand-ins, live and in a
// catch-up, and a Participant with their ids. The api tells the room a Page Health change (page-fields-save.ts);
// a session's own `tab-meta` never carries the knowledge fields.
it("hands a Viewer a page's people as stand-ins, and a Participant their ids", () => {
  const { join, room, wsOf } = viewerRoom({ Room: DocumentRoom, idKey: 'documentId' });
  const viewer = join('V', 'view');
  const participant = join('P', 'participate');
  const knowledge = {
    owner: ALICE,
    verifiedAt: 1,
    verifiedBy: ALICE,
    approval: { state: 'pending', requestedBy: BOB, requestedAt: 1, requestedByName: 'Bob' },
  };
  const op = { kind: 'tab-meta', tabId: 't1', patch: { knowledge } } as const;
  room.broadcast({ kind: 'op', from: 'api', op, seq: 1 });
  const seen = JSON.stringify(lastOp(viewer));
  expect(seen).toContain('hidden-p');
  expect(seen).toContain('Bob');
  expect(seen).not.toContain(ALICE);
  expect(seen).not.toContain(BOB);
  expect(JSON.stringify(lastOp(participant))).toContain(ALICE);
  const replayed = JSON.stringify(replayForSocket(room, wsOf(viewer), op));
  expect(replayed).toContain('hidden-p');
  expect(replayed).not.toContain(ALICE);
  expect(JSON.stringify(replayForSocket(room, wsOf(participant), op))).toContain(ALICE);
});
