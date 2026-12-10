// The knowledgebase's settings over REST (docs/specs/030-knowledgebase/verification.md "The Review Period"):
//   GET  /api/documents/<id>/knowledge-settings                    the Review Period (every role)
//   PUT  /api/documents/<id>/knowledge-settings   { reviewEvery?, aiEditing?, aiEditUnverifies? }
//                                                                  set them (Editor: in person, or an Editor's full
//                                                                  token; AI Editing from a token only on its
//                                                                  person's request, recorded in History,
//                                                                  docs/specs/030-knowledgebase/ai-editing.md)
//   GET  /api/documents/<id>/knowledge-settings/preview?reviewEvery=
//                                                                  how many pages would be Review Due (Editor)
// The period is one value on the document's row. Setting it writes that row and nothing else: every page's state
// is worked out when read (trust.ts), so no page, trust row or index entry is rewritten however many pages there
// are. The room then owes its review check (the next review to wait for moved) and tells every open editor.
import {
  DEFAULT_AI_EDITING,
  aiEditingOf,
  isAiEditing,
  isReviewEvery,
  storedKnowledgeSettings,
} from '@liveknowledge/knowledge';
import type { KnowledgeSettings } from '@liveknowledge/document';
import type {
  KnowledgeSettingsPreviewResponse,
  KnowledgeSettingsResponse,
} from '@liveknowledge/api-schema';
import { itemAgentOf, settingChangeStatement } from '@liveworkspace/index-app';
import { getDocument } from '../db';
import { AGENT_HEADERS } from '../changesets/front-door';
import { DOCUMENT_OUTBOX } from '../document-room/document-outbox';
import { aiEditingChange } from '../knowledge/ai-editing-audit';
import { setKnowledgeSettings } from '../document-room/document-content';
import { reviewDueCount } from '../knowledge/knowledge-reads';
import { forbidden, json, methodNotAllowed, notFound } from '../responses';
import { relayPages } from '../room-client';
import type { KnowledgeRoute } from './knowledge-routes';

const PERIODS = 'reviewEvery is 30, 90, 180, 365 or "never".';
const SEND = 'Send reviewEvery, aiEditing or aiEditUnverifies.';
const invalid = (error: string, message: string) => json({ error, message }, { status: 400 });

// A period as a query carries it: the days as digits, or `never`.
const periodOf = (text: string | null): unknown =>
  text !== null && /^\d{1,3}$/.test(text) ? Number(text) : text;

async function handlePreview({ ctx, document }: KnowledgeRoute): Promise<Response> {
  const reviewEvery = periodOf(ctx.url.searchParams.get('reviewEvery'));
  if (!isReviewEvery(reviewEvery)) return invalid('invalid_review_every', PERIODS);
  const now = Date.now();
  // Two reads of one index, whatever the knowledgebase holds: what the period asked about makes due, and what is
  // due under the period it has.
  const [reviewDue, reviewDueNow] = await Promise.all([
    reviewDueCount(ctx.env, reviewEvery, now),
    reviewDueCount(ctx.env, document.knowledgeSettings.reviewEvery, now),
  ]);
  return json({ reviewEvery, reviewDue, reviewDueNow } satisfies KnowledgeSettingsPreviewResponse);
}

async function handleSet({ ctx, document, grant }: KnowledgeRoute): Promise<Response> {
  const body = (await ctx.request.json().catch(() => null)) as {
    reviewEvery?: unknown;
    aiEditing?: unknown;
    aiEditUnverifies?: unknown;
  } | null;
  if (!body || typeof body !== 'object' || Array.isArray(body))
    return invalid('invalid_body', SEND);
  const { reviewEvery, aiEditing, aiEditUnverifies } = body;
  if (reviewEvery === undefined && aiEditing === undefined && aiEditUnverifies === undefined)
    return invalid('invalid_body', SEND);
  if (reviewEvery !== undefined && !isReviewEvery(reviewEvery))
    return invalid('invalid_review_every', PERIODS);
  if (aiEditing !== undefined && !isAiEditing(aiEditing))
    return invalid('invalid_ai_editing', 'aiEditing is "suggest", "unverified" or "any".');
  if (aiEditUnverifies !== undefined && typeof aiEditUnverifies !== 'boolean')
    return invalid('invalid_ai_edit_unverifies', 'aiEditUnverifies is true or false.');
  // AI Editing is an Editor's: in person, or through their own agent when they ask (ai-editing.md "Who sets it", Work
  // Tracker 1657), never past what the person could set in the dialog. Each refusal says why.
  const touchesAi = aiEditing !== undefined || aiEditUnverifies !== undefined;
  const refused = touchesAi ? aiEditingRefusal(ctx, grant) : null;
  if (refused) {
    console.info('[knowledge] ai editing refused', { documentId: document.id, code: refused.code });
    return json({ error: refused.code, message: refused.message }, { status: 403 });
  }
  if (grant.role !== 'edit') return forbidden();
  const was = document.knowledgeSettings;
  // The labels ride the same value (page-surface.md "Page labels"): a change of one setting keeps the rest.
  const { aiEditing: _ai, aiEditUnverifies: _un, ...rest } = was;
  const level = aiEditing === undefined ? aiEditingOf(was) : aiEditing;
  const unverifies =
    aiEditUnverifies === undefined ? was.aiEditUnverifies === true : aiEditUnverifies;
  const knowledgeSettings: KnowledgeSettings = {
    ...rest,
    ...(reviewEvery === undefined ? {} : { reviewEvery }),
    ...(level !== DEFAULT_AI_EDITING ? { aiEditing: level } : {}),
    ...(unverifies ? { aiEditUnverifies: true as const } : {}),
  };
  if (storedKnowledgeSettings(knowledgeSettings) === storedKnowledgeSettings(was))
    return json({ knowledgeSettings, was } satisfies KnowledgeSettingsResponse);
  const now = Date.now();
  // A change of AI Editing in effect is History's (`setting_changed`), written with the setting in one batch.
  const agent = ctx.token ? itemAgentOf(ctx.request, ctx.token, AGENT_HEADERS) : null;
  const audit = touchesAi
    ? aiEditingChange(ctx.resolveOwner(), agent, was, knowledgeSettings, now)
    : null;
  if (
    !(await setKnowledgeSettings(
      ctx.env,
      document.id,
      knowledgeSettings,
      now,
      audit
        ? [settingChangeStatement(ctx.env.DOCUMENT_DB, DOCUMENT_OUTBOX, document.id, audit)]
        : [],
    ))
  )
    return notFound();
  if (reviewEvery !== undefined && reviewEvery !== was.reviewEvery)
    console.info('[knowledge] review period', {
      documentId: document.id,
      reviewEvery,
      was: was.reviewEvery,
    });
  if (touchesAi)
    console.info('[knowledge] ai editing', {
      documentId: document.id,
      aiEditing: level,
      aiEditUnverifies: unverifies,
      was: aiEditingOf(was),
      ...(agent ? { agent: agent.name, via: agent.via } : {}),
    });
  await relayKnowledgeSettings(ctx.env, document, knowledgeSettings);
  return json({ knowledgeSettings, was } satisfies KnowledgeSettingsResponse);
}

const ROLE_WORDS = { participate: 'a Participant', view: 'a Viewer' } as const;

/** Why this caller may not change AI Editing, or null when it may (ai-editing.md "Who sets it"): a workbench session is
 *  no agent connection; a token acts for its person, who must be an Editor, and needs the `write` scope. A person in
 *  person is left to the role gate. */
export function aiEditingRefusal(
  ctx: Pick<KnowledgeRoute['ctx'], 'token' | 'workbench'>,
  grant: Pick<KnowledgeRoute['grant'], 'personRole' | 'scopes'>,
): { code: string; message: string } | null {
  if (ctx.workbench)
    return {
      code: 'needs_a_person',
      message:
        'AI Editing is changed by an Editor in the app or through their own agent, not from an embedded editor.',
    };
  if (!ctx.token) return null;
  if (grant.personRole !== 'edit')
    return {
      code: 'ai_editing_needs_editor',
      message: `AI Editing is changed by an Editor of this knowledgebase. This connection acts for ${ROLE_WORDS[grant.personRole]} here, so it cannot change it: ask an Editor.`,
    };
  if (!grant.scopes?.includes('write'))
    return {
      code: 'ai_editing_needs_write',
      message:
        'This connection is read-only, so it cannot change AI Editing. Connect with a full token (the write scope) to change it, or change it in the app.',
    };
  return null;
}

/** To every open editor, as the document's other metadata goes: the tab list as it stands, and the settings (the
 *  Review Period and the labels). */
export async function relayKnowledgeSettings(
  env: KnowledgeRoute['ctx']['env'],
  document: KnowledgeRoute['document'],
  knowledgeSettings: KnowledgeSettings,
): Promise<void> {
  const after = (await getDocument(env, document.id)) ?? document;
  await relayPages(
    env,
    document.id,
    [
      {
        kind: 'document-meta',
        name: after.name,
        knowledgeSettings,
        tabs: after.tabs.map((t) => ({
          id: t.id,
          name: t.name,
          orderIndex: t.orderIndex,
          ...(t.folder ? { folder: t.folder } : {}),
          parent: t.parent ?? null,
        })),
      },
    ],
    '[knowledge]',
  );
}

/** Null when the path is none of these routes. */
export async function handleSettingsRoutes(route: KnowledgeRoute): Promise<Response | null> {
  const { ctx, document, grant } = route;
  const { request, segments } = ctx;
  if (segments[3] !== 'knowledge-settings') return null;
  const editor = grant.role === 'edit';
  if (segments.length === 5 && segments[4] === 'preview') {
    if (request.method !== 'GET') return methodNotAllowed();
    return editor ? handlePreview(route) : forbidden();
  }
  if (segments.length !== 4) return null;
  if (request.method === 'GET')
    return json({
      knowledgeSettings: document.knowledgeSettings,
    } satisfies KnowledgeSettingsResponse);
  if (request.method !== 'PUT') return methodNotAllowed();
  // A token or a workbench session that may not set what it sent hears why (handleSet); a person is refused here.
  return editor || ctx.token || ctx.workbench ? handleSet(route) : forbidden();
}
