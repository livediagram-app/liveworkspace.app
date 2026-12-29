// Describing with AI, `POST /api/site-ai` (docs/specs/030-site/site-ai.md): the person's words for one section (the
// Section Library's Describe a New One), a whole first site (Start a Site's Describe It) or a new page (Add Page's
// Build with AI, whose words are the page's brief) go to a model with the library's kinds, variants, templates and
// themes as context (@livesites/templates/site/describe), and the reply is
// read before it is answered, asked once more when it does not read. The request is built here from `purpose`: the
// caller sends only its words, never a prompt. Which AI answers is Ask's rule (@liveworkspace/ask/server openAiDraft):
// the person's or the team's key unless built-in AI was picked, else built-in AI on Ask's daily count and, with Pro on,
// an AI credit once the answer is in hand. Only an Editor of the site is answered. Nothing is made here: the editor
// builds the section or the site from the reply as the person's own edit. Every refusal is fixed words; the words and
// the reply are never logged.
import {
  ASK_CREDITS_WORDS,
  ASK_WORDS,
  askCreditsOf,
  openAiDraft,
  spendAsk,
  type AiDraft,
  type AiDraftCodes,
  type AiDraftSharedCode,
} from '@liveworkspace/ask/server';
import { personAiKey } from '@liveworkspace/auth-client/ai-key';
import { AUTOMATION_KEYED_TIMEOUT_MS } from '@liveworkspace/automations/room';
import { AI_CREDIT_COSTS } from '@liveworkspace/subscription';
import {
  SITE_AI_BODY_MAX,
  SITE_AI_WORDS,
  type SiteAiError,
  type SiteAiPurpose,
  type SiteAiResponse,
} from '@livesites/api-schema';
import {
  PAGE_BRIEF_MAX,
  SECTION_DESCRIBE_MAX,
  SITE_DESCRIBE_MAX,
  describePageMessage,
  describePageSystem,
  describePrompt,
  describeSiteMessage,
  describeSiteSystem,
  parseDescribed,
  parseDescribedPage,
  parseDescribedSite,
} from '@livesites/templates/site/describe';
import { accountCredentials } from '../auth/accounts';
import { json, methodNotAllowed, notFound, signInRequired } from '../responses';
import type { RouteContext } from './context';
import { resolveSiteGrant } from './site-grant';

type ModelRequest = Parameters<AiDraft['ask']>[0];

const ID_MAX = 200;
// The first ask, and one more when its reply does not read.
const ASKS_MAX = 2;
// Built-in AI's wait for one answer: a section's is short; a page's longer; a whole site's every word longer still
// (site-ai.md "The route").
const BUILT_IN_TIMEOUT_MS = { section: 30_000, page: 45_000, site: 60_000 } as const;
// The reply's cap in tokens.
const MAX_TOKENS = { section: 1_500, page: 4_000, site: 8_000 } as const;
// The longest words each purpose takes: a page's are its brief.
const WORDS_MAX = {
  section: SECTION_DESCRIBE_MAX,
  page: PAGE_BRIEF_MAX,
  site: SITE_DESCRIBE_MAX,
} as const;
const PURPOSES: readonly SiteAiPurpose[] = ['section', 'site', 'page'];

const CODES: AiDraftCodes<Exclude<SiteAiError, AiDraftSharedCode>> = {
  unavailable: 'site_ai_unavailable',
  limit: 'site_ai_built_in_limit',
  failed: 'site_ai_failed',
};

const DRAFT_WORDS = {
  notSetUp: SITE_AI_WORDS.notSetUp,
  limit: ASK_WORDS.limit,
  countFailed: ASK_WORDS.countFailed,
  used: ASK_CREDITS_WORDS.used,
};

const refuse = (
  status: number,
  error: SiteAiError,
  message: string,
  more: Record<string, unknown> = {},
) => json({ error, message, ...more }, { status });

const idOf = (v: unknown): string | null =>
  typeof v === 'string' && v !== '' && v.length <= ID_MAX ? v : null;

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

async function bodyOf(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const raw = await request.text();
    if (raw.length > SITE_AI_BODY_MAX) return null;
    const body: unknown = JSON.parse(raw);
    return isRecord(body) ? body : null;
  } catch {
    return null;
  }
}

/** The model's request for a purpose: the system prompt and the fenced words, and on a second ask the first reply
 *  with why it did not read. */
export function siteAiRequest(
  purpose: SiteAiPurpose,
  words: string,
  previous?: string,
): ModelRequest {
  const section = purpose === 'section' ? describePrompt(words) : null;
  const system = section
    ? section.system
    : purpose === 'page'
      ? describePageSystem()
      : describeSiteSystem();
  const message = section
    ? section.message
    : purpose === 'page'
      ? describePageMessage(words)
      : describeSiteMessage(words);
  const messages: ModelRequest['messages'] = [{ role: 'user', content: message }];
  if (previous !== undefined) {
    messages.push({ role: 'assistant', content: previous.slice(0, 6_000) });
    messages.push({
      role: 'user',
      content:
        'That reply could not be read. Answer again with the JSON alone, in the shape asked for, using only the ids listed.',
    });
  }
  return { system, messages, maxTokens: MAX_TOKENS[purpose], effort: 'low' };
}

/** Whether a reply reads for its purpose. */
export const readsAs = (purpose: SiteAiPurpose, reply: string): boolean =>
  purpose === 'section'
    ? parseDescribed(reply) !== null
    : purpose === 'page'
      ? parseDescribedPage(reply) !== null
      : parseDescribedSite(reply) !== null;

export async function handleSiteAi(ctx: RouteContext): Promise<Response> {
  if (ctx.segments.length !== 2) return notFound();
  if (ctx.request.method !== 'POST') return methodNotAllowed();
  // Signed in, as Ask: a guest is told it needs an account; no identity at all is asked to sign in.
  const accountId = ctx.verifiedUserId;
  if (!accountId)
    return ctx.resolveOwner()
      ? refuse(403, 'site_ai_needs_account', SITE_AI_WORDS.needsAccount)
      : signInRequired();
  const body = await bodyOf(ctx.request);
  if (!body) return refuse(400, 'site_ai_invalid', SITE_AI_WORDS.invalid);
  const siteId = idOf(body['siteId']);
  const purpose = PURPOSES.find((p) => p === body['purpose']) ?? null;
  const words = typeof body['words'] === 'string' ? body['words'].trim() : '';
  if (!siteId || !purpose || !words || words.length > WORDS_MAX[purpose])
    return refuse(400, 'site_ai_invalid', SITE_AI_WORDS.invalid);

  // The role is the index's grant on the site, never the request: only an Editor is answered. No grant is a site kept
  // in this browser only, which is the caller's own.
  const grant = await resolveSiteGrant(ctx, siteId);
  if (grant instanceof Response) return grant;
  if (grant && (grant.trashed || grant.level !== 'edit'))
    return refuse(403, 'site_ai_no_access', SITE_AI_WORDS.noAccess);

  const { env } = ctx;
  const ai = await openAiDraft(
    {
      request: ctx.request,
      accountId,
      itemId: siteId,
      aiKey: (teamId) => personAiKey(accountCredentials(env), ctx, teamId),
      builtIn: env.AI ?? null,
      spend: (who, now, cap) => spendAsk(env.SITE_ROOM, who, now, cap),
      credits: askCreditsOf({
        env,
        app: 'livesites.app',
        rooms: env.SITE_ROOM,
        teams: ctx.teams,
        grant: (itemId) => resolveSiteGrant(ctx, itemId),
      }),
    },
    {
      accountId,
      teamId: idOf(body['teamId']),
      builtInChosen: body['ai'] === 'built-in',
      codes: CODES,
      words: DRAFT_WORDS,
      refuse,
      log: 'site-ai',
    },
  );
  if ('refused' in ai) return ai.refused;

  const timeoutMs =
    ai.provider === 'built-in' ? BUILT_IN_TIMEOUT_MS[purpose] : AUTOMATION_KEYED_TIMEOUT_MS;
  const started = Date.now();
  let asks = 0;
  // The purpose, the answer, the asks and the time: never the words or a reply.
  const done = (answer: string, response: Response) => {
    console.info('[site-ai] asked', { purpose, answer, asks, tookMs: Date.now() - started });
    return response;
  };
  let previous: string | undefined;
  for (let n = 0; n < ASKS_MAX; n++) {
    asks += 1;
    const asked = await ai.ask(siteAiRequest(purpose, words, previous), { timeoutMs });
    if ('refused' in asked) return done('failed', asked.refused);
    if (!readsAs(purpose, asked.text)) {
      previous = asked.text;
      continue;
    }
    // The credit, now the answer is in hand (Pro on, built-in AI only).
    const unpaid = await ai.charge(AI_CREDIT_COSTS.ask);
    if (unpaid) return done('capped', unpaid);
    const answer: SiteAiResponse = { reply: asked.text, provider: ai.provider };
    return done('answered', json(answer));
  }
  return done('unreadable', refuse(422, 'site_ai_unreadable', SITE_AI_WORDS.unreadable));
}
