// Describe a Document, `POST /api/document-drafts` (docs/specs/007-editor/describe-a-document.md; blueprint "The
// api"): one step a request, for an Editor of the document who is signed in: the outline from the person's words, one
// row of it again (Regenerate), or one page of it. Each step is one AI operation on Describe a Page's door
// (draft-ai.ts), its credit spent once its words are in hand, so the api holds the limits however many pages are
// asked for. The steps' asks are document-drafts/steps.ts. Nothing is made here: the editor builds the pages, one
// edit. Every refusal is fixed words; the words, the outline and the replies are never logged.
import { AI_CREDIT_COSTS } from '@liveworkspace/subscription';
import {
  DOCUMENT_DRAFT_AUDIENCE_MAX,
  DOCUMENT_DRAFT_KINDS,
  DOCUMENT_DRAFT_PAGES_MAX,
  DOCUMENT_DRAFT_PAGES_MIN,
  DOCUMENT_DRAFT_POINT_MAX,
  DOCUMENT_DRAFT_POINTS_MAX,
  DOCUMENT_DRAFT_ROWS_MAX,
  DOCUMENT_DRAFT_SOURCE_MAX,
  DOCUMENT_DRAFT_SUMMARY_MAX,
  DOCUMENT_DRAFT_TITLE_MAX,
  DOCUMENT_DRAFT_TONES,
  DOCUMENT_DRAFT_USED_MAX,
  PAGES_REF_MAX,
  type DocumentDraftInput,
  type DocumentDraftKind,
  type DocumentDraftResponse,
  type DraftOutline,
} from '@livedocuments/api-schema';
import { recordedStepAi } from '../document-drafts/recorded';
import { draftDocumentPage, draftOutline, draftRow } from '../document-drafts/steps';
import type { DraftAsk, PageStep } from '../page-drafts/page-draft-steps';
import { json, methodNotAllowed, notFound } from '../responses';
import { readBody, type RouteContext } from './context';
import { draftAccount, idOf, openDraftAi, PAGE_DRAFT_WORDS, refuse } from './draft-ai';

const WHOLE: Record<DocumentDraftKind, string> = {
  slide: 'a deck',
  infographic: 'an infographic',
  article: 'an article',
};

export const DOCUMENT_DRAFT_WORDS = {
  needsAccount: 'Sign in to describe a document with AI.',
  invalid: `Describe the document in 1 to ${DOCUMENT_DRAFT_SOURCE_MAX.toLocaleString('en-GB')} characters, with at most ${DOCUMENT_DRAFT_ROWS_MAX} pages.`,
  offTopic: (kind: DocumentDraftKind) =>
    `That doesn't describe ${WHOLE[kind]}. Say what it is about, or paste your notes.`,
} as const;

type Step = 'outline' | 'row' | 'page';
const STEPS: readonly Step[] = ['outline', 'row', 'page'];

const text = (v: unknown, max: number): string | null =>
  typeof v === 'string' && v.length <= max ? v : null;

/** The person's words and choices, or null when any is out of bounds. */
function inputOf(body: Record<string, unknown>): DocumentDraftInput | null {
  const prompt = typeof body['prompt'] === 'string' ? body['prompt'].trim() : '';
  if (!prompt || prompt.length > DOCUMENT_DRAFT_SOURCE_MAX) return null;
  const pages = body['pages'] ?? null;
  if (
    pages !== null &&
    !(
      Number.isInteger(pages) &&
      (pages as number) >= DOCUMENT_DRAFT_PAGES_MIN &&
      (pages as number) <= DOCUMENT_DRAFT_PAGES_MAX
    )
  )
    return null;
  const audience =
    body['audience'] === undefined ? '' : text(body['audience'], DOCUMENT_DRAFT_AUDIENCE_MAX);
  const tone = body['tone'] ?? 'auto';
  if (audience === null || !DOCUMENT_DRAFT_TONES.includes(tone as never)) return null;
  return {
    prompt,
    pages: pages as number | null,
    ...(audience.trim() ? { audience: audience.trim() } : {}),
    tone: tone as DocumentDraftInput['tone'],
  };
}

/** The outline the editor sends back, as it may hold it (every text within its cap), or null. */
export function outlineOf(v: unknown): DraftOutline | null {
  if (typeof v !== 'object' || v === null) return null;
  const o = v as Record<string, unknown>;
  const title = text(o['title'], DOCUMENT_DRAFT_TITLE_MAX);
  const summary = o['summary'] === undefined ? '' : text(o['summary'], DOCUMENT_DRAFT_SUMMARY_MAX);
  const style = text(o['style'], PAGES_REF_MAX);
  const rows = Array.isArray(o['rows']) ? o['rows'] : null;
  if (title === null || summary === null || style === null || !rows) return null;
  if (rows.length === 0 || rows.length > DOCUMENT_DRAFT_ROWS_MAX) return null;
  const read: DraftOutline['rows'] = [];
  for (const r of rows) {
    if (typeof r !== 'object' || r === null) return null;
    const row = r as Record<string, unknown>;
    const rowTitle = text(row['title'], DOCUMENT_DRAFT_TITLE_MAX);
    const points = Array.isArray(row['points']) ? row['points'] : null;
    if (rowTitle === null || !points || points.length > DOCUMENT_DRAFT_POINTS_MAX) return null;
    const kept = points.map((p) => text(p, DOCUMENT_DRAFT_POINT_MAX));
    if (kept.some((p) => p === null)) return null;
    read.push({ title: rowTitle, points: kept as string[] });
  }
  return { title, summary, style, rows: read };
}

const usedOf = (v: unknown): string[] | null =>
  Array.isArray(v) &&
  v.length <= DOCUMENT_DRAFT_USED_MAX &&
  v.every((id) => typeof id === 'string' && id.length > 0 && id.length <= PAGES_REF_MAX)
    ? (v as string[])
    : null;

export async function handleDocumentDrafts(ctx: RouteContext): Promise<Response> {
  if (ctx.segments.length !== 2) return notFound();
  if (ctx.request.method !== 'POST') return methodNotAllowed();
  const accountId = draftAccount(ctx, DOCUMENT_DRAFT_WORDS.needsAccount);
  if (accountId instanceof Response) return accountId;
  const body = await readBody(ctx);
  if (body instanceof Response) return body;
  const step = STEPS.find((s) => s === body['step']);
  const kind = DOCUMENT_DRAFT_KINDS.find((k) => k === body['kind']);
  const documentId = idOf(body['documentId']);
  const tabId = idOf(body['tabId']);
  const invalid = () => refuse(400, 'page_draft_invalid', DOCUMENT_DRAFT_WORDS.invalid);
  if (!step || !kind || !documentId || !tabId) return invalid();
  const input = step === 'page' ? null : inputOf(body);
  const outline = step === 'outline' ? null : outlineOf(body['outline']);
  const index = body['index'];
  const used = step === 'page' ? usedOf(body['used'] ?? []) : [];
  if (step !== 'page' && !input) return invalid();
  if (step !== 'outline') {
    if (!outline || !Number.isInteger(index)) return invalid();
    if ((index as number) < 0 || (index as number) >= outline.rows.length) return invalid();
  }
  if (!used) return invalid();
  // A page step's tone and audience, as the outline's were chosen.
  const voice = step === 'page' ? inputOf({ ...body, prompt: 'page' }) : input;
  if (!voice) return invalid();
  const at = (index as number | undefined) ?? 0;
  const ai = await openDraftAi(
    ctx,
    {
      accountId,
      documentId,
      tabId,
      teamId: idOf(body['teamId']),
      builtInChosen: body['ai'] === 'built-in',
      log: 'document-draft',
    },
    () => recordedStepAi(kind, input?.prompt ?? null, step, at),
  );
  if (ai instanceof Response) return ai;

  const started = Date.now();
  let asks = 0;
  const ask: DraftAsk = (request) => {
    asks += 1;
    return ai.ask(request);
  };
  // The step, kind, index, layout, asks and time: never the words, the outline or a reply.
  const done = (answer: string, response: Response, layout?: string) => {
    console.info('[document-draft] step', {
      step,
      answer,
      kind,
      index: step === 'outline' ? undefined : at,
      layout,
      asks,
      tookMs: Date.now() - started,
    });
    return response;
  };
  const offTopic = () =>
    done('off_topic', refuse(422, 'page_draft_off_topic', DOCUMENT_DRAFT_WORDS.offTopic(kind)));
  const unreadable = (layout?: string) =>
    done('unreadable', refuse(422, 'page_draft_unreadable', PAGE_DRAFT_WORDS.unreadable), layout);

  let answer: DocumentDraftResponse;
  let layout: string | undefined;
  if (step === 'outline') {
    const made = await draftOutline(ask, kind, input!);
    if ('refused' in made) return done('failed', made.refused);
    if ('offTopic' in made) return offTopic();
    if ('unreadable' in made) return unreadable();
    answer = { outline: made.outline, provider: ai.provider, model: made.model };
  } else if (step === 'row') {
    const made = await draftRow(ask, kind, input!, outline!, at);
    if ('refused' in made) return done('failed', made.refused);
    if ('unreadable' in made) return unreadable();
    answer = { row: made.row, provider: ai.provider, model: made.model };
  } else {
    const made: PageStep = await draftDocumentPage(ask, kind, outline!, at, used, {
      ...(voice.audience ? { audience: voice.audience } : {}),
      ...(voice.tone ? { tone: voice.tone } : {}),
    });
    if ('refused' in made) return done('failed', made.refused, made.layout);
    if ('offTopic' in made) return offTopic();
    if ('unreadable' in made) return unreadable(made.layout);
    layout = made.draft.kind === 'layout' ? made.draft.layout : undefined;
    answer = {
      page: { draft: made.draft, ...(made.notes ? { notes: made.notes } : {}) },
      provider: ai.provider,
      model: made.model,
    };
  }
  // The step's credit, now its words are in hand (Pro on, built-in AI only).
  const unpaid = await ai.charge(AI_CREDIT_COSTS.pageDraft);
  if (unpaid) return done('capped', unpaid, layout);
  return done('drafted', json(answer), layout);
}
