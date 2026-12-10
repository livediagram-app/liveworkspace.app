// Describe a Page, `POST /api/page-drafts` (docs/specs/007-editor/describe-a-page.md; blueprint "The api"): the
// person's words made into what the next page of the tab holds, for an Editor of the document who is signed in. The
// AI is Describe's shared door (draft-ai.ts: Ask's, with Pro on one AI credit spent once the page's words are in hand).
// The asks and their reading are page-drafts/page-draft-steps.ts. Nothing is made here: the editor makes the page from
// the answer, one edit. Every refusal is fixed words, never the model's; the words and the replies are never logged.
import { AI_CREDIT_COSTS } from '@liveworkspace/subscription';
import { PAGE_DRAFT_PROMPT_MAX, type PageDraftResponse } from '@livedocuments/api-schema';
import type { PageKind } from '@livedocuments/document';
import { recordedPageAi } from '../document-drafts/recorded';
import { draftPage } from '../page-drafts/page-draft-steps';
import { json, methodNotAllowed, notFound } from '../responses';
import { readBody, type RouteContext } from './context';
import { draftAccount, idOf, openDraftAi, PAGE_DRAFT_WORDS, refuse } from './draft-ai';

export { PAGE_DRAFT_WORDS } from './draft-ai';

const KINDS: readonly PageKind[] = ['slide', 'infographic', 'article', 'flashcard'];

export async function handlePageDrafts(ctx: RouteContext): Promise<Response> {
  if (ctx.segments.length !== 2) return notFound();
  if (ctx.request.method !== 'POST') return methodNotAllowed();
  const accountId = draftAccount(ctx, PAGE_DRAFT_WORDS.needsAccount);
  if (accountId instanceof Response) return accountId;
  const body = await readBody(ctx);
  if (body instanceof Response) return body;
  const prompt = typeof body['prompt'] === 'string' ? body['prompt'].trim() : '';
  const kind = KINDS.find((k) => k === body['kind']);
  const documentId = idOf(body['documentId']);
  const tabId = idOf(body['tabId']);
  if (!prompt || prompt.length > PAGE_DRAFT_PROMPT_MAX || !kind || !documentId || !tabId)
    return refuse(400, 'page_draft_invalid', PAGE_DRAFT_WORDS.invalid);
  const ai = await openDraftAi(
    ctx,
    {
      accountId,
      documentId,
      tabId,
      teamId: idOf(body['teamId']),
      builtInChosen: body['ai'] === 'built-in',
      log: 'page-draft',
    },
    () => recordedPageAi(kind, prompt),
  );
  if (ai instanceof Response) return ai;

  const started = Date.now();
  let asks = 0;
  // The kind, the layout picked, how many asks and how long: never the words or a reply.
  const done = (answer: string, response: Response, layout?: string) => {
    console.info('[page-draft] draft', {
      answer,
      kind,
      layout,
      asks,
      tookMs: Date.now() - started,
    });
    return response;
  };
  const step = await draftPage(
    (request) => {
      asks += 1;
      return ai.ask(request);
    },
    kind,
    prompt,
  );
  if ('refused' in step) return done('failed', step.refused, step.layout);
  if ('offTopic' in step)
    return done('off_topic', refuse(422, 'page_draft_off_topic', PAGE_DRAFT_WORDS.offTopic(kind)));
  if ('unreadable' in step)
    return done(
      'unreadable',
      refuse(422, 'page_draft_unreadable', PAGE_DRAFT_WORDS.unreadable),
      step.layout,
    );
  // The credit, now the page's words are in hand (Pro on, built-in AI only).
  const unpaid = await ai.charge(AI_CREDIT_COSTS.pageDraft);
  if (unpaid) return done('capped', unpaid);
  const { draft, model } = step;
  const answer: PageDraftResponse = { draft, provider: ai.provider, model };
  return done('drafted', json(answer), draft.kind === 'layout' ? draft.layout : undefined);
}
