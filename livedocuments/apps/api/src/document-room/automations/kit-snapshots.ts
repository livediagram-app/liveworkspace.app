// A rule's snapshot steps on the document's own snapshots (blueprint automations.md "The kit": snapshots;
// liveworkspace/docs/specs/018-automations/automations.md "Revert to Snapshot"; docs/specs/013-workspace/snapshots.md).
// The platform's binding (@liveworkspace/automations/room kitSnapshots) over @liveworkspace/snapshots and the same
// door a person's requests use (document-snapshots.ts), so a rule's revert is the ordinary one: the safety snapshot
// first, the content replaced, the generation advanced, and every open editor closed onto the reverted document.
import { KINDS } from '@livedocuments/document/automations';
import {
  kitSnapshots as itemKitSnapshots,
  type ItemRoomKit,
} from '@liveworkspace/automations/room';
import {
  listSnapshots,
  revertToSnapshot,
  ruleSnapshotKeep,
  takeSnapshot,
} from '@liveworkspace/snapshots/server';
import type { OwnerScope } from '@liveworkspace/subscription';
import type { DocumentEnv } from '../../types';
import { documentSnapshotDoor } from '../document-snapshots';

// `owner`: the item's owner as its room names it (ItemTier `scope`), so a rule keeps what the owner's tier keeps, as a
// person's take and revert do (liveworkspace/docs/specs/014-snapshots/snapshots.md "With Pro on"); null where it
// names none, which keeps what a tier not known keeps.
export function kitSnapshots(
  env: DocumentEnv,
  documentId: string,
  owner: () => OwnerScope | null,
): ItemRoomKit['snapshots'] {
  const db = env.DOCUMENT_DB;
  const keep = (keptIds: readonly string[]) =>
    ruleSnapshotKeep(env, 'livedocuments.app', db, documentId, owner() ?? undefined, keptIds);
  const door = () => documentSnapshotDoor(env, documentId);
  return itemKitSnapshots({
    itemWord: KINDS.itemWord,
    list: () => listSnapshots(db, documentId),
    exportFile: () => door().exportFile(),
    kept: async () => (await door().kept?.()) ?? [],
    take: async (taken) =>
      takeSnapshot(db, {
        itemId: documentId,
        kind: 'manual',
        ...taken,
        ...(await keep(taken.keptIds)),
      }),
    revert: async (snapshotId, author) => {
      const d = door();
      const kept = await keep((await d.kept?.()) ?? []);
      return revertToSnapshot({ db, itemId: documentId, snapshotId, door: d, author, ...kept });
    },
  });
}
