// The AI door Describe a Page and Describe a Document share (docs/specs/007-editor/describe-a-page.md "Which AI makes
// it"; describe-a-document.md "Which AI makes it, and what it costs"): who may ask (an Editor of the document who is
// signed in, on the tab a tab-scoped link opens, never in the Trash), which AI asks (Ask's door: the key that applies,
// else built-in AI on Ask's daily count, with Pro on one credit spent once the words are in hand), and the fixed words
// of every refusal. With DRAFTS_RECORDED set on a local Worker, the eval's recorded replies answer instead.
import {
  askCreditsOf,
  openAiDraft,
  spendAsk,
  type AiDraft,
  type AiDraftCodes,
  type AiDraftSharedCode,
} from '@liveworkspace/ask/server';
import { ASK_MAX_ID_CHARS } from '@liveworkspace/ask';
import { personAiKey } from '@liveworkspace/auth-client/ai-key';
import { aiSpaceOf } from '@liveworkspace/auth-client/ai-space';
import type { PageDraftError } from '@livedocuments/api-schema';
import type { PageKind } from '@livedocuments/document';
import { accountCredentials } from '../auth/accounts';
import { json, signInRequired } from '../responses';
import type { RouteContext } from './context';
import { resolveDocumentGrant } from './document-grant';

const NOUN: Record<PageKind, string> = {
  slide: 'a slide',
  infographic: 'a page',
  article: 'an article',
  flashcard: 'a card',
};

export const PAGE_DRAFT_WORDS = {
  needsAccount: 'Sign in to describe a page with AI.',
  invalid: 'Describe the page in 1 to 500 characters.',
  forbidden: 'Only an Editor of this document can add a page to it.',
  offTopic: (kind: PageKind) =>
    `That doesn't describe ${NOUN[kind]}. Say what it should be about and what it should say.`,
  unreadable: "The AI's answer couldn't be read. Try again, or say it another way.",
  notSetUp:
    "Built-in AI isn't set up on this server. Add an AI key to this space in Settings to describe a page.",
  limit: "You have used today's built-in AI. Try again tomorrow, or add an AI key to this space.",
  countFailed: "The built-in AI couldn't answer just now. Try again in a moment.",
  used: "This month's AI credits are used. You can still add a page and lay it out yourself.",
} as const;

const CODES: AiDraftCodes<Exclude<PageDraftError, AiDraftSharedCode>> = {
  unavailable: 'page_draft_unavailable',
  limit: 'page_draft_built_in_limit',
  failed: 'page_draft_failed',
};

export const refuse = (
  status: number,
  error: PageDraftError,
  message: string,
  more: Record<string, unknown> = {},
) => json({ error, message, ...more }, { status });

export const idOf = (v: unknown): string | null =>
  typeof v === 'string' && v.length > 0 && v.length <= ASK_MAX_ID_CHARS ? v : null;

/** The signed-in account asking, or the answer for anyone else: a guest is told it needs an account, no identity at
 *  all is asked to sign in. */
export function draftAccount(ctx: RouteContext, needsAccount: string): string | Response {
  const accountId = ctx.verifiedUserId;
  if (accountId) return accountId;
  return ctx.resolveOwner()
    ? refuse(403, 'page_draft_needs_account', needsAccount)
    : signInRequired();
}

// The hosts a Worker answering from recorded replies serves: this machine only, so the var set on a deployed Worker by
// mistake still asks a real model.
const RECORDED_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/** Whether this Worker answers from the recorded replies: a local `wrangler dev --var DRAFTS_RECORDED:1` only. */
export const answersRecorded = (ctx: RouteContext) =>
  ctx.env.DRAFTS_RECORDED === '1' && RECORDED_HOSTS.has(new URL(ctx.request.url).hostname);

/**
 * The AI the step asks, once the caller is known to be an Editor of the tab: Ask's door, or `recorded` on a Worker
 * that answers from the recorded replies. A refusal answers in its place.
 */
export async function openDraftAi(
  ctx: RouteContext,
  where: {
    accountId: string;
    documentId: string;
    tabId: string;
    builtInChosen: boolean;
    log: string;
  },
  recorded: () => AiDraft,
): Promise<AiDraft | Response> {
  // An Editor of the document, on the tab a tab-scoped link opens when it is one; never in the Trash.
  const grant = await resolveDocumentGrant(ctx, where.documentId);
  if (grant instanceof Response) return grant;
  if (!grant || grant.level !== 'edit' || grant.trashed || (grant.tab && grant.tab !== where.tabId))
    return refuse(403, 'page_draft_forbidden', PAGE_DRAFT_WORDS.forbidden);
  if (answersRecorded(ctx)) return recorded();
  const { env } = ctx;
  const door = {
    request: ctx.request,
    accountId: where.accountId,
    itemId: where.documentId,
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
    accountId: where.accountId,
    builtInChosen: where.builtInChosen,
    codes: CODES,
    words: PAGE_DRAFT_WORDS,
    refuse,
    log: where.log,
  });
  return 'refused' in ai ? ai.refused : ai;
}
