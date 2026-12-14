// A rule's snapshot steps on the design's own snapshots (blueprint automations.md "The kit": snapshots;
// liveworkspace/docs/specs/018-automations/automations.md "Revert to Snapshot"; docs/specs/013-workspace/snapshots.md).
// The platform's binding (@liveworkspace/automations/room kitSnapshots) over @liveworkspace/snapshots and the same
// door a person's requests use (design-snapshots.ts), so a rule's revert is the ordinary one: the safety snapshot
// first, the content replaced, the generation advanced, and every open editor closed onto the reverted design.
import { KINDS } from '@livedesign/design/automations';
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
import type { DesignEnv } from '../../types';
import { designSnapshotDoor } from '../design-snapshots';

// `owner`: the item's owner as its room names it (ItemTier `scope`), so a rule keeps what the owner's tier keeps, as a
// person's take and revert do (liveworkspace/docs/specs/014-snapshots/snapshots.md "With Pro on"); null where it
// names none, which keeps what a tier not known keeps.
export function kitSnapshots(
  env: DesignEnv,
  designId: string,
  owner: () => OwnerScope | null,
): ItemRoomKit['snapshots'] {
  const db = env.DESIGN_DB;
  const keep = (keptIds: readonly string[]) =>
    ruleSnapshotKeep(env, 'livedesign.app', db, designId, owner() ?? undefined, keptIds);
  const door = () => designSnapshotDoor(env, designId);
  return itemKitSnapshots({
    itemWord: KINDS.itemWord,
    list: () => listSnapshots(db, designId),
    exportFile: () => door().exportFile(),
    kept: async () => (await door().kept?.()) ?? [],
    take: async (taken) =>
      takeSnapshot(db, {
        itemId: designId,
        kind: 'manual',
        ...taken,
        ...(await keep(taken.keptIds)),
      }),
    revert: async (snapshotId, author) => {
      const d = door();
      const kept = await keep((await d.kept?.()) ?? []);
      return revertToSnapshot({ db, itemId: designId, snapshotId, door: d, author, ...kept });
    },
  });
}
