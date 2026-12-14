// The knowledgebase's labels over REST (docs/specs/030-knowledgebase/page-surface.md "Page labels"; blueprint
// docs/specs/030-knowledgebase/blueprints/page-labels.md "Interfaces and contracts"):
//   GET    /api/documents/<id>/labels                        every label, most used first, with its page count
//   POST   /api/documents/<id>/labels          { name, colour?, id? }  make one (a Writer)
//   PUT    /api/documents/<id>/labels/<label>  { name?, colour? }      rename or recolour it (a Writer)
//   DELETE /api/documents/<id>/labels/<label>                         delete it (a Writer)
// The labels are one value beside the Review Period (`knowledgeSettings.labels`), and a page keeps only the ids it
// carries, so each write here is one row whatever the number of pages that carry the label: no page is rewritten.
// The open editors are told as the Review Period's are (`document-meta` with the settings).
import {
  LABEL_REFUSAL_WORDS,
  applyLabelChange,
  labelPageCounts,
  labelsByUse,
  newLabelId,
  nextLabelColour,
  type KnowledgeLabel,
  type LabelChange,
  type LabelRefusal,
} from '@liveknowledge/document';
import type {
  KnowledgeLabelChangeResponse,
  KnowledgeLabelsResponse,
} from '@liveknowledge/api-schema';
import { changeKnowledgeLabels } from '../document-room/document-content';
import { forbidden, json, methodNotAllowed, notFound } from '../responses';
import { labelsPages } from './context';
import { relayKnowledgeSettings } from './knowledge-settings-routes';
import type { KnowledgeRoute } from './knowledge-routes';

export const LABEL_REFUSAL_STATUS: Record<LabelRefusal, number> = {
  invalid_label_id: 400,
  invalid_label_name: 400,
  invalid_label_colour: 400,
  label_name_taken: 409,
  label_limit: 409,
  unknown_label: 404,
};

const refused = (refusal: LabelRefusal) =>
  json(
    { error: refusal, message: LABEL_REFUSAL_WORDS[refusal] },
    { status: LABEL_REFUSAL_STATUS[refusal] },
  );
const invalidBody = (message: string) => json({ error: 'invalid_body', message }, { status: 400 });

async function bodyOf(route: KnowledgeRoute): Promise<Record<string, unknown> | null> {
  const body: unknown = await route.ctx.request.json().catch(() => null);
  return body && typeof body === 'object' && !Array.isArray(body)
    ? (body as Record<string, unknown>)
    : null;
}

function handleList({ document }: KnowledgeRoute): Response {
  const labels = document.knowledgeSettings.labels ?? [];
  const counts = labelPageCounts(document.tabs);
  return json({
    labels: labelsByUse(labels, counts).map((l) => ({ ...l, pages: counts.get(l.id) ?? 0 })),
  } satisfies KnowledgeLabelsResponse);
}

/** The change a request asks for, against the labels as stored when it is written, or the response that refuses it. */
async function changeOf(
  route: KnowledgeRoute,
  labelId: string | undefined,
): Promise<((labels: readonly KnowledgeLabel[]) => LabelChange[]) | Response> {
  const { request } = route.ctx;
  if (request.method === 'DELETE') return () => (labelId ? [{ kind: 'delete', id: labelId }] : []);
  const body = await bodyOf(route);
  if (!body) return invalidBody('Send a JSON object.');
  if (request.method === 'POST') {
    const { name, colour } = body;
    const id = body.id === undefined ? newLabelId() : (body.id as string);
    return (labels) => [
      {
        kind: 'add',
        id,
        name: name as string,
        colour: colour === undefined ? nextLabelColour(labels) : (colour as string),
      },
    ];
  }
  if (!labelId) return () => [];
  const changes: LabelChange[] = [];
  if (body.name !== undefined)
    changes.push({ kind: 'rename', id: labelId, name: body.name as string });
  if (body.colour !== undefined)
    changes.push({ kind: 'recolour', id: labelId, colour: body.colour as string });
  if (changes.length === 0) return invalidBody('Send name, colour or both.');
  return () => changes;
}

/** Every change in turn over `labels`: the labels after them and the last label made or changed, or the first
 *  refusal. */
function applyAll(labels: readonly KnowledgeLabel[], changes: readonly LabelChange[]) {
  let list = [...labels];
  let label: KnowledgeLabel | undefined;
  for (const change of changes) {
    const result = applyLabelChange(list, change);
    if ('refusal' in result) return result;
    list = result.labels;
    label = result.label;
  }
  return { labels: list, label };
}

async function handleChange(route: KnowledgeRoute, labelId: string | undefined): Promise<Response> {
  const { ctx, document } = route;
  const asked = await changeOf(route, labelId);
  if (asked instanceof Response) return asked;
  let kinds = '';
  const changed = await changeKnowledgeLabels(
    ctx.env,
    document.id,
    (labels) => {
      const changes = asked(labels);
      kinds = changes.map((c) => c.kind).join(',');
      return applyAll(labels, changes);
    },
    Date.now(),
  );
  if (!changed) return notFound();
  const { result, settings } = changed;
  if ('refusal' in result) return refused(result.refusal);
  console.info('[knowledge] labels changed', {
    documentId: document.id,
    change: kinds,
    labels: result.labels.length,
  });
  await relayKnowledgeSettings(ctx.env, document, settings!);
  return json(
    {
      ...(result.label ? { label: result.label } : {}),
      labels: result.labels,
    } satisfies KnowledgeLabelChangeResponse,
    { status: ctx.request.method === 'POST' ? 201 : 200 },
  );
}

/** Null when the path is none of these routes. */
export async function handleLabelRoutes(route: KnowledgeRoute): Promise<Response | null> {
  const { ctx, grant } = route;
  const { request, segments } = ctx;
  if (segments[3] !== 'labels') return null;
  if (segments.length === 4) {
    if (request.method === 'GET') return handleList(route);
    if (request.method !== 'POST') return methodNotAllowed();
  } else if (segments.length === 5) {
    if (request.method !== 'PUT' && request.method !== 'DELETE') return methodNotAllowed();
  } else return null;
  // A label change is a labeller's (an Editor or a Participant, in person or through a full token), as putting one
  // on a page is, at every AI Editing level: it changes no page's writing (knowledgebase-for-agents.md "Labels for
  // agents").
  if (!labelsPages(grant)) return forbidden();
  return handleChange(route, segments[4]);
}
