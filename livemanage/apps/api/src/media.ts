// liveworkspace's media service, where people's photos are kept (liveworkspace/docs/specs/006-media/media.md).
import { accountsFetch } from '@liveworkspace/auth-client';
import {
  createMediaClient,
  documentRefsSync,
  readsMyWorkPicture,
  readsTeamPicture,
  type GalleryTeamsReader,
  type MediaClient,
  type UploadItemGrantLike,
} from '@liveworkspace/media';
import { accountsTeamReader, createTeamAccess } from '@liveworkspace/index-app';
import { accountCredentials } from './accounts';
import type { RouteContext } from './routes/context';
import type { Env } from './types';

export const MEDIA_APP = 'livemanage.app';

/** Null where this deployment has no key, so photos are off. */
export function mediaClient(
  env: Pick<Env, 'MEDIA' | 'MEDIA_KEY' | 'MEDIA_URL'>,
): MediaClient | null {
  if (!env.MEDIA_KEY) return null;
  return createMediaClient({
    app: MEDIA_APP,
    key: env.MEDIA_KEY,
    url: env.MEDIA_URL,
    ...(env.MEDIA ? { fetch: accountsFetch(env.MEDIA) } : {}),
  });
}

const teamAccess = createTeamAccess();
export const teamsOf =
  (ctx: RouteContext, personId: string): GalleryTeamsReader =>
  (need) =>
    teamAccess.teamsOf(accountsTeamReader(accountCredentials(ctx.env)), personId, ctx.teams, need);

/** Whether the caller may put this picture on someone: it is in a gallery they can see, or the one the person is in. */
export async function mayUsePhoto(
  ctx: RouteContext,
  personId: string,
  photo: string,
  item: UploadItemGrantLike | null,
): Promise<boolean> {
  const owner = (await mediaClient(ctx.env)?.get(photo))?.owner;
  if (!owner) return false;
  return (
    owner === personId ||
    (await readsTeamPicture(owner, teamsOf(ctx, personId))) ||
    (await readsMyWorkPicture(owner, ctx.teams, async () => item))
  );
}

/** The daily run: every file has sent its photos as they changed, so the set is complete. Said daily, so a quiet app never
 *  holds the service's sweep of unused pictures up. */
export async function announcePhotos(env: Env): Promise<void> {
  const sent = await mediaClient(env)?.syncRefs({ documents: [], complete: true });
  if (sent && !sent.ok) console.error('[media] refs announce failed', sent.status);
}

/** Tells the service every photo a person's file names, so none of them is swept as unused. */
export async function reportPhotos(env: Env, id: string, photos: readonly string[]): Promise<void> {
  const sync = documentRefsSync(id, photos);
  const sent = sync && (await mediaClient(env)?.syncRefs(sync));
  if (sent && !sent.ok) throw new Error(`media: refs sync answered ${sent.status}`);
}
