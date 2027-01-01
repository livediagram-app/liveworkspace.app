// Snapshots: a person's whole file as it stood, taken and put back by whoever may edit it
// (liveworkspace/docs/specs/004-index/snapshots.md).
import { readSnapshot, writeFile } from '@livepeople/people';
import { KINDS } from '@livepeople/people/automations';
import {
  keptSnapshots,
  kitSnapshots,
  silently,
  type ItemRoomKit,
} from '@liveworkspace/automations/room';
import {
  listSnapshots,
  revertToSnapshot,
  ruleSnapshotKeep,
  takeSnapshot,
  type SnapshotDoor,
} from '@liveworkspace/snapshots/server';
import type { OwnerScope } from '@liveworkspace/subscription';
import type { RoomEnv } from '../types';
import type { PersonStore } from './store';

export const snapshotDoor = (env: RoomEnv, store: PersonStore): SnapshotDoor => ({
  exportFile: async () => writeFile(store.file()),
  replaceContent: async (text) => {
    const file = readSnapshot(text);
    if (!file) return 'invalid';
    await silently(env, async () => store.restore(file, Date.now()));
    return 'ok';
  },
  kept: () => keptSnapshots(env),
});

export function ruleSnapshots(
  env: RoomEnv,
  store: PersonStore,
  itemId: string,
  owner: OwnerScope | null,
): ItemRoomKit['snapshots'] {
  const db = env.DB;
  const door = snapshotDoor(env, store);
  const kept = () => keptSnapshots(env);
  const keep = async () =>
    ruleSnapshotKeep(env, 'livepeople.app', db, itemId, owner ?? undefined, kept());
  return kitSnapshots({
    itemWord: KINDS.itemWord,
    list: () => listSnapshots(db, itemId),
    exportFile: door.exportFile,
    kept,
    take: async (taken) =>
      takeSnapshot(db, { itemId, kind: 'manual', ...taken, ...(await keep()) }),
    revert: async (snapshotId, author) =>
      revertToSnapshot({ db, itemId, snapshotId, door, author, ...(await keep()) }),
  });
}
