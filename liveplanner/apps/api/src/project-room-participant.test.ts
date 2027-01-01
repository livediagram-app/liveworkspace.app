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
// participant content rule against what D1 holds and only the rule's result reaches anyone; dots, responses and
// ideas relay like an Editor's and reach D1 without one; everything else from a Participant is dropped.

vi.mock('./db', async (original) =>
  (await import('@liveworkspace/api-core/testing/room-participant-kit')).withTabStore(
    await original<typeof import('./db')>(),
  ),
);

import { RoomScopedStructure } from './room-scoped-structure';
import { PlanRoom } from './plan-room/plan-room';
import { ANSWERS_FLUSH_MS } from './room-participant';

const participant = {
  item: 'project',
  makeRoom: (state: DurableObjectState, env: never) => new PlanRoom(state, env),
  shape: 'rectangle',
};

describeParticipantAdds({
  ...participant,
  structure: [
    {
      kind: 'tab-meta',
      tabId: 't1',
      patch: { form: { v: 1, heading: 'x', sections: [] } },
      formPatch: { set: { heading: 'x' } },
    },
  ],
  editorOps: [
    {
      kind: 'tab-meta',
      tabId: 't1',
      patch: { form: { v: 1, heading: 'x', sections: [] } },
      formPatch: { set: { heading: 'x' } },
    },
  ],
  keepsStampedAdds: true,
  answersFlushMs: ANSWERS_FLUSH_MS,
});

describeParticipantWrites({ ...participant, writesWords: true });

const { newRoom } = participantRoom(participant);

describe('PlanRoom: a Participant adds and writes', () => {
  it('answers a picture from another tab it kept out, so the save is not tried for ever', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const { room, join } = newRoom();
    const scoped = new RoomScopedStructure(
      async () => null,
      async (_plan, _scope, ids) => ids.includes('foreign'),
    );
    Object.assign(room, { scopedStructure: scoped });
    const editor = join('E', 'edit');
    const part = join('P', 'participate', ME);
    part.attachment = { ...(part.attachment as object), tabScope: 't1' };
    const element = { ...sticky('n'), type: 'image', imageId: 'foreign' };
    await send(room, part, { kind: 'el', tabId: 't1', op: { kind: 'add', element, at: 2 } }, 9);
    await scoped.settled();
    expect(tabStore.writes).toBe(0);
    expect(ops(editor)).toEqual([]);
    // Answered first, so the save is done with it, then what is stored comes back.
    expect(frames(part).map((f) => [f.kind, f.ref ?? f.resync])).toEqual([
      ['cursor', 9],
      ['catchup', true],
    ]);
  });
});
