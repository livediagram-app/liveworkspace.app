// Add from Photo's read, `POST /api/card-photo` (docs/specs/026-plan/card-from-photo.md "The read"; blueprint
// card-from-photo.md "The api"): one photo, made small in the browser, and the card type it is for. The type's fields
// and the plan's labels are read from the plan (never the request) and go to the model as data with the photo
// (@liveplanner/items cardPhotoRequest); its reply is read into suggestions that fit the type (readCardPhoto), asked
// once more with the check's words when it doesn't read (draft-asks.ts). Which AI reads it is Ask's rule, as Plan
// AI's: the person's or the team's key unless built-in AI was picked, else built-in AI on Ask's daily count and, with
// Pro on, Ask's AI credit from whoever pays for the plan. Nothing is made, and nothing of the photo, the type or the
// reply is kept or logged: the route writes only Ask's count.
import {
  AI_OFF,
  builtInUnlessOff,
  keyedRunner,
  ownKeyOf,
  type AiKeySource,
} from '@liveworkspace/ai';
import { personAiKey } from '@liveworkspace/auth-client/ai-key';
import { aiSpaceOf } from '@liveworkspace/auth-client/ai-space';
import {
  ASK_WORDS,
  askCreditsOf,
  askDayCap,
  builtInPayer,
  chargePayer,
  spendAsk,
} from '@liveworkspace/ask/server';
import { AUTOMATION_KEYED_TIMEOUT_MS } from '@liveworkspace/automations/room';
import {
  CARD_PHOTO_BODY_MAX,
  CARD_PHOTO_BOARD_LABELS_MAX,
  CARD_PHOTO_COLUMN_MAX,
  CARD_PHOTO_TIMEOUT_MS,
  CARD_PHOTO_WORDS,
  cardPhotoDataUrl,
  cardPhotoFields,
  cardPhotoRequest,
  offersLabels,
  readCardPhoto,
  typesOf,
  type CardPhotoAsk,
} from '@liveplanner/items';
import type { CardPhotoError, CardPhotoResponse } from '@liveplanner/api-schema';
import { cutText } from '@liveworkspace/model-core/text-cut';
import { accountCredentials } from '../auth/accounts';
import { planRoom } from '../plan-client';
import { aiClient, type AutomationsAi } from '../plan-room/automations/automation-ai';
import { json, methodNotAllowed, notFound, signInRequired } from '../responses';
import { reportServerEvent } from '../server-telemetry';
import { askForDraft } from './draft-asks';
import { keyFailedResponse } from './draft-ai';
import type { RouteContext } from './context';
import { resolvePlanGrant } from './plan-grant';

const ID_MAX = 200;

const refuse = (
  status: number,
  error: CardPhotoError,
  message: string,
  more: Record<string, unknown> = {},
) => json({ error, message, ...more }, { status });

const idOf = (v: unknown): string | null =>
  typeof v === 'string' && v !== '' && v.length <= ID_MAX ? v : null;

export async function handleCardPhoto(ctx: RouteContext): Promise<Response> {
  if (ctx.segments.length !== 2) return notFound();
  if (ctx.request.method !== 'POST') return methodNotAllowed();
  return readPhoto(ctx);
}

// The body, read whole only within its bound: `too_large` past it, null when it isn't one JSON object.
async function bodyOf(request: Request): Promise<Record<string, unknown> | 'too_large' | null> {
  const stated = Number(request.headers.get('Content-Length') ?? 0);
  if (stated > CARD_PHOTO_BODY_MAX) return 'too_large';
  try {
    const raw = await request.text();
    if (raw.length > CARD_PHOTO_BODY_MAX) return 'too_large';
    const body: unknown = JSON.parse(raw);
    return typeof body === 'object' && body !== null && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

async function readPhoto(ctx: RouteContext): Promise<Response> {
  // Signed in, as Ask: a guest is told it needs an account; no identity at all is asked to sign in.
  const accountId = ctx.verifiedUserId;
  if (!accountId)
    return ctx.resolveOwner()
      ? refuse(403, 'card_photo_needs_account', CARD_PHOTO_WORDS.needsAccount)
      : signInRequired();
  const body = await bodyOf(ctx.request);
  if (body === 'too_large') return refuse(413, 'card_photo_too_large', CARD_PHOTO_WORDS.invalid);
  if (!body) return refuse(400, 'card_photo_invalid', CARD_PHOTO_WORDS.invalid);
  const projectId = idOf(body['projectId']);
  const typeId = idOf(body['typeId']);
  const column = body['column'];
  if (!projectId || !typeId || typeof column !== 'string' || typeof body['image'] !== 'string')
    return refuse(400, 'card_photo_invalid', CARD_PHOTO_WORDS.invalid);
  const image = cardPhotoDataUrl(body['image']);
  if (!image) return refuse(413, 'card_photo_too_large', CARD_PHOTO_WORDS.invalid);

  // The role is the index's grant on the plan, never the request: only someone who may add cards reads a photo.
  const grant = await resolvePlanGrant(ctx, projectId);
  if (grant instanceof Response) return grant;
  if (!grant || grant.trashed)
    return refuse(403, 'card_photo_no_access', CARD_PHOTO_WORDS.noAccess);
  if (grant.level !== 'edit' && grant.level !== 'participate')
    return refuse(403, 'card_photo_not_allowed', CARD_PHOTO_WORDS.viewer);

  // Which AI reads it (Ask's rule, as Plan AI's): built-in AI when the person picked it, else the key of the
  // space the plan is in, else built-in AI. Accounts is asked even when built-in AI is picked: No AI refuses either way.
  const env = ctx.env;
  const applies = ownKeyOf(await personAiKey(accountCredentials(env), ctx, aiSpaceOf(grant)));
  const own = body['ai'] === 'built-in' ? builtInUnlessOff(applies) : applies;
  if (own.status === 'refused')
    return own.reason === 'unreadable'
      ? keyFailedResponse(own.failure, own.words)
      : own.reason === 'off'
        ? refuse(403, AI_OFF, own.words)
        : refuse(503, 'card_photo_unavailable', own.words);

  // The type and its fields from the plan's own catalogue, the labels from its own cards.
  const room = planRoom(env, projectId);
  const outline = await room.outline();
  const type = typesOf(outline.itemTypes).find((t) => t.id === typeId);
  if (!type) return refuse(400, 'card_photo_invalid', CARD_PHOTO_WORDS.invalid);

  let client: AutomationsAi;
  let keyed: { source: AiKeySource; provider: string } | null = null;
  const started = Date.now();
  if (own.status === 'key') {
    client = keyedRunner(own.caller);
    keyed = { source: own.source, provider: own.provider };
  } else {
    const builtIn = aiClient(env);
    if (!builtIn) return refuse(503, 'card_photo_unavailable', CARD_PHOTO_WORDS.notSetUp);
    // With Pro on, who pays for the plan first: where credits pay, they are the limit, and Ask's day only a ceiling.
    const credits = askCreditsOf({
      env,
      app: 'liveplanner.app',
      rooms: env.PLAN_ROOM,
      teams: ctx.teams,
      grant: (id) => resolvePlanGrant(ctx, id),
    });
    const payer = await builtInPayer(credits, accountId, projectId);
    // Ask's day: a read is one of the person's built-in questions, counted before the model is asked.
    const spent = await spendAsk(env.PLAN_ROOM, accountId, started, askDayCap(payer));
    if (spent === 'unavailable')
      return refuse(503, 'card_photo_unavailable', ASK_WORDS.countFailed);
    if (!spent)
      return refuse(429, 'ask_built_in_limit', payer ? ASK_WORDS.ceiling : ASK_WORDS.limit);
    if (credits) {
      const refused = await chargePayer(credits, payer, started);
      if (refused)
        return refuse(
          refused.status,
          refused.error === 'ai_credits_used' || refused.error === 'ask_by_others_limit'
            ? refused.error
            : 'card_photo_unavailable',
          refused.message,
          refused.more ?? {},
        );
    }
    client = builtIn;
  }

  const fields = cardPhotoFields(type);
  const withLabels = offersLabels(type);
  const ask: CardPhotoAsk = {
    typeName: type.label,
    column: cutText(column, CARD_PHOTO_COLUMN_MAX),
    fields,
    withLabels,
    labels: withLabels ? (await room.labels()).slice(0, CARD_PHOTO_BOARD_LABELS_MAX) : [],
  };
  const defer = (p: Promise<unknown>) => ctx.waitUntil?.(p);
  const asked = await askForDraft({
    client,
    gateway: keyed ? undefined : env.AI_GATEWAY,
    timeoutMs: keyed ? AUTOMATION_KEYED_TIMEOUT_MS : CARD_PHOTO_TIMEOUT_MS,
    request: (refused) => cardPhotoRequest(ask, image, refused),
    // An unreadable photo is an answer, carried as a draft so the asks stop there.
    read: (reply) => {
      const read = readCardPhoto(reply, type, fields);
      return 'unreadable' in read ? { draft: read } : read;
    },
    onAsk: () => defer(reportServerEvent(env, 'Plan', 'Ran', 'CardFromPhoto')),
  });
  const provider = keyed ? keyed.provider : 'built-in';
  const log = (answer: string, extra: Record<string, unknown> = {}) =>
    console.info('[card-photo] read', {
      answer,
      source: keyed ? 'key' : 'built-in',
      asks: asked.asks,
      tookMs: Date.now() - started,
      ...extra,
    });
  if (asked.answer === 'failed') {
    log('failed');
    if (keyed && asked.keyFailure)
      return keyFailedResponse({ source: keyed.source, ...asked.keyFailure }, asked.reason);
    return refuse(503, 'card_photo_unavailable', CARD_PHOTO_WORDS.failed);
  }
  if (asked.answer === 'drafted') {
    const read = asked.out.draft;
    if ('unreadable' in read) {
      log('unreadable', { reason: read.unreadable });
      const answer: CardPhotoResponse = { unreadable: read.unreadable, provider };
      return json(answer);
    }
    const { dropped, ...card } = read;
    log('card', {
      kept: Object.keys(card.fields).length + (card.description ? 1 : 0) + card.labels.length,
      dropped,
    });
    const answer: CardPhotoResponse = { card, dropped, provider };
    return json(answer);
  }
  // A reply that never read (readCardPhoto never answers `off`).
  log('unreadable_reply', {
    refused: asked.answer === 'unreadable' ? asked.refused?.path : undefined,
  });
  return refuse(422, 'card_photo_unreadable', CARD_PHOTO_WORDS.failed);
}
