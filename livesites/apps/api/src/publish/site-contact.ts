// Contact answers (docs/specs/040-publishing/hosting.md "Contact answers", blueprint publish-api.md "Contact
// answers"): POST /api/site-contact, public, from the host's `/_contact/<section id>` (forwarded with the visitor's
// network). The live build's `_host/contact.json` names the form's fields and where its answers go, so nothing the
// post says chooses a destination: the site owner's verified account email, or one card in a liveplanner plan
// through its internal door (LIVEPLANNER_KEY). Limited per network and per site. Nothing is kept here.
import { clientIp, clientNetwork } from '@liveworkspace/api-kit/client-ip';
import type { ContactSendTo, HostContact } from '@livesites/design/site';
import { emailOf } from '../accounts/people';
import { sendEmail } from '../email/client';
import { contactEmail } from '../email/templates';
import { CORS_HEADERS } from '../responses';
import type { Env } from '../types';
import { addressUrlOf } from './publish-env';
import { siteRegistry } from './site-registry';

const MAX_BODY = 64 * 1024;
const ID = /^[A-Za-z0-9_-]{1,100}$/;
const ANSWER_MAX = 10_000;
const TITLE_MAX = 200;
const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;

const reply = (status: number, error?: string) =>
  new Response(error ? JSON.stringify({ error }) : null, {
    status,
    headers: { ...CORS_HEADERS, ...(error ? { 'Content-Type': 'application/json' } : {}) },
  });

type ContactFile = { siteName?: string; contacts?: Record<string, HostContact> };

async function contactOf(
  env: Env,
  siteId: string,
  buildId: string,
  sectionId: string,
): Promise<{ siteName: string; contact: HostContact } | null> {
  const object = await env.SITES_BUCKET?.get(`sites/${siteId}/${buildId}/_host/contact.json`);
  if (!object) return null;
  try {
    const file = JSON.parse(await new Response(object.body).text()) as ContactFile;
    const contact = file.contacts?.[sectionId];
    if (!contact || !Array.isArray(contact.fields)) return null;
    return { siteName: (file.siteName || 'Your site').slice(0, 200), contact };
  } catch {
    return null;
  }
}

/** The answers in the form's field order, with their labels: only the fields the build names, each capped. */
export function labelledAnswers(
  contact: HostContact,
  answers: Record<string, unknown>,
): { label: string; kind: string; value: string }[] {
  return contact.fields.flatMap((f) => {
    const v = answers[f.id];
    const value = typeof v === 'string' ? v.trim().slice(0, ANSWER_MAX) : '';
    return value ? [{ label: f.label, kind: f.kind, value }] : [];
  });
}

/** The visitor's address, from the form's first email field, when it reads as one. */
export function replyToOf(rows: readonly { kind: string; value: string }[]): string | null {
  const email = rows.find((r) => r.kind === 'email')?.value ?? '';
  return EMAIL.test(email) && email.length <= 254 ? email : null;
}

/** A card's title: the answer to a field named like a name, else the first one, on one line and capped. */
export function cardTitleOf(rows: readonly { label: string; value: string }[], siteName: string) {
  const named = rows.find((r) => /\bname\b/i.test(r.label)) ?? rows[0];
  const line = (named?.value ?? '').split(/\s+/).filter(Boolean).join(' ');
  return (line || `Message from ${siteName}`).slice(0, TITLE_MAX);
}

async function toPlan(
  env: Env,
  owner: string,
  send: Extract<ContactSendTo, { kind: 'plan' }>,
  siteId: string,
  siteName: string,
  rows: { label: string; value: string }[],
  replyTo: string | null,
): Promise<number> {
  const key = env.LIVEPLANNER_KEY;
  if (!key || !env.LIVEPLANNER_API) {
    console.warn('[site-contact] plan not reached', { reason: 'no_key_or_binding' });
    return 503;
  }
  const body = {
    owner,
    planId: send.planId,
    typeId: send.cardTypeId,
    status: send.status,
    title: cardTitleOf(rows, siteName),
    description: rows.map((r) => `${r.label}: ${r.value}`).join('\n\n'),
    // Each answer by its label, for the card type's fields of the same names (hosting.md "Contact answers").
    answers: rows.map((r) => ({ label: r.label, value: r.value })),
    ...(replyTo ? { replyTo } : {}),
    siteId,
    siteName,
  };
  try {
    const res = await env.LIVEPLANNER_API.fetch(
      new Request('https://planner.internal/api/internal/site-contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify(body),
      }),
    );
    if (!res.ok) console.warn('[site-contact] plan refused', { status: res.status });
    return res.ok ? 201 : res.status === 429 ? 429 : res.status === 413 ? 413 : 409;
  } catch (err) {
    console.warn('[site-contact] plan not reached', { reason: String(err) });
    return 502;
  }
}

export async function handleSiteContact(
  request: Request,
  env: Env,
  waitUntil: (p: Promise<unknown>) => void,
): Promise<Response> {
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
  const registry = siteRegistry(env);
  const site = registry ? await registry.site(siteId) : null;
  if (!site || site.state !== 'live' || !site.buildId) return reply(404, 'gone');
  // One site's form never floods its owner: its own cap beside the network's.
  if (
    env.CONTACT_RATE_LIMITER &&
    !(await env.CONTACT_RATE_LIMITER.limit({ key: `site:${siteId}` })).success
  )
    return reply(429, 'busy');
  const found = await contactOf(env, siteId, site.buildId, sectionId);
  if (!found) return reply(404, 'gone');
  const rows = labelledAnswers(found.contact, answers);
  if (!rows.length) return reply(400, 'empty');
  const replyTo = replyToOf(rows);
  const send = found.contact.sendTo;
  if (send?.kind === 'plan') {
    const status = await toPlan(env, site.owner, send, siteId, found.siteName, rows, replyTo);
    return status === 201 ? reply(201) : reply(status, 'not_sent');
  }
  const to = await emailOf(env, site.owner);
  if (!to) {
    console.warn('[site-contact] no owner address', { siteId });
    return reply(503, 'not_sent');
  }
  waitUntil(
    sendEmail(env, {
      to,
      ...contactEmail(env, {
        siteName: found.siteName,
        host: site.primary ? addressUrlOf(env, site.primary) : null,
        rows,
      }),
      ...(replyTo ? { replyTo } : {}),
    }),
  );
  return reply(201);
}
