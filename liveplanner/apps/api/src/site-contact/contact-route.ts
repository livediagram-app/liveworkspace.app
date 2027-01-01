// POST /api/internal/site-contact (docs/specs/015-api/api.md "Internal"): a published livesites Contact form's card,
// from livesites's api with its key (LIVEPLANNER_KEY_LIVESITES), never a person's identity. `owner` is the person who
// chose the plan for the form (livesites's `sendTo.chosenBy`, else the site's owner), who must still edit the plan
// whole (person/grant-now.ts: the index's grant for them with the teams accounts has them in now, asked on every
// message): a plan they lost, one of a team they left, or one in the Trash, takes nothing.
// Then the plan's room makes one card in the type and status the site chose.
//
//   Body `sendId?` names the message: the same one sent again (its answer was lost) is the card already made, 201.
//   `answers?` ([{ label, value }]) fills the type's custom fields of the same labels; `check: true` only asks
//   whether the card could be made for them (200 { reachable: true }, or the same 403), and makes none.
//   201 { made: true }; 401 bad key; 400 invalid; 403 not_editor; 409 gone; 413 full; 429 busy; 503 not_checked (no
//   card was made) or unavailable
import { matchesServiceKey, serviceKeys } from '@liveworkspace/api-kit/service-keys';
import { levelAtLeast } from '@liveplanner/api-schema';
import type { GrantResponse } from '@liveworkspace/index-client';
import { grantNow } from '../person/grant-now';
import { planRoom } from '../plan-client';
import { sendIdOf } from '../plan-room/taken-writes';
import { json, methodNotAllowed } from '../responses';
import type { Env } from '../types';

const ID = /^[A-Za-z0-9_-]{1,100}$/;
const BODY_MAX = 48 * 1024;
const TEXT_MAX = 20_000;
const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;

const refuse = (status: number, error: string) => json({ error }, { status });

const text = (v: unknown, max: number): string => (typeof v === 'string' ? v.slice(0, max) : '');

/** A grant that edits the whole plan: no lower level, no single tab, not in the Trash. */
const editsWholePlan = (g: GrantResponse) =>
  levelAtLeast(g.level, 'edit') && g.tabId === null && !g.trashed;

const ANSWERS_MAX = 50;
const LABEL_MAX = 200;

/** Each answer by its field's label (absent is none), or null for a malformed list. */
export function answersOf(v: unknown): { label: string; value: string }[] | null {
  if (v === undefined) return [];
  if (!Array.isArray(v) || v.length > ANSWERS_MAX) return null;
  const out: { label: string; value: string }[] = [];
  for (const a of v as unknown[]) {
    const r = (a ?? {}) as Record<string, unknown>;
    if (typeof r.label !== 'string' || typeof r.value !== 'string') return null;
    out.push({ label: r.label.slice(0, LABEL_MAX), value: r.value.slice(0, TEXT_MAX) });
  }
  return out;
}

export async function handleSiteContact(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') return methodNotAllowed();
  const sent = (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!(await matchesServiceKey(sent, serviceKeys(env, 'LIVEPLANNER_KEY_LIVESITES'))))
    return refuse(401, 'unauthorized');
  let body: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (raw.length > BODY_MAX) return refuse(413, 'too_large');
    body = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return refuse(400, 'invalid');
  }
  const owner = typeof body.owner === 'string' && body.owner.length <= 200 ? body.owner : '';
  const planId = typeof body.planId === 'string' && ID.test(body.planId) ? body.planId : '';
  const typeId = typeof body.typeId === 'string' && ID.test(body.typeId) ? body.typeId : '';
  const status = text(body.status, 100).trim();
  const siteId = typeof body.siteId === 'string' && ID.test(body.siteId) ? body.siteId : '';
  if (!owner || !planId || !typeId || !status || !siteId) return refuse(400, 'invalid');
  const replyTo = text(body.replyTo, 254);
  const answers = answersOf(body.answers);
  if (!answers) return refuse(400, 'invalid');
  // Whether the person who chose the plan edits the whole of it now. Nobody could say is never a no: livesites would
  // tell the editor they can't. It is `not_checked`, which says no card was made, so livesites emails the message:
  // answer it only here, before the plan's room is asked.
  const grant = await grantNow(env, planId, owner, 'site-contact', editsWholePlan);
  if (grant === 'unavailable') return refuse(503, 'not_checked');
  if (grant === 'refused' || !editsWholePlan(grant)) return refuse(403, 'not_editor');
  // A reach check (livesites's editor asking whether the form's chooser still edits the plan): no card.
  if (body.check === true) return json({ reachable: true }, { status: 200 });
  const sendId = sendIdOf(body.sendId);
  const outcome = await planRoom(env, planId).siteContact({
    ...(sendId ? { sendId } : {}),
    siteId,
    siteName: text(body.siteName, 200),
    typeId,
    status,
    title: text(body.title, 500),
    description: text(body.description, TEXT_MAX),
    replyTo: EMAIL.test(replyTo) ? replyTo : null,
    answers,
  });
  switch (outcome) {
    case 'made':
      return json({ made: true }, { status: 201 });
    case 'gone':
      return refuse(409, 'gone');
    case 'full':
      return refuse(413, 'full');
    case 'busy':
      return refuse(429, 'busy');
    default:
      return refuse(503, 'unavailable');
  }
}
