// An agent's upload URL (docs/specs/015-api/mcp-server.md §4.5b "A file on disk", api.md "Images", Work Tracker 1718):
// `POST /api/images/upload-url?p={planId}` mints a short-lived, single-use URL for one picture, after every check the
// upload route makes before a byte, and `PUT /api/images/upload/{ticket}?p={planId}` takes the file's raw bytes there,
// so an agent with a file on disk never sends them through its call. The ticket is the PUT's credential: it is bound
// to the minter (their gallery) and the plan (a row of that plan's object, plan-room/image-upload-tickets.ts), taken
// once, lasts IMAGE_UPLOAD_TICKET_TTL_MS and holds the minter's size limit. The bytes then go the way
// `POST /api/images?p=` sends them: to the media service, and the plan records its grant.

import {
  ACCEPTED_IMAGE_TYPES,
  IMAGE_SOURCE_HEADER,
  imageDimensions,
  imageSourceOf,
  imageTooLargeBody,
  ORIGINAL_NAME_MAX,
  sniffImageType,
  type ImageAllowance,
  type MediaClient,
} from '@liveworkspace/media';
import { imageUploadAllowance, readImageUpload } from '@liveworkspace/api-kit/image-upload';
import { imageSummary, MEDIA_APP, mediaOwner, rememberMediaOwner } from '../media';
import { planRoom } from '../plan-client';
import { IMAGE_UPLOAD_TICKET_TTL_MS } from '../plan-room/image-upload-tickets';
import { badRequest, json, notFound } from '../responses';
import { readBody, requireOwner, type RouteContext } from './context';
import { resolvePlanGrant } from './plan-grant';

// The longest plan id `p` takes, as the plan routes (routes/projects.ts).
const PLAN_ID_MAX = 200;

// A ticket: 32 random bytes, base64url without padding.
const TICKET_BYTES = 32;
const TICKET = /^[A-Za-z0-9_-]{43}$/;

// What the upload routes lend these two: who may upload for a plan, and a service refusal in the editor's words.
export type UploadRouteKit = {
  refusedUpload: (
    ctx: RouteContext,
    planId: string,
    read?: ReturnType<typeof resolvePlanGrant>,
  ) => Promise<Response | null>;
  serviceAnswer: (failed: { status: number; body: Record<string, unknown> }) => Response;
};

const urlUnknown = () =>
  json(
    {
      error: 'upload_url_unknown',
      message: 'That upload URL is unknown, used or expired: ask upload_image for a new one.',
    },
    { status: 404 },
  );

function newTicket(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(TICKET_BYTES));
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// The ticket as the plan keeps it: its SHA-256, hex. The secret itself is never stored or logged.
export async function ticketHash(ticket: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ticket));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const nameOf = (value: unknown): string | null =>
  typeof value === 'string' && value.trim()
    ? Array.from(value.trim()).slice(0, ORIGINAL_NAME_MAX).join('')
    : null;

// POST /api/images/upload-url?p={planId}: a URL to PUT one picture's bytes to. Everything the upload route checks
// before a byte is checked here: the caller (an owner, never a guest-less visitor), plan `p` (a project-scope
// workbench session's own only), that they may write its cards, and their size limit, kept in the ticket.
export async function mintUploadUrl(ctx: RouteContext, kit: UploadRouteKit): Promise<Response> {
  const owner = requireOwner(ctx);
  if (owner instanceof Response) return owner;
  const planId = ctx.url.searchParams.get('p') || null;
  if (!planId) return badRequest('p must name the plan the picture is for');
  const session = ctx.workbench?.scope === 'project' ? ctx.workbench : null;
  if (planId.length > PLAN_ID_MAX || (session && planId !== session.projectId)) return notFound();
  const body = await readBody(ctx);
  if (body instanceof Response) return body;
  const grantRead = resolvePlanGrant(ctx, planId);
  const refused = await kit.refusedUpload(ctx, planId, grantRead);
  if (refused) return refused;
  const named = await mediaOwner(owner);
  const allowance: ImageAllowance = await imageUploadAllowance(
    ctx.env,
    MEDIA_APP,
    named,
    async () => {
      const grant = await grantRead;
      return grant && !(grant instanceof Response) ? grant : null;
    },
  );
  const ticket = newTicket();
  const minted = await planRoom(ctx.env, planId).mintUploadTicket(await ticketHash(ticket), {
    owner: named,
    allowance: JSON.stringify(allowance),
    name: nameOf(body['name']),
    // Made by AI, as the upload route names an API token's tool; the editor never mints one.
    source: ctx.token ? imageSourceOf(ctx.request.headers.get(IMAGE_SOURCE_HEADER)) : null,
  });
  if (minted === 'full') {
    console.warn('[images] upload URLs full', { planId });
    return json(
      {
        error: 'upload_tickets_full',
        message:
          'Too many upload URLs are waiting on this plan: use one, or wait for them to lapse.',
      },
      { status: 429 },
    );
  }
  return json({
    path: `/api/images/upload/${ticket}?p=${encodeURIComponent(planId)}`,
    method: 'PUT',
    expiresAt: new Date(Date.now() + IMAGE_UPLOAD_TICKET_TTL_MS).toISOString(),
    maxBytes: allowance.maxBytes,
    acceptedTypes: ACCEPTED_IMAGE_TYPES,
  });
}

// PUT /api/images/upload/{ticket}?p={planId}: the picture's raw bytes, for a ticket minted above. No token: the
// ticket is the credential, taken before anything else, so it never answers twice.
export async function putUpload(
  ctx: RouteContext,
  media: MediaClient,
  ticket: string,
  kit: Pick<UploadRouteKit, 'serviceAnswer'>,
): Promise<Response> {
  const planId = ctx.url.searchParams.get('p') || '';
  if (!planId || planId.length > PLAN_ID_MAX || !TICKET.test(ticket)) return urlUnknown();
  const taken = await planRoom(ctx.env, planId).takeUploadTicket(await ticketHash(ticket));
  if (!taken) return urlUnknown();
  const allowance = JSON.parse(taken.allowance) as ImageAllowance;
  const declared = Number(ctx.request.headers.get('Content-Length') ?? '');
  if (Number.isFinite(declared) && declared > allowance.maxBytes) {
    return json(imageTooLargeBody(allowance, declared), { status: 413 });
  }
  // Read through a counter that stops at the minter's limit, whatever the headers say.
  const body = await readImageUpload(ctx.request, { pro: true, maxBytes: allowance.maxBytes });
  if (!body) return json(imageTooLargeBody(allowance, null), { status: 413 });
  const bytes = new Uint8Array(body);
  if (bytes.byteLength === 0) return badRequest('send the picture’s bytes');
  // The type from the bytes alone, never a declared one: SVG, or anything else, is not a picture the gallery takes.
  const contentType = sniffImageType(bytes.subarray(0, 16));
  if (!contentType) {
    return json(
      { error: 'unsupported_type', acceptedTypes: ACCEPTED_IMAGE_TYPES },
      { status: 415 },
    );
  }
  const size = imageDimensions(bytes, contentType);
  if (!size) return json({ error: 'unreadable_image' }, { status: 415 });
  const uploaded = await media.upload({
    owner: taken.owner,
    ...(allowance.itemOwner ? { itemOwner: allowance.itemOwner } : {}),
    bytes: body,
    contentType,
    byteSize: bytes.byteLength,
    width: size.width,
    height: size.height,
    originalName: taken.name,
    sha256: null,
    source: taken.source === 'mcp' || taken.source === 'cli' ? taken.source : null,
    document: planId,
  });
  if (!uploaded.ok) return kit.serviceAnswer(uploaded);
  const { image, deduped } = uploaded.value;
  rememberMediaOwner(image.id, taken.owner);
  await planRoom(ctx.env, planId).grantImage(image.id);
  return json({ image: imageSummary(image), deduped });
}
