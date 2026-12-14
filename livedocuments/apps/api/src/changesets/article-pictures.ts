// The gallery pictures an agent's article write places (docs/specs/024-agents/pages-for-agents.md "Pictures in an
// article's Markdown"; docs/specs/009-elements/images.md "Agents"): @liveworkspace/media's pictureLookup with this api's
// media client. Each `![alt](<gallery id>)` the tab does not show yet must be a picture of the caller's gallery (their
// own, or a team's they are a joined member of). A picture the tab already shows needs no check, so an article read
// and written back keeps every picture in it.
import { callerGallery, pictureLookup, type PictureLookup } from '@liveworkspace/media';
import { mediaClient, mediaOwner, rememberMediaOwner } from '../media';
import { teamsOf } from '../routes/images';
import type { DocumentRouteContext } from '../routes/context';

export type { PictureLookup };

/**
 * The caller's gallery: a picture they own, or a team's they are a joined member of. Membership is the verified
 * account's, a token's included (as every team content read is: context.ts `verifiedUserId`), so an agent places its
 * person's team pictures as the person's editor does. A guest has no teams.
 */
export function galleryPictures(ctx: DocumentRouteContext, caller: string): PictureLookup {
  return pictureLookup({
    media: mediaClient(ctx.env),
    mayPlace: callerGallery(
      () => mediaOwner(caller),
      ctx.verifiedUserId ? teamsOf(ctx, caller) : null,
    ),
    seen: rememberMediaOwner,
    log: '[pages-agent]',
  });
}
