// The gallery pictures an agent's Markdown places (docs/specs/024-agents/knowledgebase-for-agents.md "Pictures in a
// page's Markdown"; docs/specs/009-elements/images.md "Agents"): @liveworkspace/media's pictureLookup with this api's
// media client. Each `![alt](<gallery id>)` the page does not show yet must be a picture of the caller's gallery
// (their own, or a team's they are a joined member of). A picture the page already shows needs no check, so a page
// read and written back keeps every picture on it. An accepted suggestion's pictures were checked as its agent's
// person when it was made: they need only still be in the store.
import {
  callerGallery,
  pictureLookup,
  PLACED_PICTURES_MAX,
  type PictureLookup,
} from '@liveworkspace/media';
import { newPictureIds as idsNotShown, type Tab } from '@liveknowledge/document';
import { mediaClient, mediaOwner, rememberMediaOwner } from '../media';
import { teamsOf } from '../routes/images';
import type { DocumentRouteContext } from '../routes/context';
import type { DocumentEnv } from '../types';

export type { PictureLookup };

/** The most pictures one write may add that the page does not show yet. */
export const PAGE_NEW_PICTURES_MAX = PLACED_PICTURES_MAX;

/** The gallery ids the Markdown names (outside code) that the page does not show, each once, in order. */
export const newPictureIds = (markdown: string, shownOn?: Pick<Tab, 'elements'>): string[] =>
  idsNotShown(markdown, shownOn?.elements);

const lookupWith = (env: DocumentEnv, mayPlace: (owner: string) => Promise<boolean>) =>
  pictureLookup({
    media: mediaClient(env),
    mayPlace,
    seen: rememberMediaOwner,
    log: '[knowledge]',
  });

/**
 * The caller's gallery: a picture they own, or a team's they are a joined member of. Membership is the verified
 * account's, a token's included (as every team content read is: context.ts `verifiedUserId`), so an agent places
 * its person's team pictures as the person's editor does. A guest has no teams.
 */
export function galleryPictures(ctx: DocumentRouteContext, caller: string): PictureLookup {
  return lookupWith(
    ctx.env,
    callerGallery(() => mediaOwner(caller), ctx.verifiedUserId ? teamsOf(ctx, caller) : null),
  );
}

/** Any picture the store still holds: an accepted suggestion's, checked as its agent's person when it was made. */
export function storedPictures(env: DocumentEnv): PictureLookup {
  return lookupWith(env, async () => true);
}
