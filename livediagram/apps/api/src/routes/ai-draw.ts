// Draw with AI's two routes (docs/specs/024-agents/ai-drawing.md "The api"; blueprint ai-drawing.md "The routes"):
//   POST /api/documents/<id>/tabs/<tabId>/ai-draw        plans a draft: ask, place or compile, gate, repair. Writes
//                                                         nothing; answers the draft for the editor to preview.
//   POST /api/documents/<id>/tabs/<tabId>/ai-draw/apply  writes a draft as an agent changeset, attributed to
//                                                         "livediagram AI" for the person, revertable from history.
// Which AI answers is Ask's rule (@liveworkspace/ask/server openAiDraft): the person's or the team's key unless
// built-in AI was picked, else built-in AI on Ask's daily count and, with Pro on, AI credits once a draft has passed the
// gate. Only an Editor of the canvas (a grant at edit) is answered. The prompt, the tab and the reply are never logged.
import {
  ASK_CREDITS_WORDS,
  ASK_WORDS,
  askCreditsOf,
  openAiDraft,
  spendAsk,
  type AiDraftCodes,
  type AiDraftSharedCode,
} from '@liveworkspace/ask/server';
import { itemSpaceId } from '@liveworkspace/api-schema/my-work';
import { personAiKey } from '@liveworkspace/auth-client/ai-key';
import { AUTOMATION_KEYED_TIMEOUT_MS } from '@liveworkspace/automations/room';
import { AI_CREDIT_COSTS } from '@liveworkspace/subscription';
import {
  AI_DRAW_AGENT_NAME,
  AI_DRAW_BODY_MAX,
  AI_DRAW_BUILT_IN_TIMEOUT_MS,
  AI_DRAW_MAX_TOKENS,
  AI_DRAW_PRESENCE_STATUS,
  AI_DRAW_PROMPT_MAX,
  AI_DRAW_SELECTION_MAX,
  AI_DRAW_TAB_MAX_ELEMENTS,
  AI_DRAW_TURN_REFS_MAX,
  AI_DRAW_TURNS_MAX,
  AI_DRAW_VIEW_BUDGET,
  AI_DRAW_WORDS,
  aiDrawTokenId,
  type AiDrawError,
  type AiDrawResponse,
  type AiDrawTurn,
} from '@livediagram/api-schema';
import { isRecord } from '@livediagram/document';
import { accountCredentials } from '../auth/accounts';
import { engineLog } from '@liveworkspace/api-kit/changeset-log';
import { parseChangesetRequest } from '../changesets/request';
import { readStoredTab } from '../changesets/stored-tab';
import { submitChangeset } from '../changesets/submit';
import { getDocument } from '../db';
import { planAiDraw, type AiDrawAsker } from '../ai-draw/plan';
import { replayAsker, replaysAiDraw } from '../ai-draw/replay';
import { personTagFor } from '@liveworkspace/api-kit/person-tag';
import { json, notFound, signInRequired } from '../responses';
import { deleteAgentPresence, putAgentPresence } from '../room-client';
import { reportServerEvent } from '../server-telemetry';
import { authorOf } from './changesets';
import {
  deniedEdit,
  gateEdit,
  grantOn,
  missingDocument,
  type DocumentRouteContext,
} from './context';
import { resolveDocumentGrant } from './document-grant';

const ID_MAX = 200;
// How long the "Drawing with AI" presence lasts if the plan never clears it (a crash): the longest a plan can take.
const PRESENCE_TTL_MS = 120_000;

const CODES: AiDraftCodes<Exclude<AiDrawError, AiDraftSharedCode>> = {
  unavailable: 'ai_draw_unavailable',
  limit: 'ai_draw_built_in_limit',
  failed: 'ai_draw_failed',
};

const DRAFT_WORDS = {
  notSetUp: AI_DRAW_WORDS.notSetUp,
  limit: ASK_WORDS.limit,
  countFailed: ASK_WORDS.countFailed,
  used: ASK_CREDITS_WORDS.used,
};

const refuse = (
  status: number,
  error: AiDrawError,
  message: string,
  more: Record<string, unknown> = {},
) => json({ error, message, ...more }, { status });

const idOf = (v: unknown): string | null =>
  typeof v === 'string' && v !== '' && v.length <= ID_MAX ? v : null;

// The body, read whole only within its bound.
async function bodyOf(request: Request, max: number): Promise<Record<string, unknown> | null> {
  try {
    const raw = await request.text();
    if (raw.length > max) return null;
    const body: unknown = JSON.parse(raw);
    return isRecord(body) ? body : null;
  } catch {
    return null;
  }
}

/** The selection as sent: element ids, at most AI_DRAW_SELECTION_MAX; null when it is not a list of ids. */
export function selectionOf(v: unknown): string[] | null {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v) || v.length > AI_DRAW_SELECTION_MAX) return null;
  const ids = v.filter((id): id is string => idOf(id) !== null);
  return ids.length === v.length ? [...new Set(ids)] : null;
}

/** The earlier turns as sent: the last few, each a prompt and a summary; anything else is left out. */
export function turnsOf(v: unknown): AiDrawTurn[] {
  if (!Array.isArray(v)) return [];
  return v
    .slice(-AI_DRAW_TURNS_MAX)
    .filter(
      (t): t is AiDrawTurn =>
        isRecord(t) && typeof t.prompt === 'string' && typeof t.summary === 'string',
    )
    .map((t) => ({
      prompt: t.prompt.slice(0, AI_DRAW_PROMPT_MAX),
      summary: t.summary.slice(0, AI_DRAW_PROMPT_MAX),
      ...(Array.isArray(t.refs)
        ? {
            refs: t.refs
              .filter((r): r is string => idOf(r) !== null)
              .slice(0, AI_DRAW_TURN_REFS_MAX),
          }
        : {}),
    }));
}

/** Null when the path is not Draw with AI's. */
export async function handleAiDrawRoutes(ctx: DocumentRouteContext): Promise<Response | null> {
  const { segments, request } = ctx;
  const isPlan = segments.length === 6 && segments[5] === 'ai-draw';
  const isApply = segments.length === 7 && segments[5] === 'ai-draw' && segments[6] === 'apply';
  if (segments[1] !== 'documents' || segments[3] !== 'tabs' || (!isPlan && !isApply)) return null;
  if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, { status: 405 });
  // The editor's tool, never an agent's: a token draws with its own model, through changesets.
  if (ctx.token) return refuse(403, 'ai_draw_forbidden', AI_DRAW_WORDS.forbidden);
  // Signed in, as Ask: a guest is told it needs an account; no identity at all is asked to sign in.
  const accountId = ctx.verifiedUserId;
  if (!accountId)
    return ctx.resolveOwner()
      ? refuse(403, 'ai_draw_needs_account', AI_DRAW_WORDS.needsAccount)
      : signInRequired();
  const documentId = segments[2]!;
  const tabId = segments[4]!;
  const document = await getDocument(ctx.env, documentId);
  if (!document) return missingDocument(ctx, documentId);
  // Only an Editor: a Participant's room never lets them reshape the board, and a Viewer changes nothing.
  if (!(await gateEdit(ctx, document.id, document.ownerId, document.teamId, tabId)))
    return deniedEdit(ctx, document.id, tabId);
  return isPlan
    ? handlePlan(ctx, accountId, document, tabId)
    : handleApply(ctx, accountId, document, tabId);
}

async function handlePlan(
  ctx: DocumentRouteContext,
  accountId: string,
  document: { id: string; ownerId: string; teamId?: string | null },
  tabId: string,
): Promise<Response> {
  const { env } = ctx;
  const documentId = document.id;
  const body = await bodyOf(ctx.request, AI_DRAW_BODY_MAX);
  if (!body) return refuse(400, 'ai_draw_invalid', AI_DRAW_WORDS.invalid);
  const prompt = typeof body['prompt'] === 'string' ? body['prompt'].trim() : '';
  if (!prompt) return refuse(400, 'ai_draw_invalid', AI_DRAW_WORDS.empty);
  if (prompt.length > AI_DRAW_PROMPT_MAX)
    return refuse(400, 'ai_draw_invalid', AI_DRAW_WORDS.tooLong);
  const selection = selectionOf(body['selection']);
  if (!selection) return refuse(400, 'ai_draw_invalid', AI_DRAW_WORDS.invalid);
  const stored = await readStoredTab(env, documentId, tabId);
  if (!stored) return notFound();
  if (stored.tab.elements.length > AI_DRAW_TAB_MAX_ELEMENTS)
    return refuse(413, 'ai_draw_too_big', AI_DRAW_WORDS.tooBig);

  const ai = await aiFor(ctx, accountId, document, body, prompt);
  if ('refused' in ai) return ai.refused;
  const started = Date.now();
  // Its focus rings on what it works on: the selected elements the tab holds.
  const held = new Set(stored.tab.elements.map((el) => el.id));
  const presence = await showPresence(
    ctx,
    accountId,
    documentId,
    tabId,
    selection.filter((id) => held.has(id)),
  );
  let planned: Awaited<ReturnType<typeof planAiDraw>>;
  try {
    planned = await planAiDraw(
      {
        tab: stored.tab,
        rev: stored.rev,
        prompt,
        selection,
        turns: turnsOf(body['turns']),
        maxTokens: AI_DRAW_MAX_TOKENS,
        viewBudget: AI_DRAW_VIEW_BUDGET,
      },
      ai.ask,
    );
  } finally {
    if (presence) ctx.waitUntil?.(clearPresence(ctx, accountId, documentId, tabId));
  }
  // What was drawn, how big the tab is, the asks and the time: never the prompt, the tab or the reply.
  const log = (answer: string, extra: Record<string, unknown> = {}) =>
    console.info('[ai-draw] planned', {
      answer,
      provider: ai.provider,
      elements: stored.tab.elements.length,
      selected: selection.length,
      asks: planned.asks,
      tookMs: Date.now() - started,
      ...extra,
    });
  // Each answer that could not be used, by the problem's codes: never its words, which can quote the tab and answer.
  for (const refusal of planned.refusals)
    console.info('[ai-draw] refused', { ...refusal, provider: ai.provider });
  if (!planned.ok) {
    log(planned.error, planned.findings ? { findings: planned.findings.map((f) => f.code) } : {});
    if (planned.error === 'ai_draw_unclean')
      ctx.waitUntil?.(reportServerEvent(env, 'UI', 'Refused', 'AiDrawUnclean'));
    if (planned.error === 'ai_draw_failed')
      return refuse(502, 'ai_draw_failed', AI_DRAW_WORDS.failed);
    const words =
      planned.error === 'ai_draw_unclean'
        ? AI_DRAW_WORDS.unclean
        : planned.error === 'ai_draw_redraw'
          ? AI_DRAW_WORDS.redraw
          : AI_DRAW_WORDS.unreadable;
    return refuse(422, planned.error, words);
  }
  if ('nothing' in planned) {
    log('nothing');
    return json({
      draft: null,
      reply: planned.nothing || AI_DRAW_WORDS.nothing,
      provider: ai.provider,
    });
  }
  // The credits, now a draft that passed the gate is in hand (Pro on, built-in AI only).
  const unpaid = await ai.charge(AI_CREDIT_COSTS.diagramDraw);
  if (unpaid) {
    log('capped');
    return unpaid;
  }
  const { draft } = planned;
  log('drafted', {
    mode: draft.mode,
    ...draft.counts,
    large: draft.large,
    repaired: planned.repaired,
    crossings: draft.lint.measures.crossings ?? null,
  });
  const answer: AiDrawResponse = { draft, provider: ai.provider };
  return json(answer);
}

type DrawAi = {
  provider: string;
  ask: AiDrawAsker;
  charge: (credits: number) => Promise<Response | null>;
};

// Which AI answers: Ask's rule (a key, else built-in AI on the day's count and credits), or, on a localhost api with
// AI_DRAW_REPLAY=1, the eval's recorded answers (nothing counted or charged).
async function aiFor(
  ctx: DocumentRouteContext,
  accountId: string,
  document: { id: string; ownerId: string; teamId?: string | null },
  body: Record<string, unknown>,
  prompt: string,
): Promise<DrawAi | { refused: Response }> {
  const { env } = ctx;
  if (replaysAiDraw(env))
    return { provider: 'replay', ask: await replayAsker(prompt), charge: async () => null };
  const ai = await openAiDraft(
    {
      request: ctx.request,
      accountId,
      itemId: document.id,
      aiKey: () => personAiKey(accountCredentials(env), ctx, itemSpaceId(document)),
      builtIn: env.AI ?? null,
      spend: (who, now, cap) => spendAsk(env.DOCUMENT_ROOM, who, now, cap),
      // Null with Pro off: no grant is read and the subscription service is never asked.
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
      builtInChosen: body['ai'] === 'built-in',
      codes: CODES,
      words: DRAFT_WORDS,
      refuse,
      log: 'ai-draw',
    },
  );
  if ('refused' in ai) return ai;
  const timeoutMs =
    ai.provider === 'built-in' ? AI_DRAW_BUILT_IN_TIMEOUT_MS : AUTOMATION_KEYED_TIMEOUT_MS;
  return {
    provider: ai.provider,
    ask: async (modelRequest) => {
      ctx.waitUntil?.(reportServerEvent(env, 'UI', 'Ran', 'AiDraw'));
      const asked = await ai.ask(modelRequest, { timeoutMs });
      return 'refused' in asked ? null : asked.text;
    },
    charge: (credits) => ai.charge(credits),
  };
}

async function handleApply(
  ctx: DocumentRouteContext,
  accountId: string,
  document: Parameters<typeof submitChangeset>[0]['document'],
  tabId: string,
): Promise<Response> {
  const raw = await bodyOf(ctx.request, AI_DRAW_BODY_MAX * 8);
  if (!raw) return refuse(400, 'ai_draw_invalid', AI_DRAW_WORDS.invalid);
  // Only operations: a draft never replaces a tab or restyles it whole.
  if (raw['replace'] !== undefined || raw['style'] !== undefined || raw['operations'] === undefined)
    return refuse(400, 'ai_draw_invalid', AI_DRAW_WORDS.invalid);
  const parsed = parseChangesetRequest(
    { operations: raw['operations'], base: raw['base'], summary: raw['summary'] },
    engineLog({ documentId: document.id, tabId }),
  );
  if (!parsed.ok) return json(parsed.refusal.body, { status: parsed.refusal.status });
  const author = await authorOf(ctx, accountId);
  const result = await submitChangeset({
    env: ctx.env,
    document,
    tabId,
    request: parsed.value,
    dryRun: false,
    author,
    // The person's AI, as an agent: attributed, held checks on, the history's agent row, revertable.
    teams: ctx.teams ?? null,
    tokenId: aiDrawTokenId(accountId),
    tokenName: AI_DRAW_AGENT_NAME,
    agentName: AI_DRAW_AGENT_NAME,
    frontDoor: 'Editor',
    mayCreateTab: false,
    ...(ctx.waitUntil ? { waitUntil: ctx.waitUntil } : {}),
  });
  const error = (result.body as { error?: unknown } | null)?.error;
  console.info('[ai-draw] applied', {
    status: result.status,
    ...(typeof error === 'string' ? { error } : {}),
  });
  if (result.status === 409 && error === 'changeset_conflict')
    return refuse(409, 'ai_draw_conflict', AI_DRAW_WORDS.conflict);
  if (result.status === 409 && error === 'elements_held')
    return refuse(409, 'ai_draw_held', AI_DRAW_WORDS.held);
  if (result.status === 409 && error === 'tab_busy')
    return refuse(409, 'ai_draw_conflict', AI_DRAW_WORDS.conflict);
  return json(result.body, { status: result.status });
}

// The AI's presence on the tab while it draws (docs/specs/024-agents/agent-presence.md): collaborators see "Drawing
// with AI" under the person's name. Best effort: a room that is down never stops a draw.
async function showPresence(
  ctx: DocumentRouteContext,
  accountId: string,
  documentId: string,
  tabId: string,
  focus: string[],
): Promise<boolean> {
  try {
    const author = await authorOf(ctx, accountId);
    await putAgentPresence(ctx.env, {
      documentId,
      tokenId: aiDrawTokenId(accountId),
      tabId,
      personTag: await personTagFor(documentId, accountId),
      shareCode: grantOn(ctx, documentId)?.shareCode ?? null,
      name: author.name,
      color: author.color,
      role: 'edit',
      status: AI_DRAW_PRESENCE_STATUS,
      focus,
      ttlMs: PRESENCE_TTL_MS,
      mode: 'set',
    });
    return true;
  } catch (err) {
    console.warn('[ai-draw] presence unavailable', { documentId, tabId, error: String(err) });
    return false;
  }
}

async function clearPresence(
  ctx: DocumentRouteContext,
  accountId: string,
  documentId: string,
  tabId: string,
): Promise<void> {
  try {
    await deleteAgentPresence(ctx.env, documentId, aiDrawTokenId(accountId), tabId);
  } catch (err) {
    console.warn('[ai-draw] presence not cleared', { documentId, tabId, error: String(err) });
  }
}
