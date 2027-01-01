// Contact answers (docs/specs/040-publishing/hosting.md "Contact answers", blueprint enquiries.md "Taking an answer"):
// POST /api/site-contact, public, from the host's `/_contact/<section id>` (forwarded with the visitor's network). The
// limits and the person check first; then the answers to the fields the live build names (`_host/contact.json`) are
// kept in the site's own storage, and only then is the visitor thanked (docs/specs/040-publishing/enquiries.md). Sending
// them on is the site's rules', after. Limited per network and per site.
import { clientIp, clientNetwork } from '@liveworkspace/api-kit/client-ip';
import { readOldSendTo, type HostContact, type OldSendTo } from '@livesites/design/site';
import { labelledAnswers } from '../enquiries/answers';
import { CORS_HEADERS } from '../responses';
import { siteRoom } from '../site-client';
import type { Env } from '../types';
import { checkHostnames, verifyChallenge } from './challenge';
import { siteRegistry } from './site-registry';

const MAX_BODY = 64 * 1024;
const ID = /^[A-Za-z0-9_-]{1,100}$/;
const SEND_ID = /^[A-Za-z0-9_-]{16,64}$/;

const reply = (status: number, error?: string) =>
  new Response(error ? JSON.stringify({ error }) : null, {
    status,
    headers: { ...CORS_HEADERS, ...(error ? { 'Content-Type': 'application/json' } : {}) },
  });

// A build made before places were rules names each form's place beside its fields: what its rule is first made from.
type LiveContact = HostContact & { sendTo?: unknown };
type ContactFile = { contacts?: Record<string, LiveContact> };

async function contactOf(
  env: Env,
  siteId: string,
  buildId: string,
  sectionId: string,
): Promise<{ contact: HostContact; old: OldSendTo | null } | null> {
  const object = await env.SITES_BUCKET?.get(`sites/${siteId}/${buildId}/_host/contact.json`);
  if (!object) return null;
  try {
    const file = JSON.parse(await new Response(object.body).text()) as ContactFile;
    const contact = file.contacts?.[sectionId];
    if (!contact || !Array.isArray(contact.fields)) return null;
    return {
      contact,
      old: contact.sendTo === undefined ? null : readOldSendTo(contact.sendTo),
    };
  } catch {
    return null;
  }
}

type Room = ReturnType<typeof siteRoom>;

// A site that can't say is asked to keep it again: the same id makes nothing twice.
const keptBefore = (room: Room, id: string): Promise<boolean> =>
  room.enquiryKept(id).catch(() => false);

export async function handleSiteContact(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST')
    return new Response(null, { status: 405, headers: { ...CORS_HEADERS, Allow: 'POST' } });
  // The caller's network (a /24 or /56), as every anonymous form limiter keys (api-kit client-ip.ts), so rotating
  // addresses inside what one person holds buys no more posts.
  const network = clientNetwork(clientIp(request));
  if (env.CONTACT_RATE_LIMITER && !(await env.CONTACT_RATE_LIMITER.limit({ key: network })).success)
    return reply(429, 'busy');
  const len = Number(request.headers.get('content-length'));
  if (Number.isFinite(len) && len > MAX_BODY) return reply(413, 'too_large');
  let body: Record<string, unknown>;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY) return reply(413, 'too_large');
    body = JSON.parse(text) as Record<string, unknown>;
  } catch {
    return reply(400, 'invalid');
  }
  const siteId = typeof body.siteId === 'string' && ID.test(body.siteId) ? body.siteId : null;
  const sectionId =
    typeof body.sectionId === 'string' && ID.test(body.sectionId) ? body.sectionId : null;
  const answers =
    body.answers && typeof body.answers === 'object'
      ? (body.answers as Record<string, unknown>)
      : {};
  if (!siteId || !sectionId) return reply(404, 'gone');
  const sendId = typeof body.sendId === 'string' && SEND_ID.test(body.sendId) ? body.sendId : null;
  const registry = siteRegistry(env);
  const site = registry ? await registry.site(siteId) : null;
  if (!registry || !site || site.state !== 'live' || !site.buildId) return reply(404, 'gone');
  // One site's form never floods its owner: its own cap beside the network's.
  if (
    env.CONTACT_RATE_LIMITER &&
    !(await env.CONTACT_RATE_LIMITER.limit({ key: `site:${siteId}` })).success
  )
    return reply(429, 'busy');
  const room = siteRoom(env, siteId);
  // A message sent before, asked about first: a second press or a refresh brings a token already used.
  if (sendId && (await keptBefore(room, sendId))) return reply(201);
  // The person check (hosting.md "The person check"): a Turnstile token for this site's Contact form, or nothing.
  const checked = await verifyChallenge(env, {
    token: body.challenge,
    ip: request.headers.get('CF-Connecting-IP'),
    action: 'contact',
    siteId,
    hostnames: checkHostnames(env),
  });
  if (checked !== 'ok') return reply(checked === 'refused' ? 403 : 503, 'challenge');
  const found = await contactOf(env, siteId, site.buildId, sectionId);
  if (!found) return reply(404, 'gone');
  const rows = labelledAnswers(found.contact, answers);
  if (!rows.length) return reply(400, 'empty');
  try {
    const taken = await room.takeEnquiry({
      id: sendId ?? crypto.randomUUID(),
      section: sectionId,
      page: found.contact.page ?? 'the Site',
      answers: rows,
      ...(found.old ? { old: found.old } : {}),
    });
    if (taken === 'kept') return reply(201);
    return taken === 'large'
      ? reply(413, 'too_large')
      : reply(taken === 'gone' ? 404 : 503, taken === 'gone' ? 'gone' : 'not_sent');
  } catch (err) {
    // Not kept, so not thanked: the host gives the visitor back what they wrote.
    console.error('[site-contact] not kept', { siteId, reason: String(err) });
    return reply(503, 'not_sent');
  }
}
