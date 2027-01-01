import {
  describeParticipantAdds,
  describeParticipantWrites,
} from '@liveworkspace/api-core/testing/room-participant-suite';
import { vi } from 'vitest';

// A Participant in the room (docs/specs/013-workspace/share-roles.md "Integrity"): content ops go through the
// participant content rule against what D1 holds and only the rule's result reaches anyone; dots, responses and
// ideas relay like an Editor's and reach D1 without one; everything else from a Participant is dropped.

vi.mock('./db', async (original) =>
  (await import('@liveworkspace/api-core/testing/room-participant-kit')).withTabStore(
    await original<typeof import('./db')>(),
  ),
);

import { DocumentRoom } from './document-room/document-room';
import { ANSWERS_FLUSH_MS } from './room-participant';

const participant = {
  item: 'document',
  makeRoom: (state: DurableObjectState, env: never) => new DocumentRoom(state, env),
  shape: 'rectangle',
};

describeParticipantAdds({
  ...participant,
  structure: [{ kind: 'poll-start', poll: {} }],
  editorOps: [],
  keepsStampedAdds: true,
  answersFlushMs: ANSWERS_FLUSH_MS,
});

describeParticipantWrites({ ...participant, writesWords: true });
