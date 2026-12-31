import {
  CROP_MAX_BYTES,
  isPhotoAcceptedType,
  READ_MAX_CROPS_PER_REQUEST,
  type NoteCrop,
  type NoteText,
  type ReadNotesRequest,
  type ReadNotesResponse,
} from '@livediagram/api-schema';
import {
  AI_KEY_FAILED,
  ModelCallError,
  callModel,
  isKeyFailureKind,
  AI_OFF,
  ownKeyOf,
  type BuiltInAiBinding,
  type ModelPart,
  type ModelReply,
  type ModelRequest,
  type OwnKey,
} from '@liveworkspace/ai';
import { personAiKey } from '@liveworkspace/auth-client/ai-key';
import { aiSpaceOf } from '@liveworkspace/auth-client/ai-space';
import { resolveDocumentGrant } from './document-grant';
import { cutText } from '@livediagram/document';
import { accountCredentials } from '../auth/accounts';
import { aiError, CORS_HEADERS, json } from '../responses';
import { spendAiDailyBudget } from '../ai-daily-cap';
import { chargeRead } from './ai-credits';
import { aiGate } from './ai-gate';
import { buildReadNotesPrompt, READ_NOTES_SCHEMA } from './ai-read-prompt';
import type { RouteContext } from './context';

// Enough for a batch of short phrases with room to spare; a sticky holds a few words.
const MAX_TOKENS = 2000;
// The key providers' models think before they answer, and the thinking counts.
const KEYED_MAX_TOKENS = 8000;
// A note is a phrase, not an essay. Anything longer is a model running away.
const MAX_TEXT_CHARS = 200;

// Read the handwriting on sticky-note crops (docs/specs/021-event-storming/note-reader.md).
//
// The crops arrive already cut out by the browser, which is also where the
// stickies were FOUND. This route does one thing: hand the pictures to the
// model and hand the words back, validated. The bytes are forwarded and
// discarded — nothing is stored, and nothing about an image reaches a log line.
export async function handleAiReadNotes(ctx: RouteContext): Promise<Response> {
  const { request, env } = ctx;

  const refused = await aiGate(ctx);
  if (refused) return refused;

  let body: ReadNotesRequest;
  try {
    body = await request.json<ReadNotesRequest>();
  } catch {
    return json({ error: 'crops_invalid' }, { status: 400 });
  }

  const crops = Array.isArray(body?.crops) ? body.crops : null;
  if (!crops || crops.length === 0) return json({ error: 'crops_invalid' }, { status: 400 });
  if (crops.length > READ_MAX_CROPS_PER_REQUEST) {
    return json({ error: 'crops_invalid' }, { status: 400 });
  }

  let totalBytes = 0;
  for (const crop of crops) {
    if (!Number.isInteger(crop?.id)) return json({ error: 'crops_invalid' }, { status: 400 });
    const parsed = parseDataUrl(typeof crop.image === 'string' ? crop.image : '');
    if (!parsed) return json({ error: 'crops_invalid' }, { status: 400 });
    totalBytes += parsed.bytes;
    if (parsed.bytes > CROP_MAX_BYTES || totalBytes > CROP_MAX_BYTES * READ_MAX_CROPS_PER_REQUEST) {
      return json({ error: 'crops_too_large' }, { status: 413 });
    }
  }

  // Whose AI reads (note-reader.md "Which AI reads the notes"): asked of accounts only for a signed-in person in
  // person. The space is the diagram's by the index's grant on it, never the editor's word.
  const own: OwnKey = ctx.accountUserId
    ? ownKeyOf(
        await personAiKey(
          accountCredentials(env),
          ctx,
          aiSpaceOf(await grantOf(ctx, body.documentId), body.teamId),
        ),
      )
    : { status: 'built-in' };
  if (own.status === 'refused')
    return own.reason === 'unreadable'
      ? json({ error: AI_KEY_FAILED, message: own.words, aiKey: own.failure }, { status: 422 })
      : own.reason === 'off'
        ? json({ error: AI_OFF, message: own.words }, { status: 403 })
        : json({ error: 'ai_error', message: own.words }, { status: 503 });
  if (own.status === 'key') return readOnKey(own, crops);

  if (!env.AI) return json({ error: 'ai_not_configured' }, { status: 503 });
  // The whole deployment's daily cap (ai-daily-cap.ts), counted once every other check has admitted the request.
  if (!(await spendAiDailyBudget(env))) return json({ error: 'ai_quota' }, { status: 429 });
  // With Pro on, the read's AI credits are spent here, before the model is called, from the diagram's owner
  // (note-reader.md "AI credits (Pro)"). With Pro off this asks nothing.
  const charge = await chargeRead(ctx, body);
  if ('refused' in charge) return charge.refused;
  // A request that spent and then failed still hands back its pass, so the read's other batches are not charged
  // again for a model that stumbled (note-reader.md "What a read costs").
  const credits = charge.credits ? { credits: charge.credits } : {};

  const caller = { provider: 'built-in', ai: env.AI } as const;
  const asked = readRequest(crops, MAX_TOKENS);
  // Asked once more when it fails or answers something unreadable, for nothing: one bad answer would otherwise lose
  // every note of the batch.
  const answer =
    (await readBuiltIn(caller, asked, crops)) ?? (await readBuiltIn(caller, asked, crops));
  if (!answer) return json({ error: 'ai_error', ...credits }, { status: 502 });
  return json({ ...answer, ...credits }, { headers: CORS_HEADERS });
}

/** The index's grant on the diagram the notes are read into; null for none named, or none given. */
const grantOf = async (ctx: RouteContext, documentId: unknown) =>
  typeof documentId === 'string' && documentId && documentId.length <= 100
    ? resolveDocumentGrant(ctx, documentId).catch(() => null)
    : null;

/** One ask of built-in AI: the notes' words, or null when it failed or its answer cannot be read. */
async function readBuiltIn(
  caller: { provider: 'built-in'; ai: BuiltInAiBinding },
  request: ModelRequest,
  crops: readonly NoteCrop[],
): Promise<ReadNotesResponse | null> {
  try {
    return answerOf(await callModel({ ...caller, request }), 'built-in', crops);
  } catch {
    // The failure's words are fixed ones and say no more than this does.
    console.error(`[ai/read-notes] call failed: provider=built-in crops=${crops.length}`);
    return null;
  }
}

/** The crops read on the space's key. A key the provider refuses, or whose model reads no pictures, is
 *  said as `ai_key_failed`: the notes never go to built-in AI instead. */
async function readOnKey(
  own: Extract<OwnKey, { status: 'key' }>,
  crops: readonly NoteCrop[],
): Promise<Response> {
  try {
    const reply = await callModel({
      ...own.caller,
      request: readRequest(crops, KEYED_MAX_TOKENS),
    });
    const answer = answerOf(reply, own.provider, crops);
    return answer ? json(answer, { headers: CORS_HEADERS }) : aiError();
  } catch (err) {
    if (
      err instanceof ModelCallError &&
      err.provider !== 'built-in' &&
      isKeyFailureKind(err.kind)
    ) {
      const aiKey = { source: own.source, provider: err.provider, kind: err.kind };
      return json({ error: AI_KEY_FAILED, message: err.message, aiKey }, { status: 422 });
    }
    console.error(`[ai/read-notes] call failed: provider=${own.provider} crops=${crops.length}`);
    return aiError();
  }
}

/** What the model is asked, the same whichever AI reads. One user message: each crop introduced by the id it must be
 *  answered under, so the model never has to infer which picture it is talking about. */
function readRequest(crops: readonly NoteCrop[], maxTokens: number): ModelRequest {
  const content: ModelPart[] = [{ type: 'text', text: `Read these ${crops.length} sticky notes.` }];
  for (const crop of crops) {
    const comma = crop.image.indexOf(',');
    const mediaType = crop.image.slice('data:'.length, crop.image.indexOf(';'));
    content.push({ type: 'text', text: `Crop ${crop.id}:` });
    content.push({ type: 'image', mediaType, data: crop.image.slice(comma + 1) });
  }
  return {
    system: `${buildReadNotesPrompt()}\n\nReply with one JSON object only, matching this JSON Schema:\n${JSON.stringify(READ_NOTES_SCHEMA)}`,
    messages: [{ role: 'user', content }],
    maxTokens,
    effort: 'low',
  };
}

/** The reply as an answer for every crop, or null when it holds no JSON. Logged by codes, counts and lengths alone,
 *  never what the model said: it is the author's handwriting. */
function answerOf(
  reply: ModelReply,
  provider: string,
  crops: readonly NoteCrop[],
): ReadNotesResponse | null {
  const payload = extractJson(reply.text);
  if (payload === null) {
    // An answer cut off at the ceiling reads exactly like a malformed one, so its reason goes in the log.
    console.error(
      `[ai/read-notes] unparseable content: provider=${provider} crops=${crops.length} length=${reply.text.length} stop=${reply.stopReason}`,
    );
    return null;
  }
  const answer = collate(
    payload,
    crops.map((c) => c.id),
  );
  const legible = answer.texts.filter((t) => t.legible).length;
  console.info(`[ai/read-notes] ok provider=${provider} crops=${crops.length} legible=${legible}`);
  return answer;
}

// The model is asked for JSON alone, but still
// sometimes wraps its answer in a fence or a sentence. Take the JSON out of
// whatever shape it arrived in, rather than trusting it to have listened.
function extractJson(raw: string): unknown {
  const trimmed = raw.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    /* not bare JSON */
  }
  const fenced = trimmed.replace(/^```(?:json)?\s*|\s*```$/g, '').trim();
  if (fenced !== trimmed) {
    try {
      return JSON.parse(fenced);
    } catch {
      /* not a clean fence either */
    }
  }
  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start !== -1 && end > start) {
    try {
      return JSON.parse(trimmed.slice(start, end + 1));
    } catch {
      /* fall through */
    }
  }
  return null;
}

// `data:<mime>;base64,<payload>` — and nothing else. The mime must be one the
// wire contract accepts, which keeps GIF's animation and SVG's script out by
// construction rather than by review.
function parseDataUrl(value: string): { type: string; bytes: number } | null {
  const match = /^data:([a-z/+-]+);base64,([A-Za-z0-9+/=]+)$/.exec(value);
  if (!match) return null;
  const type = match[1]!;
  if (!isPhotoAcceptedType(type)) return null;
  const b64 = match[2]!;
  const padding = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
  return { type, bytes: Math.floor((b64.length * 3) / 4) - padding };
}

// Every crop that went out gets an answer back, whatever the model said.
// An id it skipped, an id it invented, a text that is not a string: all of
// them resolve to "the paper was there, the words were not readable", because
// the note still has to land.
function collate(payload: unknown, ids: number[]): ReadNotesResponse {
  const raw = (payload as { texts?: unknown })?.texts;
  const byId = new Map<number, NoteText>();
  if (Array.isArray(raw)) {
    for (const item of raw) {
      const t = item as Partial<NoteText>;
      if (!Number.isInteger(t?.id) || !ids.includes(t.id as number)) continue;
      const text = typeof t.text === 'string' ? cutText(t.text.trim(), MAX_TEXT_CHARS) : '';
      byId.set(t.id as number, {
        id: t.id as number,
        text,
        // A model that says "legible" and hands back nothing has not read it.
        legible: t.legible === true && text !== '',
      });
    }
  }
  return {
    texts: ids.map((id) => byId.get(id) ?? { id, text: '', legible: false }),
  };
}
