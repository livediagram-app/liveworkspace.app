// Contact answers (docs/specs/040-publishing/hosting.md "Contact answers", blueprint publish-api.md "Contact
// answers"): POST /api/site-contact, public, from the host's `/_contact/<section id>` (forwarded with the visitor's
// network; spec "A message sent twice" for `sendId`). The live build's `_host/contact.json` names the form's fields and where its answers go, so nothing the
// post says chooses a destination: the site owner's verified account email, or one card in a liveplanner plan
// through its internal door (LIVEPLANNER_KEY), made for the person who chose the plan while they can still edit it,
// else emailed to the owner (section-library.md "Who chose the plan"). Said to be sent only once the card is made or
// the email accepted. Limited per network and per site. Nothing is kept here.
import { clientIp, clientNetwork } from '@liveworkspace/api-kit/client-ip';
import {
  isContactForm,
  parseSendTo,
  type ContactSendTo,
  type HostContact,
  type Site,
} from '@livesites/design/site';
import { emailOf } from '../accounts/people';
import { sendEmail } from '../email/client';
import { contactEmail } from '../email/templates';
import { CORS_HEADERS } from '../responses';
import type { Env } from '../types';
import { checkHostnames, verifyChallenge } from './challenge';
import type { SendEnd, SendState } from './contact-sends';
import { addressUrlOf } from './publish-env';
import { siteRegistry } from './site-registry';
import { siteRoom } from '../site-client';

const MAX_BODY = 64 * 1024;
const ID = /^[A-Za-z0-9_-]{1,100}$/;
const ANSWER_MAX = 10_000;
const TITLE_MAX = 200;
/** The longest liveplanner may take to make a card. Safe range 5..25 s: the whole try must end inside SEND_HOLD_MS. */
const PLAN_TIMEOUT_MS = 15_000;
const SEND_ID = /^[A-Za-z0-9_-]{16,64}$/;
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

type PlanSend = Extract<ContactSendTo, { kind: 'plan' }>;

/** Whose the card is (section-library.md "Who chose the plan"): the person who chose the plan, else, on a form saved
 *  before the stamp or a copy, the site's owner. */
export const chooserOf = (send: PlanSend, siteOwner: string): string => send.chosenBy ?? siteOwner;

/** liveplanner's internal door, with livesites's key: its answer, or a status of our own when it isn't reached.
 *  `notChecked`: it answered that it couldn't tell whether the person may add the card, and so made none. Only its
 *  own words say that: a request that fails or times out may have been answered after the card was written. */
async function askPlanner(
  env: Env,
  body: Record<string, unknown>,
): Promise<{ status: number; notChecked?: true }> {
  const key = env.LIVEPLANNER_KEY;
  if (!key || !env.LIVEPLANNER_API) {
    console.warn('[site-contact] plan not reached', { reason: 'no_key_or_binding' });
    return { status: 503 };
  }
  try {
    const res = await env.LIVEPLANNER_API.fetch(
      new Request('https://planner.internal/api/internal/site-contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(PLAN_TIMEOUT_MS),
      }),
    );
    if (res.status !== 503) return { status: res.status };
    const said = (await res.json().catch(() => null)) as { error?: unknown } | null;
    return said?.error === 'not_checked' ? { status: 503, notChecked: true } : { status: 503 };
  } catch (err) {
    console.warn('[site-contact] plan not reached', { reason: String(err) });
    return { status: 502 };
  }
}

/** Whether the person who chose a form's plan can still edit it whole (liveplanner's `check`, which makes no card):
 *  true, false when liveplanner says they can't, null when it couldn't say. */
export async function planReachable(
  env: Env,
  send: PlanSend,
  siteOwner: string,
  siteId: string,
): Promise<boolean | null> {
  const { status } = await askPlanner(env, {
    check: true,
    owner: chooserOf(send, siteOwner),
    planId: send.planId,
    typeId: send.cardTypeId,
    status: send.status,
    siteId,
  });
  return status === 200 ? true : status === 403 ? false : null;
}

/** The Contact forms whose plan its chooser can no longer edit, by section id, for the editor's Send Answers To and
 *  What Gets Published (`GET /api/sites/<id>/publish/contact-reach`). One whose reach liveplanner couldn't say is left
 *  out: the editor warns only of what it knows. */
export async function unreachablePlans(
  env: Env,
  site: Site,
  siteOwner: string,
  siteId: string,
): Promise<string[]> {
  const plans = site.sections.flatMap((s) => {
    const send = isContactForm(site, s) ? parseSendTo(s.sendTo) : undefined;
    return send?.kind === 'plan' ? [{ id: s.id, send }] : [];
  });
  const reach = await Promise.all(plans.map((p) => planReachable(env, p.send, siteOwner, siteId)));
  return plans.filter((_, i) => reach[i] === false).map((p) => p.id);
}

/** 201 made; 403 the chooser can't edit the plan and `not_checked` nobody could say, so no card was made (the caller
 *  emails instead, either way); else the refusal to pass on. */
async function toPlan(
  env: Env,
  person: string,
  send: PlanSend,
  siteId: string,
  siteName: string,
  rows: { label: string; value: string }[],
  replyTo: string | null,
  sendId: string | null,
): Promise<number | 'not_checked'> {
  const body = {
    ...(sendId ? { sendId } : {}),
    owner: person,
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
  const { status, notChecked } = await askPlanner(env, body);
  if (notChecked) return 'not_checked';
  if (status >= 500) return status;
  if (status !== 201) console.warn('[site-contact] plan refused', { status });
  return status === 201 || status === 200
    ? 201
    : status === 403 || status === 429 || status === 413
      ? status
      : 409;
}

/** Sends the email and says how it ended: `sent`; `none`, refused, so nothing went; `email`, no answer came, so it may
 *  have gone. `late` then hears how it did end, if it ever does. */
async function emailOnce(
  env: Env,
  msg: Parameters<typeof sendEmail>[1],
  late: (end: Promise<SendEnd>) => void,
): Promise<SendEnd> {
  let end = 'none' as SendEnd;
  let settled: Promise<SendEnd> | null = null;
  const binding = env.EMAIL;
  const watched = binding && {
    send(message: Parameters<typeof binding.send>[0]) {
      end = 'email';
      const sending = binding.send(message);
      settled = sending.then(
        () => (end = 'sent'),
        // Email Service's own refusals carry a code. Without one the connection failed, and it may have gone.
        (err: unknown) =>
          (end = typeof (err as { code?: unknown })?.code === 'string' ? 'none' : 'email'),
      );
      return sending;
    },
  };
  const { sent } = await sendEmail(
    watched ? { ...env, EMAIL: watched as unknown as typeof binding } : env,
    msg,
  );
  if (sent) return 'sent';
  if (end === 'email' && settled) late(settled);
  return end;
}

/** One more answer for the dashboard's count (site-dashboard.md "Needs You"): a number, never what was sent. The answer is
 *  already on its way, so a count that fails is left out. */
async function countAnswer(env: Env, siteId: string, sectionId: string): Promise<void> {
  try {
    await siteRoom(env, siteId).noteAnswer(sectionId);
  } catch (err) {
    console.warn('[site-contact] answer not counted', { siteId, reason: String(err) });
  }
}

type WaitUntil = (p: Promise<unknown>) => void;

/** `waitUntil` keeps a message going once it is being sent, even when the host stops waiting for the answer. */
export async function handleSiteContact(
  request: Request,
  env: Env,
  waitUntil: WaitUntil = () => {},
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
  // A message sent before, asked about first: a second press or a refresh brings a token already used.
  const key = sendId ? `${siteId}:${sendId}` : null;
  const known = key ? alreadyAnswered(await registry.contactState(key)) : null;
  if (known) return known;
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
  const sending = sendMessage(env, waitUntil, {
    registry,
    key,
    sendId,
    siteId,
    sectionId,
    site,
    siteName: found.siteName,
    send: found.contact.sendTo,
    rows,
  });
  waitUntil(sending.catch(() => {}));
  return sending;
}

/** The answer for a message a try has already taken, or null when it may be sent. */
function alreadyAnswered(state: SendState): Response | null {
  if (state === 'sent') return reply(201);
  if (state === 'busy') return reply(409, 'sending');
  return state === 'unsure' ? reply(409, 'unsure') : null;
}

type Registry = NonNullable<ReturnType<typeof siteRegistry>>;

/** One message on its way, to its plan or its owner's email, claimed first and its end written down after. */
async function sendMessage(
  env: Env,
  waitUntil: WaitUntil,
  m: {
    registry: Registry;
    /** The message's row in the registry, or null for one sent without an id. */
    key: string | null;
    sendId: string | null;
    siteId: string;
    sectionId: string;
    site: { owner: string; primary: string | null };
    siteName: string;
    send: ContactSendTo | undefined;
    rows: { label: string; kind: string; value: string }[];
  },
): Promise<Response> {
  const { registry, key, siteId, sectionId, siteName, rows, send } = m;
  const replyTo = replyToOf(rows);
  // A registry that can't be told leaves the try's claim to run out, which never sends a second email.
  // A sent one is counted here, so an email whose answer comes late counts too.
  const settle = async (end: SendEnd) => {
    if (end === 'sent') await countAnswer(env, siteId, sectionId);
    if (!key) return;
    try {
      await registry.settleContact(key, end);
    } catch (err) {
      console.warn('[site-contact] end not kept', { siteId, reason: String(err) });
    }
  };
  let planTried = false;
  if (key) {
    const claim = await registry.claimContact(key, send?.kind === 'plan' ? 'plan' : 'email');
    const answered = alreadyAnswered(claim.state);
    if (answered) return answered;
    planTried = claim.planTried;
  }
  // Why a plan form's message is going by email, or null for an Email form's.
  let planMissed: 'unreached' | 'not_added' | null = null;
  if (send?.kind === 'plan') {
    const person = chooserOf(send, m.site.owner);
    const status = await toPlan(env, person, send, siteId, siteName, rows, replyTo, m.sendId);
    if (status === 201) {
      await settle('sent');
      return reply(201);
    }
    // The person who chose the plan can't edit it any more, or nobody could say whether they can: no card was made
    // either way, and the message goes to the owner's email.
    const noCard = status === 403 || status === 'not_checked';
    // Unless an earlier try may have made one: an email beside it would be the message twice.
    if (!noCard || planTried) {
      await settle(noCard || status >= 500 ? 'plan' : 'none');
      return reply(noCard ? 503 : status, 'not_sent');
    }
    planMissed = status === 403 ? 'unreached' : 'not_added';
    console.info('[site-contact] no card, emailing', { siteId, planMissed });
  }
  const to = await emailOf(env, m.site.owner).catch(() => null);
  if (!to) {
    console.warn('[site-contact] no owner address', { siteId });
    await settle('none');
    return reply(503, 'not_sent');
  }
  if (key && planMissed) await registry.contactToEmail(key);
  // Sent before the visitor is answered: the email is the only copy, so one that fails must say so.
  const end = await emailOnce(
    env,
    {
      to,
      ...contactEmail(env, {
        siteName,
        host: m.site.primary ? addressUrlOf(env, m.site.primary) : null,
        rows,
        planMissed,
      }),
      ...(replyTo ? { replyTo } : {}),
    },
    // No answer in time: the claim stands until one comes, so a try meanwhile is told it is still being sent.
    (late) => waitUntil(late.then(settle)),
  );
  if (end === 'email') {
    console.warn('[site-contact] email unanswered', { siteId });
    return reply(key ? 409 : 503, key ? 'sending' : 'not_sent');
  }
  await settle(end);
  if (end === 'sent') return reply(201);
  console.warn('[site-contact] email not sent', { siteId });
  return reply(503, 'not_sent');
}
