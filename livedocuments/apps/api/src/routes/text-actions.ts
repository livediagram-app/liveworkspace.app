// AI on selected text, `POST /api/text-actions` (docs/specs/007-editor/ai-text-actions.md; blueprint "Behaviour and
// state"): the selected words, as rich text, changed as the action asks, for an Editor or a Participant of the
// document who is signed in. The AI is Ask's (@liveworkspace/ask/server openAiDraft): the key that applies, else
// built-in AI on Ask's daily count, and with Pro on one AI credit, spent once the new words are in hand. The words go
// to the model as markup (text-actions/text-markup.ts), its answer is read back and what it lost put back
// (text-restore.ts); a link still lost, or an answer past its budget, is asked for once more. Nothing is saved: the
// editor shows a suggestion and writes it only on Accept. Every refusal is fixed words, never the model's; the words,
// the prompt and the answers are never logged.
import {
  askCreditsOf,
  openAiDraft,
  spendAsk,
  type AiDraftCodes,
  type AiDraftSharedCode,
} from '@liveworkspace/ask/server';
import { personAiKey } from '@liveworkspace/auth-client/ai-key';
import { aiSpaceOf } from '@liveworkspace/auth-client/ai-space';
import { AI_CREDIT_COSTS } from '@liveworkspace/subscription';
import {
  aiTextLength,
  aiTextPlain,
  readTextActionRequest,
  type TextActionError,
  type TextActionResponse,
} from '@livedocuments/api-schema';
import { accountCredentials } from '../auth/accounts';
import { json, methodNotAllowed, notFound, signInRequired } from '../responses';
import {
  BUDGET_SLACK,
  budgetOf,
  textActionRequest,
  withNote,
} from '../text-actions/text-action-asks';
import { readMarkup, toMarkup, toWireBlocks, type ReadBlock } from '../text-actions/text-markup';
import { restoreLost } from '../text-actions/text-restore';
import { readBody, type RouteContext } from './context';
import { resolveDocumentGrant } from './document-grant';

export const TEXT_ACTION_WORDS = {
  needsAccount: 'Sign in to use AI on your writing.',
  invalid: 'Select up to 4,000 characters of text, and choose what AI should do.',
  forbidden: 'Only an Editor or a Participant of this document can change its words.',
  unreadable: "AI's answer couldn't be read. Try again.",
  linksLost: "AI couldn't keep the links in this text. Try again, or select less.",
  notSetUp:
    "Built-in AI isn't set up on this server. Add an AI key to this space in Settings to use AI on your writing.",
  limit: "You have used today's built-in AI. Try again tomorrow, or add an AI key to this space.",
  countFailed: "The built-in AI couldn't answer just now. Try again in a moment.",
  used: "This month's AI credits are used. You can still change the words yourself.",
} as const;

const CODES: AiDraftCodes<Exclude<TextActionError, AiDraftSharedCode>> = {
  unavailable: 'text_action_unavailable',
  limit: 'text_action_built_in_limit',
  failed: 'text_action_failed',
};

const refuse = (
  status: number,
  error: TextActionError,
  message: string,
  more: Record<string, unknown> = {},
) => json({ error, message, ...more }, { status });

const lengthOf = (blocks: readonly ReadBlock[]) => aiTextLength(blocks);

export async function handleTextActions(ctx: RouteContext): Promise<Response> {
  if (ctx.segments.length !== 2) return notFound();
  if (ctx.request.method !== 'POST') return methodNotAllowed();
  // Signed in: a guest is told it needs an account, and no identity at all is asked to sign in.
  const accountId = ctx.verifiedUserId;
  if (!accountId)
    return ctx.resolveOwner()
      ? refuse(403, 'text_action_needs_account', TEXT_ACTION_WORDS.needsAccount)
      : signInRequired();
  const body = await readBody(ctx);
  if (body instanceof Response) return body;
  const request = readTextActionRequest(body);
  if (!request) return refuse(400, 'text_action_invalid', TEXT_ACTION_WORDS.invalid);
  // An Editor or a Participant of the document (both may write its words), on the tab a tab-scoped link opens when it
  // is one; never in the Trash.
  const grant = await resolveDocumentGrant(ctx, request.documentId);
  if (grant instanceof Response) return grant;
  if (
    !grant ||
    (grant.level !== 'edit' && grant.level !== 'participate') ||
    grant.trashed ||
    (grant.tab && grant.tab !== request.tabId)
  )
    return refuse(403, 'text_action_forbidden', TEXT_ACTION_WORDS.forbidden);

  const { env } = ctx;
  const door = {
    request: ctx.request,
    accountId,
    itemId: request.documentId,
    aiKey: () => personAiKey(accountCredentials(env), ctx, aiSpaceOf(grant)),
    builtIn: env.AI ?? null,
    spend: (who: string, now: number, cap: number) => spendAsk(env.DOCUMENT_ROOM, who, now, cap),
    // Null with Pro off: no grant is read and the subscription service is never asked.
    credits: askCreditsOf({
      env,
      app: 'livedocuments.app',
      rooms: env.DOCUMENT_ROOM,
      teams: ctx.teams,
      grant: (itemId) => resolveDocumentGrant(ctx, itemId),
    }),
  };
  const ai = await openAiDraft(door, {
    accountId,
    builtInChosen: request.ai === 'built-in',
    codes: CODES,
    words: TEXT_ACTION_WORDS,
    refuse,
    log: 'text-action',
  });
  if ('refused' in ai) return ai.refused;

  const started = Date.now();
  const sentLength = aiTextLength(request.blocks);
  let asks = 0;
  // The action, the length sent, how many asks and how long: never the words, the prompt or an answer.
  const done = (outcome: string, response: Response) => {
    console.info('[text-action] done', {
      outcome,
      action: request.action,
      length: sentLength,
      asks,
      tookMs: Date.now() - started,
    });
    return response;
  };

  const { markup, links, linkTexts } = toMarkup(request.blocks);
  const budget = budgetOf(request, sentLength);
  const first = textActionRequest(request, markup, budget);
  // One ask, read and with what it lost put back; null when it could not be read.
  const askAndRead = async (ask: typeof first) => {
    asks += 1;
    const answer = await ai.ask(ask);
    if ('refused' in answer) return answer;
    const read = readMarkup(answer.text);
    if (!read) return { unreadable: true as const, model: answer.model };
    const restored = restoreLost(request.blocks, read, linkTexts);
    return { ...restored, model: answer.model };
  };

  let result = await askAndRead(first);
  if ('refused' in result) return done('failed', result.refused);
  // Asked once more, told why: unreadable, a link still lost, or well past its budget.
  if ('unreadable' in result) result = await askAndRead(first);
  else if (result.missingLinks.length > 0)
    result = await askAndRead(withNote(first, { missingLinks: result.missingLinks }));
  else if (budget !== null && lengthOf(result.blocks) > budget * BUDGET_SLACK) {
    const again = await askAndRead(withNote(first, { length: lengthOf(result.blocks), budget }));
    // The shorter answer that keeps every link.
    if (
      !('refused' in again) &&
      !('unreadable' in again) &&
      again.missingLinks.length === 0 &&
      lengthOf(again.blocks) < lengthOf(result.blocks)
    )
      result = again;
  }
  if ('refused' in result) return done('failed', result.refused);
  if ('unreadable' in result)
    return done('unreadable', refuse(422, 'text_action_unreadable', TEXT_ACTION_WORDS.unreadable));
  if (result.missingLinks.length > 0)
    return done('links_lost', refuse(422, 'text_action_links_lost', TEXT_ACTION_WORDS.linksLost));

  // The credit, now the new words are in hand (Pro on, built-in AI only).
  const unpaid = await ai.charge(AI_CREDIT_COSTS.textAction);
  if (unpaid) return done('capped', unpaid);
  const blocks = toWireBlocks(result.blocks, links);
  const answer: TextActionResponse = {
    blocks,
    provider: ai.provider,
    model: result.model,
    ...(budget !== null && aiTextPlain(blocks).length > budget * BUDGET_SLACK
      ? { overBudget: true }
      : {}),
  };
  return done('answered', json(answer));
}
