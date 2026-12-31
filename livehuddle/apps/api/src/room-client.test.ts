import { describeRoomClient } from '@liveworkspace/api-core/testing/room-client-suite';
import * as client from './room-client';
import type { ShapeElement, TabLedger } from '@livehuddle/document';

// The room's answer: a comment added at seq 5.
const ledger: TabLedger = {
  elements: {
    card: {
      comments: {
        adds: {
          c1: {
            comment: {
              id: 'c1',
              text: 'Ship it',
              createdAt: 1,
              authorName: 'Bea',
              authorColor: '#f00',
            },
            seq: 5,
          },
        },
        removes: {},
      },
    },
  },
};

describeRoomClient({
  item: 'document',
  client: { ...client, relayElementDelta: null },
  shape: 'signpost',
  ledgerHolds: 'comments',
  ledger,
  ledgerId: 'c1',
  mergedIds: (tab) => (tab.elements[0] as ShapeElement).commentThread?.comments?.map((c) => c.id),
});
