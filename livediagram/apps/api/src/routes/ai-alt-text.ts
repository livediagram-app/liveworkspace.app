// Diagram Check's Write with AI (docs/specs/008-canvas/diagram-check.md "Alt text"):
//   POST /api/documents/<id>/tabs/<tabId>/ai-alt-text   one or two sentences describing a picture (its bytes sent by
//                                                        the browser, scaled down) or the tab (its stored outline).
// Writes nothing: the editor fills its field with the words for the person to read, change and save. Which AI answers
// is Ask's rule (@liveworkspace/ask/server openAiDraft), its day counted and, with Pro on, one credit spent once the
// words are in hand. Only an Editor of the whole canvas is answered, never a one-tab link. The picture, the tab and
// the words are never logged.
import {
  ASK_CREDITS_WORDS,
  ASK_WORDS,
  askCreditsOf,
  openAiDraft,
  spendAsk,
  type AiDraftCodes,
  type AiDraftSharedCode,
} from '@liveworkspace/ask/server';
import { personAiKey } from '@liveworkspace/auth-client/ai-key';
import { AI_CREDIT_COSTS } from '@liveworkspace/subscription';
import type { ModelRequest } from '@liveworkspace/ai';
import {
  AI_ALT_TEXT_MAX_TOKENS,
  AI_ALT_TEXT_WORDS,
  ALT_PICTURE_MAX_BYTES,
  altTextOf,
  type AiAltTextError,
  type AiAltTextResponse,
} from '@livediagram/api-schema';
import { isRecord, visibleLayerElements } from '@livediagram/document';
import { accountCredentials } from '../auth/accounts';
import { outlineOf } from '../ai-draw/plan';
import { readStoredTab } from '../changesets/stored-tab';
import { getDocument } from '../db';
import { forbidden, json, notFound, signInRequired } from '../responses';
import { reportServerEvent } from '../server-telemetry';
import {
  deniedEdit,
  gateEdit,
  grantOn,
  missingDocument,
  type DocumentRouteContext,
} from './context';
import { resolveDocumentGrant } from './document-grant';

const ID_MAX = 200;
// The body: a picture at its bound, base64 (4/3), with room for the rest.
const BODY_MAX = Math.ceil((ALT_PICTURE_MAX_BYTES * 4) / 3) + 1024;
// How much of the tab's outline the model reads.
const OUTLINE_BUDGET = 2_000;
const JPEG_PREFIX = 'data:image/jpeg;base64,';

const CODES: AiDraftCodes<Exclude<AiAltTextError, AiDraftSharedCode>> = {
  unavailable: 'alt_text_unavailable',
  limit: 'alt_text_built_in_limit',
  failed: 'alt_text_failed',
};

const DRAFT_WORDS = {
  notSetUp: AI_ALT_TEXT_WORDS.notSetUp,
  limit: ASK_WORDS.limit,
  countFailed: ASK_WORDS.countFailed,
  used: ASK_CREDITS_WORDS.used,
};

const refuse = (
  status: number,
  error: AiAltTextError,
  message: string,
  more: Record<string, unknown> = {},
) => json({ error, message, ...more }, { status });

const idOf = (v: unknown): string | null =>
  typeof v === 'string' && v !== '' && v.length <= ID_MAX ? v : null;

/** The picture's base64 bytes when the value is a JPEG data URL within its bound, else null. */
export function jpegOf(value: unknown): string | null {
  if (typeof value !== 'string' || !value.startsWith(JPEG_PREFIX)) return null;
  const b64 = value.slice(JPEG_PREFIX.length);
  if (b64.length === 0 || b64.length % 4 !== 0) return null;
  for (let i = 0; i < b64.length; i++) {
    const c = b64.charCodeAt(i);
    const ok =
      (c >= 65 && c <= 90) ||
      (c >= 97 && c <= 122) ||
      (c >= 48 && c <= 57) ||
      c === 43 ||
      c === 47 ||
      (c === 61 && i >= b64.length - 2);
    if (!ok) return null;
  }
  const padding = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
  const bytes = (b64.length * 3) / 4 - padding;
  return bytes <= ALT_PICTURE_MAX_BYTES ? b64 : null;
}

const SYSTEM = [
  'You write alt text: what a picture or a diagram shows, for someone who cannot see it.',
  'Answer with one or two plain sentences, at most 200 characters, and nothing else.',
  'Say what it shows and what it is for; never start with "Image of" or "Picture of"; no quotes, no Markdown.',
].join(' ');

/** The ask for a picture or a tab's outline. */
export function altTextRequest(input: { picture: string } | { outline: string }): ModelRequest {
  const content =
    'picture' in input
      ? [
          { type: 'image' as const, mediaType: 'image/jpeg', data: input.picture },
          { type: 'text' as const, text: 'Write the alt text for this picture.' },
        ]
      : `Write the alt text for this diagram, described here as an outline of its elements:\n\n${input.outline}`;
  return {
    system: SYSTEM,
    messages: [{ role: 'user', content }],
    maxTokens: AI_ALT_TEXT_MAX_TOKENS,
    effort: 'low',
  };
}

// The body, read whole only within its bound.
async function bodyOf(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const raw = await request.text();
    if (raw.length > BODY_MAX) return null;
    const body: unknown = JSON.parse(raw);
    return isRecord(body) ? body : null;
  } catch {
    return null;
  }
}

/** Null when the path is not Write with AI's. */
export async function handleAiAltTextRoute(ctx: DocumentRouteContext): Promise<Response | null> {
  const { segments, request, env } = ctx;
  if (
    segments.length !== 6 ||
    segments[1] !== 'documents' ||
    segments[3] !== 'tabs' ||
    segments[5] !== 'ai-alt-text'
  )
    return null;
  if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, { status: 405 });
  // The editor's tool, never an agent's: a token writes a description with its own model.
  if (ctx.token) return refuse(403, 'alt_text_forbidden', AI_ALT_TEXT_WORDS.forbidden);
  const accountId = ctx.verifiedUserId;
  if (!accountId)
    return ctx.resolveOwner()
      ? refuse(403, 'alt_text_needs_account', AI_ALT_TEXT_WORDS.needsAccount)
      : signInRequired();
  const documentId = segments[2]!;
  const tabId = segments[4]!;
  const document = await getDocument(env, documentId);
  if (!document) return missingDocument(ctx, documentId);
  // Only an Editor: Diagram Check is an Editor's tool, and a description is the Editor's to write.
  if (!(await gateEdit(ctx, document.id, document.ownerId, document.teamId, tabId)))
    return deniedEdit(ctx, document.id, tabId);
  // An Editor of the whole canvas: a one-tab link is never offered the tool, so it is refused here too, even one
  // that may edit its tab (diagram-check.md "Share roles"), as the tab-name route refuses one.
  if (grantOn(ctx, document.id)?.tabScope != null) return forbidden();
  const body = await bodyOf(request);
  if (!body) return refuse(400, 'alt_text_invalid', AI_ALT_TEXT_WORDS.invalid);
  let ask: ModelRequest;
  if (body['target'] === 'image') {
    const picture = jpegOf(body['picture']);
    if (!picture) return refuse(400, 'alt_text_invalid', AI_ALT_TEXT_WORDS.invalid);
    ask = altTextRequest({ picture });
  } else if (body['target'] === 'tab') {
    const stored = await readStoredTab(env, documentId, tabId);
    if (!stored) return notFound();
    if (visibleLayerElements(stored.tab.elements, stored.tab.layers).length === 0)
      return refuse(422, 'alt_text_empty', AI_ALT_TEXT_WORDS.empty);
    ask = altTextRequest({ outline: outlineOf(stored.tab, stored.rev, OUTLINE_BUDGET) });
  } else return refuse(400, 'alt_text_invalid', AI_ALT_TEXT_WORDS.invalid);

  const ai = await openAiDraft(
    {
      request,
      accountId,
      itemId: document.id,
      aiKey: (teamId) => personAiKey(accountCredentials(env), ctx, teamId),
      builtIn: env.AI ?? null,
      spend: (who, now, cap) => spendAsk(env.DOCUMENT_ROOM, who, now, cap),
      credits: askCreditsOf({
        env,
        app: 'livediagram.app',
        rooms: env.DOCUMENT_ROOM,
        teams: ctx.teams,
        grant: (itemId) => resolveDocumentGrant(ctx, itemId),
      }),
    },
    {
      accountId,
      teamId: idOf(body['teamId']),
      builtInChosen: body['ai'] === 'built-in',
      codes: CODES,
      words: DRAFT_WORDS,
      refuse,
      log: 'alt-text',
    },
  );
  if ('refused' in ai) return ai.refused;
  ctx.waitUntil?.(reportServerEvent(env, 'UI', 'Ran', 'DiagramCheckAltTextAi'));
  const started = Date.now();
  const asked = await ai.ask(ask);
  if ('refused' in asked) return asked.refused;
  const text = altTextOf(asked.text);
  // What was asked of and how long it took: never the picture, the tab or the words.
  const log = (answer: string) =>
    console.info('[alt-text] written', {
      answer,
      target: body['target'],
      provider: ai.provider,
      tookMs: Date.now() - started,
    });
  if (!text) {
    log('empty');
    return refuse(502, 'alt_text_failed', AI_ALT_TEXT_WORDS.failed);
  }
  // The credit, now the words are in hand (Pro on, built-in AI only).
  const unpaid = await ai.charge(AI_CREDIT_COSTS.diagramAltText);
  if (unpaid) {
    log('capped');
    return unpaid;
  }
  log('written');
  const answer: AiAltTextResponse = { text, provider: ai.provider };
  return json(answer);
}
