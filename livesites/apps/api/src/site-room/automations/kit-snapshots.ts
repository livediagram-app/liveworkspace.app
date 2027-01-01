// A rule's snapshot steps on the site's own snapshots (blueprint automations.md "The kit": snapshots;
// liveworkspace/docs/specs/018-automations/automations.md "Revert to Snapshot"; docs/specs/013-workspace/snapshots.md).
// The platform's binding (@liveworkspace/automations/room kitSnapshots) over @liveworkspace/snapshots and the same
// door a person's requests use (site-snapshots.ts), so a rule's revert is the ordinary one: the safety snapshot
// first, the content replaced, the generation advanced, and every open editor closed onto the reverted design.
import { KINDS } from '@livesites/design/automations';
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
import type { SiteEnv } from '../../types';
import { siteSnapshotDoor } from '../site-snapshots';

// `owner`: the item's owner as its room names it (ItemTier `scope`), so a rule keeps what the owner's tier keeps, as a
// person's take and revert do (liveworkspace/docs/specs/014-snapshots/snapshots.md "With Pro on"); null where it
// names none, which keeps what a tier not known keeps.
export function kitSnapshots(
  env: SiteEnv,
  siteId: string,
  owner: () => OwnerScope | null,
): ItemRoomKit['snapshots'] {
  const db = env.SITE_DB;
  const keep = (keptIds: readonly string[]) =>
    ruleSnapshotKeep(env, 'livesites.app', db, siteId, owner() ?? undefined, keptIds);
  const door = () => siteSnapshotDoor(env, siteId, null);
  return itemKitSnapshots({
    itemWord: KINDS.itemWord,
    list: () => listSnapshots(db, siteId),
    exportFile: () => door().exportFile(),
    kept: async () => (await door().kept?.()) ?? [],
    take: async (taken) =>
      takeSnapshot(db, {
        itemId: siteId,
        kind: 'manual',
        ...taken,
        ...(await keep(taken.keptIds)),
      }),
    revert: async (snapshotId, author) => {
      const d = door();
      const kept = await keep((await d.kept?.()) ?? []);
      return revertToSnapshot({ db, itemId: siteId, snapshotId, door: d, author, ...kept });
    },
  });
}
