import { describeRoomClient } from '@liveworkspace/api-core/testing/room-client-suite';
import * as client from './room-client';
import type { ShapeElement, TabLedger } from '@livediagram/document';

// The room's answer: b cast at seq 5.
const ledger: TabLedger = {
  elements: { card: { responses: { b: { value: 'done', at: 1, seq: 5 } } } },
};

describeRoomClient({
  item: 'document',
  client: { ...client },
  shape: 'done-check',
  ledgerHolds: 'answers',
  ledger,
  ledgerId: 'b',
  mergedIds: (tab) => (tab.elements[0] as ShapeElement).responses?.map((r) => r.participantId),
});
