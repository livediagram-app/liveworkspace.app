import {
  describeParticipantAdds,
  describeParticipantWrites,
} from '@liveworkspace/api-core/testing/room-participant-suite';
import {
  frames,
  ME,
  ops,
  participantRoom,
  send,
  sticky,
  tabStore,
} from '@liveworkspace/api-core/testing/room-participant-kit';
import { describe, expect, it, vi } from 'vitest';

// A Participant in the room (docs/specs/013-workspace/share-roles.md "Integrity"): content ops go through the
// participant content rule against what D1 holds and only the rule's result reaches anyone; everything else from a
// Participant is dropped.

vi.mock('./db', async (original) =>
  (await import('@liveworkspace/api-core/testing/room-participant-kit')).withTabStore(
    await original<typeof import('./db')>(),
  ),
);

import { DesignRoom } from './design-room/design-room';

const participant = {
  item: 'design',
  makeRoom: (state: DurableObjectState, env: never) => new DesignRoom(state, env),
  shape: 'rectangle',
};

describeParticipantAdds({
  ...participant,
  structure: [],
  editorOps: [],
  keepsStampedAdds: true,
  answersFlushMs: null,
});

describeParticipantWrites({ ...participant, writesWords: true });

const { newRoom } = participantRoom(participant);

describe('DesignRoom: a Participant adds and writes', () => {
  it('answers a main from another tab it kept out, so the save is not tried for ever', async () => {
    const { room, join } = newRoom();
    const sql = { exec: () => ({ toArray: () => [{ hit: 1 }] }) };
    Object.assign(room.state.storage, { sql });
    Object.assign(room, { storedSchema: () => true });
    const editor = join('E', 'edit');
    const part = join('P', 'participate', ME);
    part.attachment = { ...(part.attachment as object), tabScope: 't1' };
    const element = { ...sticky('n'), componentId: 'foreign' };
    await send(room, part, { kind: 'el', tabId: 't1', op: { kind: 'add', element, at: 2 } }, 9);
    expect(tabStore.writes).toBe(0);
    expect(ops(editor)).toEqual([]);
    // Answered first, so the save is done with it, then what is stored comes back.
    expect(frames(part).map((f) => [f.kind, f.ref ?? f.resync])).toEqual([
      ['cursor', 9],
      ['catchup', true],
    ]);
  });
});
