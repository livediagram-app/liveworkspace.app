// POST /api/connected/contact-plan (docs/specs/050-connected-content/blueprints/reads-and-publish.md "The api's
// doors"; docs/specs/030-site/section-library.md "A plan made for the answers"): a liveplanner plan made for a
// Contact form's answers, as the signed-in person. liveplanner's internal door makes it with livesites's key (the one
// the published form's cards use) and the account id this api verified; the person's token never leaves here.
//
//   201 { plan: { itemId, name }, cardTypeId, status }; 400 invalid; 401 signed_out; 502 / 503 unavailable
import {
  CONTACT_PLAN_FIELD_KINDS,
  CONTACT_PLAN_FIELDS_MAX,
  type ContactPlanAnswer,
  type ContactPlanFieldKind,
  type ContactPlanRequest,
} from '@livesites/api-schema';
import type { Env } from '../types';
import type { RouteContext } from '../routes/context';
import { json } from '../responses';
import { connectedFixturesOn } from './reader-env';

const NAME_MAX = 200;
const LABEL_MAX = 200;
const ID = /^[A-Za-z0-9_.:-]{1,100}$/;

export const CONTACT_PLAN_WORDS = {
  signedOut: 'Sign in to make a plan.',
  invalid: 'That form can’t be made a plan.',
  failed: 'Couldn’t make the plan. Try again.',
} as const;

/** The body, checked and trimmed, or null. */
export function readContactPlanRequest(body: unknown): ContactPlanRequest | null {
  if (!body || typeof body !== 'object') return null;
  const b = body as Record<string, unknown>;
  if (typeof b.siteName !== 'string' || !Array.isArray(b.fields)) return null;
  if (b.fields.length > CONTACT_PLAN_FIELDS_MAX) return null;
  const fields: ContactPlanRequest['fields'] = [];
  for (const f of b.fields as unknown[]) {
    const r = (f ?? {}) as Record<string, unknown>;
    const kind = r.kind as ContactPlanFieldKind;
    if (typeof r.label !== 'string' || !CONTACT_PLAN_FIELD_KINDS.includes(kind)) return null;
    fields.push({ label: r.label.trim().slice(0, LABEL_MAX), kind });
  }
  return { siteName: b.siteName.trim().slice(0, NAME_MAX) || 'Website', fields };
}

const refuse = (status: number, error: string, message: string) =>
  json({ error, message }, { status, headers: { 'Cache-Control': 'no-store' } });

/** liveplanner's internal door, over its binding. */
async function askPlanner(env: Env, owner: string, body: ContactPlanRequest): Promise<Response> {
  const key = env.LIVEPLANNER_KEY;
  if (!key || !env.LIVEPLANNER_API) {
    console.warn('[connected] contact-plan unreached', { reason: 'no_key_or_binding' });
    return refuse(503, 'unavailable', CONTACT_PLAN_WORDS.failed);
  }
  let res: Response;
  try {
    res = await env.LIVEPLANNER_API.fetch(
      new Request('https://planner.internal/api/internal/site-contact-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify({ owner, ...body }),
      }),
    );
  } catch (err) {
    console.warn('[connected] contact-plan unreached', { reason: String(err) });
    return refuse(502, 'unavailable', CONTACT_PLAN_WORDS.failed);
  }
  const made =
    res.status === 201 ? await res.json<Record<string, unknown>>().catch(() => null) : null;
  const planId = typeof made?.planId === 'string' && ID.test(made.planId) ? made.planId : null;
  if (!made || !planId || typeof made.typeId !== 'string' || typeof made.status !== 'string') {
    console.warn('[connected] contact-plan refused', { status: res.status });
    return refuse(502, 'unavailable', CONTACT_PLAN_WORDS.failed);
  }
  console.info('[connected] contact-plan made', { fields: body.fields.length });
  const answer: ContactPlanAnswer = {
    plan: { itemId: planId, name: typeof made.name === 'string' ? made.name : body.siteName },
    cardTypeId: made.typeId,
    status: made.status,
  };
  return json(answer, { status: 201, headers: { 'Cache-Control': 'no-store' } });
}

export async function handleContactPlan(ctx: RouteContext, body: unknown): Promise<Response> {
  const read = readContactPlanRequest(body);
  if (!read) return refuse(400, 'invalid', CONTACT_PLAN_WORDS.invalid);
  // A local run with fixed sources: the fixture plan, whose card targets the fixture reader answers.
  if (connectedFixturesOn(ctx.env)) {
    const answer: ContactPlanAnswer = {
      plan: { itemId: 'plan_enquiries', name: `${read.siteName} Enquiries` },
      cardTypeId: 'task',
      status: 'todo',
    };
    return json(answer, { status: 201, headers: { 'Cache-Control': 'no-store' } });
  }
  // Only a signed-in account makes one, as itself: never a guest, an API token or a workbench session.
  if (!ctx.accountUserId || !ctx.bearer || ctx.token || ctx.workbench)
    return refuse(401, 'signed_out', CONTACT_PLAN_WORDS.signedOut);
  return askPlanner(ctx.env, ctx.accountUserId, read);
}
