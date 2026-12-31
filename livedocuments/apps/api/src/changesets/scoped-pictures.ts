// The pictures a tab-scoped grant's changeset or revert may place (docs/specs/009-elements/images.md "A tab-scoped
// writer places only its own pictures"): those its tab already shows and the writer's own uploads, as a scoped save.
import type { Tab } from '@livedocuments/document';
import { foreignImageIds, foreignImageRefusal } from '@liveworkspace/api-kit/image-refs';
import type { GalleryTeamClaim } from '@liveworkspace/media';
import { imageOwners } from '../db/image-grants';
import { mediaOwner } from '../media';
import type { DocumentEnv } from '../types';
import { changesetLog } from '@liveworkspace/api-kit/changeset-log';

/** The refusal of a write leaving `next` where `stored` was, or null. A write naming no new picture asks nothing. */
export async function scopedPictureRefusal(
  env: DocumentEnv,
  writer: string,
  // The writer's teams, as their token names them: which space is their own.
  teams: readonly GalleryTeamClaim[] | null,
  stored: Tab,
  next: Tab,
): Promise<ReturnType<typeof foreignImageRefusal> | null> {
  const foreign = await foreignImageIds({
    body: next,
    stored,
    ownersOf: (ids) => imageOwners(env, ids),
    writer: () => mediaOwner(writer),
    teams,
  });
  if (foreign.size === 0) return null;
  changesetLog('info', '[changeset] foreign-picture', { tabId: stored.id, pictures: foreign.size });
  return foreignImageRefusal();
}
