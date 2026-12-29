// POST /api/internal/site-contact-plan (docs/specs/015-api/api.md "Internal"): a plan made for a livesites Contact
// form's answers, from livesites's api with its key (LIVEPLANNER_KEY_LIVESITES), as the site's owner, whose own token
// livesites checked. The index makes the item as that person (the delegate create an API client's POST /api/projects
// makes), then the plan's room answers the ordinary create with that grant, so the plan is theirs as any they make.
//
//   201 { planId, name, typeId, status }; 401 bad key; 400 invalid; the index's refusal; 503 unavailable
import { matchesServiceKey, serviceKeys } from '@liveworkspace/api-kit/service-keys';
import { createItemGrant, dropRefusedCreate, itemAgentOf } from '@liveworkspace/index-app';
import { AGENT_HEADERS } from '../changesets/front-door';
import { indexIntentOf, type CreationIntent } from '@liveplanner/api-schema';
import { indexService, type GrantCaller } from '../index-service';
import { planRoom } from '../plan-client';
import type { RouteIdentity } from '../plan-room/plan-route';
import { json, methodNotAllowed } from '../responses';
import type { Env } from '../types';
import {
  SITE_CONTACT_FIELD_KINDS,
  siteContactPlan,
  type SiteContactField,
  type SiteContactFieldKind,
} from './contact-plan';

const BODY_MAX = 32 * 1024;
const OWNER_MAX = 200;
const SITE_NAME_MAX = 200;
const LABEL_MAX = 200;
export const SITE_CONTACT_PLAN_FIELDS_MAX = 50;
const INTENT: CreationIntent = { mode: 'plan', tabKind: 'board' };

const refuse = (status: number, error: string) => json({ error }, { status });

/** The body, checked: the owner, the site's name and the form's fields, or null. */
export function readContactPlanBody(
  body: unknown,
): { owner: string; siteName: string; fields: SiteContactField[] } | null {
  if (!body || typeof body !== 'object') return null;
  const b = body as Record<string, unknown>;
  const owner = typeof b.owner === 'string' ? b.owner : '';
  if (!owner || owner.length > OWNER_MAX) return null;
  if (typeof b.siteName !== 'string' || b.siteName.length > SITE_NAME_MAX) return null;
  if (!Array.isArray(b.fields) || b.fields.length > SITE_CONTACT_PLAN_FIELDS_MAX) return null;
  const fields: SiteContactField[] = [];
  for (const f of b.fields as unknown[]) {
    const r = (f ?? {}) as Record<string, unknown>;
    const kind = r.kind as SiteContactFieldKind;
    if (typeof r.label !== 'string' || r.label.length > LABEL_MAX) return null;
    if (!SITE_CONTACT_FIELD_KINDS.includes(kind)) return null;
    fields.push({ label: r.label, kind });
  }
  return { owner, siteName: b.siteName, fields };
}

export async function handleSiteContactPlan(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') return methodNotAllowed();
  const sent = (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!(await matchesServiceKey(sent, serviceKeys(env, 'LIVEPLANNER_KEY_LIVESITES'))))
    return refuse(401, 'unauthorized');
  let parsed: unknown;
  try {
    const raw = await request.text();
    if (raw.length > BODY_MAX) return refuse(413, 'too_large');
    parsed = JSON.parse(raw);
  } catch {
    return refuse(400, 'invalid');
  }
  const body = readContactPlanBody(parsed);
  if (!body) return refuse(400, 'invalid');
  const plan = siteContactPlan(body);
  const planId = crypto.randomUUID();
  const caller: GrantCaller = { kind: 'delegate', personId: body.owner, teams: [] };
  const made = await createItemGrant(
    indexService,
    env,
    request,
    caller,
    planId,
    {
      title: plan.name,
      intent: indexIntentOf(INTENT),
      source: null,
      // The person made it from livesites's editor: no agent, unless one is named on the way.
      agent: itemAgentOf(request, null, AGENT_HEADERS) ?? undefined,
    },
    (b, status) => json(b, { status }),
  );
  if (made instanceof Response) {
    console.warn('[site-contact-plan] index.refused', { status: made.status });
    return made;
  }
  if (!made?.grant) {
    console.warn('[site-contact-plan] index.no_grant');
    return refuse(503, 'unavailable');
  }
  const identity: RouteIdentity = {
    accountUserId: body.owner,
    verifiedUserId: body.owner,
    accountEmail: null,
    owner: body.owner,
    token: null,
    workbench: null,
    teams: [],
    bearer: null,
    grant: made.grant,
  };
  const create = new Request('https://planner.internal/api/projects', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      id: planId,
      name: plan.name,
      tabs: plan.tabs,
      itemTypes: plan.itemTypes,
      intent: INTENT,
    }),
  });
  let res: Response;
  try {
    res = await planRoom(env, planId).route(create, identity);
  } catch (err) {
    console.error('[site-contact-plan] room.failed', { planId, error: String(err) });
    await dropRefusedCreate(indexService, env, caller, planId, 400);
    return refuse(503, 'unavailable');
  }
  if (res.status !== 201) {
    console.warn('[site-contact-plan] create.refused', { planId, status: res.status });
    await dropRefusedCreate(indexService, env, caller, planId, res.status);
    return refuse(res.status >= 500 ? 503 : 400, res.status >= 500 ? 'unavailable' : 'invalid');
  }
  console.info('[site-contact-plan] made', {
    planId,
    fields: plan.itemTypes.types[0]?.custom?.length,
  });
  return json(
    { planId, name: plan.name, typeId: plan.typeId, status: plan.status },
    { status: 201 },
  );
}
