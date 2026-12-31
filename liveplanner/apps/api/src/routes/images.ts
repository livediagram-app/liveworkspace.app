// /api/images: the pictures of Image fields (docs/specs/026-plan/item-types.md "Image fields"), an upload for one
// plan, the check of which pictures were uploaded for it (an agent's, before it places them) and the auth-gated byte
// read. The pictures live in liveworkspace's media service
// (liveworkspace/docs/specs/006-media/media.md, src/media.ts), in their uploader's gallery: this route keeps who may
// upload for a plan and who may see what, and the service keeps the bytes, the dedupe and the caps. Each plan
// records the pictures uploaded for it (plan-room/image-grants.ts). The person's own gallery is listed here only for
// a form's picture picker (Your Images), which then claims one for the plan. The Explorer's Image Gallery reads this
// api too (its list, usage and delete, and its team galleries), through the door every app's api answers it with
// (@liveworkspace/api-kit image-gallery, liveworkspace/docs/specs/006-media/media.md "Team galleries", Work Tracker
// 1612), never another app's api, which would refuse liveplanner's token.

import { ownSpaceIdOf, ownSpaceOf } from '@liveworkspace/api-schema/own-space';
import {
  IMAGE_GRANT_CHECK_MAX,
  levelAtLeast,
  type GrantedImage,
  type ImageGrantsResponse,
} from '@liveplanner/api-schema';
import {
  ACCEPTED_IMAGE_TYPES,
  IMAGE_SOURCE_HEADER,
  imageSourceOf,
  imageTooLargeBody,
  ORIGINAL_NAME_MAX,
  readsTeamPicture,
  ownsPicture,
  requestGalleryOf,
  type GalleryTeamsReader,
  type MediaClient,
  notPictureHeaders,
  ownerSinceMoved,
} from '@liveworkspace/media';
import {
  galleryDeleteAnswer,
  galleryListAnswer,
  galleryUsageAnswer,
  type GalleryAnswer,
  type GalleryCaller,
} from '@liveworkspace/api-kit/image-gallery';
import { accountsTeamReader, createTeamAccess } from '@liveworkspace/index-app';
import { accountCredentials } from '../auth/accounts';
import { indexFor } from '../index-service';
import { imageUploadAllowance, readImageUpload } from '@liveworkspace/api-kit/image-upload';
import {
  imageSummary,
  MEDIA_APP,
  mediaClient,
  mediaImageOwner,
  mediaOwner,
  rememberMediaOwner,
} from '../media';
import { IMAGE_ID_MAX } from '../plan-room/image-grants';
import { planRoom } from '../plan-client';
import {
  badRequest,
  CORS_HEADERS,
  forbidden,
  imagesUnavailable,
  json,
  notFound,
} from '../responses';
import {
  COMMUNITY_CONTENT,
  grantCallerOf,
  grantOn,
  readBody,
  requireOwner,
  type RouteContext,
} from './context';
import { resolvePlanGrant } from './plan-grant';
import { mintUploadUrl, putUpload } from './image-upload-url';
import { foreignImageIds } from './scoped-images';
import type { PlanGrant } from '../index-service';

// The longest plan id `p` takes, as the plan routes (routes/projects.ts).
const PLAN_ID_MAX = 200;

// A team's gallery (media.md "Team galleries"): every member sees, uploads to and places from it; its admins delete.
// The caller's teams are their token's claim, and accounts' answer when the claim lacks the team in question (one
// joined since), remembered a moment (@liveworkspace/index-app createTeamAccess), as on every app's api.
const teamAccess = createTeamAccess();
const teamsOf =
  (ctx: RouteContext, person: string): GalleryTeamsReader =>
  (need) =>
    teamAccess.teamsOf(
      accountsTeamReader(accountCredentials(ctx.env)),
      person,
      ctx.teams ?? null,
      need,
    );

// `?team=` is a person's or their token's, never a workbench session's (it reaches its one plan only).
const teamParam = (ctx: RouteContext): string | null =>
  ctx.workbench ? null : ctx.url.searchParams.get('team') || null;

// Without the service (no MEDIA_KEY) every route answers 503, so the editor says uploads aren't available here.
export async function handleImages(ctx: RouteContext): Promise<Response> {
  const { request, segments } = ctx;
  const media = mediaClient(ctx.env);
  if (!media) return imagesUnavailable();
  if (segments.length === 2 && request.method === 'POST') return upload(ctx, media);
  if (segments.length === 2 && request.method === 'GET') return gallery(ctx, media);
  if (segments.length === 3 && segments[2] === 'usage' && request.method === 'GET') {
    return usage(ctx, media);
  }
  if (segments.length === 3 && segments[2] && request.method === 'DELETE') {
    return remove(ctx, media, segments[2]);
  }
  if (
    segments.length === 4 &&
    segments[3] === 'claim' &&
    segments[2] &&
    request.method === 'POST'
  ) {
    return claim(ctx, media, segments[2]);
  }
  if (segments.length === 3 && segments[2] === 'grants' && request.method === 'POST') {
    return grants(ctx, media);
  }
  // An agent's upload URL (routes/image-upload-url.ts): minted, then the PUT of the bytes it names.
  if (segments.length === 3 && segments[2] === 'upload-url' && request.method === 'POST') {
    return mintUploadUrl(ctx, { refusedUpload, serviceAnswer });
  }
  if (segments.length === 4 && segments[2] === 'upload' && segments[3]) {
    return request.method === 'PUT'
      ? putUpload(ctx, media, segments[3], { serviceAnswer })
      : notFound();
  }
  if (segments.length === 3 && segments[2] && request.method === 'GET') {
    return read(ctx, media, segments[2]);
  }
  return notFound();
}

// A project-scope workbench session (docs/specs/013-workspace/workbench-embeds.md) reaches its own plan only, and
// never takes the owner shortcut, so it cannot walk its owner's gallery by id.
const projectSession = (ctx: RouteContext) =>
  ctx.workbench?.scope === 'project' ? ctx.workbench : null;

// POST /api/images?p={planId}: upload a picture for an Image field of plan `p`. Body: the raw image bytes. The
// caller must be able to write that plan's cards (an Editor or a Participant; a Viewer is refused). The declared
// type and length are checked here first, so a refused file never leaves this Worker; the service checks the type
// against the bytes, dedupes, caps the gallery and strips JPEG metadata. The plan then records a grant for the
// picture, so it serves it to everyone who may read the plan. Without `p` (an offline plan, which the server
// does not hold) the picture only goes into the uploader's gallery, and only they read it.
async function upload(ctx: RouteContext, media: MediaClient): Promise<Response> {
  const { request, env, url } = ctx;
  const owner = requireOwner(ctx);
  if (owner instanceof Response) return owner;
  const planId = url.searchParams.get('p') || null;
  const session = projectSession(ctx);
  if (session ? planId !== session.projectId : planId !== null && planId.length > PLAN_ID_MAX) {
    return notFound();
  }
  // `?team=` (the Explorer's team Gallery): that team's gallery, for a member. A plan's picture stays its uploader's
  // (media.md "Team galleries": liveplanner), so a plan and a team are never named together.
  const team = teamParam(ctx);
  if (team !== null && planId !== null) return badRequest('name a plan or a team, not both');
  const declaredType = (request.headers.get('Content-Type') ?? '').toLowerCase();
  if (!(ACCEPTED_IMAGE_TYPES as readonly string[]).includes(declaredType)) {
    return json(
      { error: 'unsupported_type', acceptedTypes: ACCEPTED_IMAGE_TYPES },
      { status: 415 },
    );
  }
  const declaredLen = Number(request.headers.get('Content-Length') ?? '0');
  if (!Number.isFinite(declaredLen) || declaredLen <= 0) {
    return badRequest('missing or invalid Content-Length');
  }
  // The largest image this caller may send: 10 MB, or with Pro on the better of their own tier and the tier of the
  // owner of plan `p` (liveworkspace/docs/specs/006-media/media.md "With Pro on"; item-types.md "Image fields"). Read
  // from their entitlements and the index's grant, never from the request, and checked before a byte of the body is
  // read. The grant is read once, for the limit and for who may upload.
  let grantRead: ReturnType<typeof resolvePlanGrant> | undefined;
  const grantOf = (plan: string) => (grantRead ??= resolvePlanGrant(ctx, plan));
  const own = await mediaOwner(owner);
  const teamGallery =
    team === null ? null : await requestGalleryOf({ own, team, teams: teamsOf(ctx, owner) });
  if (team !== null && !teamGallery) return notFound();
  // The gallery it goes to: the team's (whose Image Storage it counts against), or the uploader's own.
  const named = teamGallery?.owner ?? own;
  const allowance = await imageUploadAllowance(env, MEDIA_APP, named, async () => {
    const grant = planId === null ? null : await grantOf(planId);
    return grant && !(grant instanceof Response) ? grant : null;
  });
  if (declaredLen > allowance.maxBytes) {
    return json(imageTooLargeBody(allowance, declaredLen), { status: 413 });
  }
  if (planId !== null) {
    const refused = await refusedUpload(ctx, planId, grantOf(planId));
    if (refused) return refused;
  }
  // The hash shortcut answers a bare hash with the gallery row without reading a byte, so only the owner's own
  // editor sends it: a workbench session or an API token acts for the owner without being them, and could probe
  // the gallery for any file it can hash. They upload the body, and the service still dedupes on its real hash.
  const headerSha = (request.headers.get('X-Image-Sha256') ?? '').toLowerCase();
  const sha256 =
    !ctx.workbench && !ctx.token && /^[0-9a-f]{64}$/.test(headerSha) ? headerSha : null;
  // Read whole (at most the limit checked above) so the service gets an exact length. Content-Length is the client's
  // word; the body is the truth.
  const bytes = await readImageUpload(request, allowance);
  if (!bytes) return json(imageTooLargeBody(allowance, null), { status: 413 });
  const uploaded = await media.upload({
    owner: named,
    // Who is asking, so a picture of their own from before their space was an ordinary one is found again.
    viewer: own,
    // The plan's owner, for the service to read its tier beside the uploader's. Only with Pro on.
    ...(allowance.itemOwner ? { itemOwner: allowance.itemOwner } : {}),
    bytes,
    contentType: declaredType,
    byteSize: bytes.byteLength,
    width: Number(request.headers.get('X-Image-Width') ?? '0'),
    height: Number(request.headers.get('X-Image-Height') ?? '0'),
    originalName: originalNameOf(request.headers.get('X-Image-Original-Name')),
    sha256,
    // An API token's upload names its tool (the MCP's upload_image, the CLI's `image add`) so the gallery can say
    // Made by AI (liveworkspace/docs/specs/006-media/media.md "Uploaded by a tool"); the editor never sends one.
    source: ctx.token ? imageSourceOf(request.headers.get(IMAGE_SOURCE_HEADER)) : null,
    // A plan the server holds claims the picture, so the media sweep keeps it until that plan reports it gone. An offline
    // plan names none (media.md "Uploads").
    document: planId,
  });
  if (!uploaded.ok) return serviceAnswer(uploaded);
  const { image, deduped } = uploaded.value;
  rememberMediaOwner(image.id, named);
  if (planId !== null) await planRoom(env, planId).grantImage(image.id);
  const held = teamGallery?.team;
  return json({
    image: imageSummary(image),
    deduped,
    // Their own space's gallery is the one that names no team, as it always was: `own` says its name.
    ...(held && held.id !== ownSpaceIdOf(owner, ctx.teams)
      ? { team: { id: held.id, name: held.name } }
      : { own: ownSpaceOf(ctx.teams) ?? undefined }),
  });
}

// POST /api/images/grants?p={planId}: which of `ids` were uploaded for plan `p`, each with its upload's name, size and
// type as the service keeps them: what an agent may place on the plan's cards, checked before a card is written
// (docs/specs/015-api/mcp-server.md §4.5b), and what an Attachments entry is made from. Body `{ ids }`, at most
// IMAGE_GRANT_CHECK_MAX. The caller must be able to write the plan's cards, as for an upload. An id the plan holds no
// grant for, or one the service no longer has, is left out of the answer.
async function grants(ctx: RouteContext, media: MediaClient): Promise<Response> {
  const owner = requireOwner(ctx);
  if (owner instanceof Response) return owner;
  const planId = ctx.url.searchParams.get('p') || null;
  const session = projectSession(ctx);
  // The plan is the question's subject: without it there is nothing to ask (400); one it can't be is a plan not found.
  if (!planId) return badRequest('p must name the plan the pictures are for');
  if (planId.length > PLAN_ID_MAX || (session && planId !== session.projectId)) return notFound();
  const body = await readBody(ctx);
  if (body instanceof Response) return body;
  const ids = body['ids'];
  if (
    !Array.isArray(ids) ||
    ids.length > IMAGE_GRANT_CHECK_MAX ||
    !ids.every((id) => typeof id === 'string' && id.length > 0 && id.length <= IMAGE_ID_MAX)
  ) {
    return badRequest(`ids must be a list of at most ${IMAGE_GRANT_CHECK_MAX} image ids`);
  }
  const held = await uploaderOn(ctx, planId);
  if (held instanceof Response) return held;
  let granted = await planRoom(ctx.env, planId).grantedImages(ids as string[]);
  // A tab-scoped caller hears only of the pictures its tab already shows or that it uploaded (items.md "What a
  // tab-scoped writer places"), never of another tab's.
  if (held.tabScope !== null && granted.length > 0) {
    const foreign = new Set(
      await foreignImageIds(
        ctx.env,
        planId,
        held.tabScope,
        { id: owner, teams: ctx.teams ?? null },
        granted,
      ),
    );
    granted = granted.filter((id) => !foreign.has(id));
  }
  // One service read a granted picture, in parallel: a call's pictures are few (IMAGE_GRANT_CHECK_MAX at most).
  const records = await Promise.all(granted.map((id) => media.get(id)));
  const images = records.flatMap((r): GrantedImage[] =>
    r
      ? [
          {
            id: r.image.id,
            name: r.image.originalName ?? null,
            size: r.image.byteSize,
            type: r.image.contentType,
          },
        ]
      : [],
  );
  if (images.length < ids.length) {
    // Which way each was left out: no grant (uploaded for another plan, or only to a gallery), or a grant the service
    // did not answer for (a picture gone, or a service this api could not reach: Work Tracker 1718).
    console.info('[images] grant check left ids out', {
      planId,
      asked: ids.length,
      held: images.length,
      ungranted: new Set(ids as string[]).size - granted.length,
      unanswered: granted.length - images.length,
    });
  }
  return json({ images } satisfies ImageGrantsResponse);
}

// The caller's hold on the plan through `grant`, as the plan's own doors read it. A grant through the plan's
// Community post's link (docs/specs/025-community/community.md "Viewing a post's plan") holds the plan to view, its
// cards' pictures included, while the post is open, and nothing once it is not; the plan's room says which.
async function heldOn(ctx: RouteContext, planId: string, grant: PlanGrant | null) {
  if (!grant) return null;
  const community = grant.shareCode ? await planRoom(ctx.env, planId).community() : null;
  return grantOn({ ...ctx, grant, community }, planId, COMMUNITY_CONTENT);
}

// Who may upload for a plan: whoever may write its cards, by the index's grant, as every item write checks it
// (routes/item-route-kit.ts). Cards are the plan's, not a tab's, so a Participant confined to one tab uploads for
// the cards it shows too. Null lets the upload on; otherwise the refusal to answer.
async function refusedUpload(
  ctx: RouteContext,
  planId: string,
  // A grant read the caller already made for this plan (the upload's, for its limit).
  read: ReturnType<typeof resolvePlanGrant> = resolvePlanGrant(ctx, planId),
): Promise<Response | null> {
  const held = await uploaderOn(ctx, planId, read);
  return held instanceof Response ? held : null;
}

// The caller's hold on the plan when it may upload for it (its tab scope with it), or the refusal to answer.
async function uploaderOn(
  ctx: RouteContext,
  planId: string,
  read: ReturnType<typeof resolvePlanGrant> = resolvePlanGrant(ctx, planId),
): Promise<NonNullable<ReturnType<typeof grantOn>> | Response> {
  const grant = await read;
  if (grant instanceof Response) return grant;
  const held = await heldOn(ctx, planId, grant);
  if (!held) return notFound();
  if (levelAtLeast(held.role, 'participate')) return held;
  console.info('[images] upload refused below Participant', { planId });
  return forbidden();
}

// GET /api/images/{id}?p={planId}: the picture's bytes, to its uploader (as the service names them), or to anyone
// who may read plan `p` (its owner, its team, and every share role) when that plan serves it: it holds a grant for
// it and one of its cards holds the id, for a tab-scoped grant a card its tab shows (docs/specs/026-plan/items.md
// "Who sees the bytes"). Anything else answers 404, so an id reveals nothing.
async function read(ctx: RouteContext, media: MediaClient, imageId: string): Promise<Response> {
  if (imageId.length > IMAGE_ID_MAX) return notFound();
  const session = projectSession(ctx);
  const caller = ctx.resolveOwner();
  let allowed = false;
  if (!session && caller !== null) {
    const imageOwner = await mediaImageOwner(media, imageId);
    if (imageOwner === '') return notFound();
    allowed = imageOwner === (await mediaOwner(caller));
    // A team's picture, read by one of its members, as an owner reads their own (media.md "Team galleries"). Only a
    // `team:` owner asks for the caller's teams.
    if (!allowed && ctx.accountUserId) {
      allowed = await readsTeamPicture(imageOwner, teamsOf(ctx, caller));
      // One that followed its file to a space since it was remembered (media.md "Pictures follow their file").
      const now = allowed ? null : await ownerSinceMoved(media, imageId, null, imageOwner);
      allowed ||= now !== null && (await readsTeamPicture(now, teamsOf(ctx, caller)));
    }
  }
  const planId = ctx.url.searchParams.get('p');
  if (!allowed && planId && planId.length <= PLAN_ID_MAX) {
    if (!session || planId === session.projectId) {
      const grant = await resolvePlanGrant(ctx, planId);
      const held = grant instanceof Response ? null : await heldOn(ctx, planId, grant);
      if (held) {
        allowed = await planRoom(ctx.env, planId).servesImage(imageId, held.tabScope);
        if (!allowed) console.warn('[images] not served by plan', { planId, imageId });
      }
    }
  }
  if (!allowed) return notFound();
  const object = await media.bytes(imageId);
  if (!object?.body) return notFound();
  const headers = new Headers(CORS_HEADERS);
  headers.set('Content-Type', object.contentType);
  // Private cache: each reader keeps their own copy, never a shared CDN's. An image's bytes never change under its
  // id, so the copy stays right.
  headers.set('Cache-Control', 'private, max-age=31536000, immutable');
  // The stored type is the sniffed one; never let a browser re-guess it.
  headers.set('X-Content-Type-Options', 'nosniff');
  // Anything not a picture (a PDF an email brought) is a download, sandboxed should it be opened at its address: it
  // never runs as this origin's page (email-to-board blueprint "Security and trust").
  for (const [name, value] of Object.entries(notPictureHeaders(object.contentType)))
    headers.set(name, value);
  return new Response(object.body, { headers });
}

// GET /api/images[?team=]: the person's own gallery, every app's pictures, newest first (docs/specs/030-forms/forms.md
// "Cover": a form's picture picker's Your Images; and the Explorer's Image Gallery), or a team's for a member, with
// `space` saying whether they are its admin. Only the person themself: never a workbench session or an API token,
// which act for them without being them (no liveplanner tool reads the gallery).
async function gallery(ctx: RouteContext, media: MediaClient): Promise<Response> {
  const caller = await galleryCallerOf(ctx);
  if (caller instanceof Response) return caller;
  return answerOf(
    await galleryListAnswer({ media, caller, onListed: rememberMediaOwner }),
    PRIVATE,
  );
}

// GET /api/images/usage[?team=]: the Gallery's Used in, every app's items that place each picture (plans' Image
// fields, Attachments and form pictures among them, as each plan reports its pictures to the media service), named
// through the index in batches of 200 ids, never a read per plan (media.md "Usage"). The person themself only.
async function usage(ctx: RouteContext, media: MediaClient): Promise<Response> {
  const caller = await galleryCallerOf(ctx);
  if (caller instanceof Response) return caller;
  // The index, asked only when some picture is placed.
  const index = () => {
    const client = indexFor(ctx.env, grantCallerOf(ctx));
    return client ? async (ids: string[]) => (await client.lookupItems(ids)).items : null;
  };
  return answerOf(await galleryUsageAnswer({ media, caller, index }), PRIVATE);
}

// DELETE /api/images/{id}[?team=]: the person's own picture, or a team's by its admins alone (media.md "Team
// galleries"). Cards and forms that hold it show a broken picture. The person themself only.
async function remove(ctx: RouteContext, media: MediaClient, imageId: string): Promise<Response> {
  if (imageId.length > IMAGE_ID_MAX) return notFound();
  const caller = await galleryCallerOf(ctx);
  if (caller instanceof Response) return caller;
  return answerOf(await galleryDeleteAnswer({ media, caller, imageId }));
}

const PRIVATE = { 'Cache-Control': 'private, no-store' };

// The gallery's caller: the person themself, signed in or a guest, never a workbench session or an API token.
async function galleryCallerOf(ctx: RouteContext): Promise<GalleryCaller | Response> {
  if (ctx.workbench || ctx.token) return forbidden();
  const owner = requireOwner(ctx);
  if (owner instanceof Response) return owner;
  return {
    person: owner,
    own: await mediaOwner(owner),
    team: teamParam(ctx),
    space: ownSpaceOf(ctx.teams),
    teams: teamsOf(ctx, owner),
  };
}

// The door's answer as this api's Response.
function answerOf(answer: GalleryAnswer, headers?: Record<string, string>): Response {
  if (answer.unavailable) return imagesUnavailable();
  if (answer.notFound) return notFound();
  return json(answer.body, { status: answer.status, ...(headers ? { headers } : {}) });
}

// POST /api/images/{id}/claim?p={planId}: a picture already in the person's gallery taken for plan `p` (a form's
// cover or picture block chosen from Your Images), as an upload of the same bytes would be: the plan records a grant,
// so it serves the picture to everyone who may read it and reports it to the media sweep. The caller must own the
// picture and be able to upload for the plan (a Participant at least).
async function claim(ctx: RouteContext, media: MediaClient, imageId: string): Promise<Response> {
  if (ctx.workbench || ctx.token) return forbidden();
  if (imageId.length > IMAGE_ID_MAX) return notFound();
  const owner = requireOwner(ctx);
  if (owner instanceof Response) return owner;
  const planId = ctx.url.searchParams.get('p');
  if (!planId || planId.length > PLAN_ID_MAX) return badRequest('p must name the plan');
  const imageOwner = await mediaImageOwner(media, imageId);
  const own = await mediaOwner(owner);
  if (imageOwner === '' || !(await ownsPicture(imageOwner, own, teamsOf(ctx, owner))))
    return notFound();
  const refused = await refusedUpload(ctx, planId);
  if (refused) return refused;
  await planRoom(ctx.env, planId).grantImage(imageId);
  return json({ ok: true });
}

// A refusal from the service, passed on as it came (a full gallery, an unsupported file), except one about this
// api's own key or the service itself, which the editor can do nothing about.
function serviceAnswer(failed: { status: number; body: Record<string, unknown> }): Response {
  if (failed.status === 401 || failed.status >= 500) {
    console.error('[images] media service answered', failed.status, failed.body);
    return imagesUnavailable();
  }
  return json(failed.body, { status: failed.status });
}

/** The uploaded file's own name: percent-encoded by the editor (a header is Latin-1 only), read raw when it does
 *  not decode, cut to ORIGINAL_NAME_MAX characters. Null when none was sent. */
export function originalNameOf(header: string | null): string | null {
  if (header === null) return null;
  let name = header;
  try {
    name = decodeURIComponent(header);
  } catch {
    // A raw name (a lone `%`): kept as sent.
  }
  return Array.from(name).slice(0, ORIGINAL_NAME_MAX).join('');
}
