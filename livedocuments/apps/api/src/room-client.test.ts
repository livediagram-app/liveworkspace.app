import { describeRoomClient } from '@liveworkspace/api-core/testing/room-client-suite';
import * as client from './room-client';
import type { ShapeElement, TabLedger } from '@livedocuments/document';
import { commentThreadOf } from './comments';

// The room's answer: a comment posted at seq 5.
const posted = { id: 'c1', text: 'Looks good', createdAt: 1, authorName: 'B', authorColor: '#00f' };
const ledger: TabLedger = {
  elements: { card: { comments: { adds: { c1: { comment: posted, seq: 5 } }, removes: {} } } },
};

describeRoomClient({
  item: 'document',
  client: { ...client, broadcastShareOp: null },
  shape: 'square',
  ledgerHolds: 'comments',
  ledger,
  ledgerId: 'c1',
  mergedIds: (tab) => commentThreadOf(tab.elements[0] as ShapeElement)?.comments?.map((c) => c.id),
});
