import { describeLiveEmbedPictures } from '@liveworkspace/api-core/testing/embed-pictures-suite';
import { describeRoomAgents } from '@liveworkspace/api-core/testing/room-agents-suite';
import { describeRoomFanout } from '@liveworkspace/api-core/testing/room-fanout-suite';
import { describeRoomOrder } from '@liveworkspace/api-core/testing/room-order-suite';
import { describeRoomRoles } from '@liveworkspace/api-core/testing/room-roles-suite';
import { describeRoomScope } from '@liveworkspace/api-core/testing/room-scope-suite';
import { roomKit } from '@liveworkspace/api-core/testing/room-kit';
import { MAX_TAB_ID_LEN } from './design-room-rules';
import {
  DESIGN_FORMAT,
  MUTATION_OP_KINDS,
  PRESENCE_OP_KINDS,
  ROOM_OP_KINDS,
  SYSTEM_OP_KINDS,
} from '@livedesign/api-schema';
import { DesignRoom } from './design-room/design-room';
import type { Env } from './types';

const kit = roomKit({
  item: 'design',
  makeRoom: (state, env) => new DesignRoom(state as unknown as DurableObjectState, env as Env),
  seat: (session, ws, s) =>
    session.acceptSession(
      ws,
      s.role,
      s.tabScope ?? null,
      s.shareCode ?? null,
      s.personTag ?? null,
      s.pairing ?? null,
      null,
      null,
      null,
      s.collabKey ?? null,
      s.reactionPerson ?? null,
      s.apiToken ?? null,
    ),
  namesFromHello: true,
});

describeLiveEmbedPictures(kit);

describeRoomFanout(kit, {
  format: { format: DESIGN_FORMAT },
  keptAfterPurge: [],
  counted: 'Document',
  MAX_TAB_ID_LEN,
});
describeRoomRoles(kit, {
  kinds: { MUTATION_OP_KINDS, PRESENCE_OP_KINDS, ROOM_OP_KINDS, SYSTEM_OP_KINDS },
  withheld: ['drag-preview', 'follow'],
  audited: [['drag-preview']],
  presenceBody: () => ({ x: 1, y: 2, pan: { x: 1, y: 2 }, zoom: 1 }),
  drawn: 'square',
});
describeRoomOrder(kit, { ledgerKeeps: 'comments', shape: 'square' });
describeRoomScope(kit, { workbenches: true, comments: true, knowsPictures: true });
describeRoomAgents(kit, {
  locks: { docs: 'docs/specs/007-editor/live-app.md', by: 'editors' },
  viewersHold: false,
  components: true,
  shape: 'square',
});
