// What a person's file owes the index, sent when it has been quiet a moment: never more than leaves.ts lets out.
import { createSnapshotImageReaders } from '@liveworkspace/api-kit/snapshot-image-refs';
import {
  claimOutbox,
  drainIndexOutbox,
  dueOutboxRows,
  reportOwnerActivity,
  settleOutbox,
} from '@liveworkspace/index-app';
import { accountCredentials } from '../accounts';
import { indexService } from '../index-service';
import { reportPhotos } from '../media';
import type { RoomEnv } from '../types';
import { inboxActions, summaryOf } from './leaves';
import type { PersonStore } from './store';

export const OUTBOX = { table: 'outbox', itemColumn: 'person_id' };

const snapshotPhotos = createSnapshotImageReaders<RoomEnv>(
  (env) => env.DB,
  () => ({
    find: (text, into) => {
      for (const [, id] of text.matchAll(/"photo":"([\w-]{1,128})"/g)) into.add(id!);
    },
  }),
);

/** The photo they have now, and those a snapshot would bring back. */
async function pushPhotos(env: RoomEnv, store: PersonStore): Promise<void> {
  const { id, details } = store.head()!;
  await snapshotPhotos.scanSnapshotImages(env, id);
  const kept = await snapshotPhotos.keptSnapshotImageIds(env, id);
  await reportPhotos(env, id, [...new Set([...(details.photo ? [details.photo] : []), ...kept])]);
}

/** Whether any is left for the next one. */
export async function pushToIndex(env: RoomEnv, store: PersonStore): Promise<boolean> {
  const { id } = store.head()!;
  const now = Date.now();
  const rows = dueOutboxRows(await claimOutbox(env.DB, OUTBOX, id, now), now);
  const photos = rows.filter((row) => row.kind === 'media').map((row) => row.id);
  const forIndex = rows.filter((row) => row.kind !== 'media');
  const outcome = await drainIndexOutbox(id, forIndex, indexService.appClient(env), {
    collab: async (recordId) => {
      const held = store.record(recordId);
      const head = store.head()!;
      return {
        threads: [],
        actions: held ? inboxActions([held], head.teamId, now, head.details.actionsTo) : [],
      };
    },
    summary: async () => {
      const { savedAt, ownerId, details } = store.head()!;
      return {
        summary: summaryOf(store.count('records'), details),
        updatedAt: savedAt,
        ownerId,
      };
    },
    onSummary: (ownerId, at) => reportOwnerActivity(accountCredentials(env), ownerId, at),
  });
  if (photos.length > 0)
    await pushPhotos(env, store).then(
      () => outcome.done.push(...photos),
      (error: unknown) => outcome.failed.push({ ids: photos, error }),
    );
  await settleOutbox(env.DB, OUTBOX, id, rows, outcome, now);
  return outcome.more;
}
