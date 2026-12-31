// What a person's file owes the index, sent when it has been quiet a moment: never more than leaves.ts lets out.
import {
  claimOutbox,
  drainIndexOutbox,
  dueOutboxRows,
  reportOwnerActivity,
  settleOutbox,
} from '@liveworkspace/index-app';
import { accountCredentials } from '../accounts';
import { indexService } from '../index-service';
import type { RoomEnv } from '../types';
import { inboxActions, summaryOf } from './leaves';
import type { PersonStore } from './store';

export const OUTBOX = { table: 'outbox', itemColumn: 'person_id' };

/** Whether any is left for the next one. */
export async function pushToIndex(env: RoomEnv, store: PersonStore): Promise<boolean> {
  const { id } = store.head()!;
  const now = Date.now();
  const rows = dueOutboxRows(await claimOutbox(env.DB, OUTBOX, id, now), now);
  const outcome = await drainIndexOutbox(id, rows, indexService.appClient(env), {
    collab: async (recordId) => {
      const held = store.record(recordId);
      return {
        threads: [],
        actions: held ? inboxActions([held], store.head()!.teamId, now) : [],
      };
    },
    summary: async () => {
      const { savedAt, ownerId } = store.head()!;
      return { summary: summaryOf(store.count('records')), updatedAt: savedAt, ownerId };
    },
    onSummary: (ownerId, at) => reportOwnerActivity(accountCredentials(env), ownerId, at),
  });
  await settleOutbox(env.DB, OUTBOX, id, rows, outcome, now);
  return outcome.more;
}
