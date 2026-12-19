// POST /api/community/feedback (liveworkspace/docs/specs/007-community/feedback.md "Sending"; blueprint feedback.md
// "Interfaces and contracts", "Security and trust"): feedback from any app's page, forwarded as a signed call to the
// Feedback board's Incoming Webhook. In order: configured, from an app's page, within the network's budget, the body
// capped and checked, within the person's budget, the screenshot stored, then the forward. Nothing is kept here; the
// logs name the outcome and the app, never what was said or who said it. Answered whether or not the Community is on,
// with CORS of its own: liveworkspace.app's pages send it too.
import {
  FEEDBACK_BODY_BYTES_MAX,
  FEEDBACK_FORWARD_TIMEOUT_MS,
  FEEDBACK_SCREENSHOT_BYTES_MAX,
  readFeedback,
  screenshotBytes,
  signWebhook,
  webhookBody,
  type Feedback,
  type FeedbackApp,
} from '@liveworkspace/feedback';
import { communityAppOfOrigin, communityNetwork } from '@liveworkspace/community';
import { readCappedBody } from '@liveworkspace/api-kit/request-body';
import { isLocalhostOrigin } from '@liveworkspace/platform-kit/worker-http';
import type { Env } from '../env';
import { json } from '../http';
import { clientIp } from '../network';
import { forumAccountOf } from '../forum/account';
import { feedbackConfig } from './config';
import { storeScreenshot } from './screenshot';

// liveworkspace.app's own pages (the Explorer, the site), which no Community app names.
const WORKSPACE_ORIGINS = new Set([
  'https://liveworkspace.app',
  'https://www.liveworkspace.app',
  'https://staging.liveworkspace.app',
]);

/** The app whose page sent it, by its Origin, or (in development) 'any' for a localhost page; null for any other. */
export function senderApp(
  origin: string | null,
  env: Pick<Env, 'ENVIRONMENT'>,
): FeedbackApp | 'any' | null {
  if (!origin) return null;
  if (WORKSPACE_ORIGINS.has(origin)) return 'liveworkspace';
  const app = communityAppOfOrigin(origin);
  if (app) return app.slice(0, -'.app'.length) as FeedbackApp;
  return env.ENVIRONMENT === 'development' && isLocalhostOrigin(origin) ? 'any' : null;
}

function cors(request: Request, env: Env, res: Response): Response {
  const origin = request.headers.get('Origin');
  const out = new Response(res.body, res);
  if (origin && senderApp(origin, env)) {
    out.headers.set('Access-Control-Allow-Origin', origin);
    out.headers.append('Vary', 'Origin');
  }
  return out;
}

const refuse = (status: number, error: string, field?: string) =>
  json(field ? { error, field } : { error }, { status });

async function withinBudget(env: Env, key: string): Promise<boolean> {
  if (!env.FEEDBACK_RATE_LIMITER) return true;
  const { success } = await env.FEEDBACK_RATE_LIMITER.limit({ key });
  return success;
}

async function readJson(request: Request): Promise<unknown | 'too_large' | null> {
  if (!request.body) return null;
  const bytes = await readCappedBody(
    request.body as ReadableStream<Uint8Array>,
    FEEDBACK_BODY_BYTES_MAX,
  );
  if (!bytes) return 'too_large';
  try {
    return JSON.parse(new TextDecoder().decode(bytes)) as unknown;
  } catch {
    return null;
  }
}

// The signed call to the board's webhook; its 202 is sent, its 429 is busy, anything else (or nothing in time) failed.
async function forward(
  url: string,
  secret: string,
  body: string,
): Promise<'sent' | 'busy' | { failed: number }> {
  const headers = {
    'Content-Type': 'application/json',
    ...(await signWebhook(secret, body, Date.now() / 1000)),
  };
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers,
      body,
      signal: AbortSignal.timeout(FEEDBACK_FORWARD_TIMEOUT_MS),
    });
    if (res.status === 202) return 'sent';
    return res.status === 429 ? 'busy' : { failed: res.status };
  } catch {
    return { failed: 0 };
  }
}

async function handle(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') return refuse(405, 'method_not_allowed');
  const config = feedbackConfig(env);
  if (!config) return refuse(503, 'feedback_unavailable');
  const sender = senderApp(request.headers.get('Origin'), env);
  if (!sender) {
    console.info('[feedback] refused', { reason: 'origin' });
    return refuse(403, 'origin_not_allowed');
  }
  if (!(await withinBudget(env, `net:${communityNetwork(clientIp(request))}`)))
    return refuse(429, 'rate_limited');
  const raw = await readJson(request);
  if (raw === 'too_large') return refuse(413, 'feedback_too_large');
  const read = readFeedback(raw);
  if (!read.ok) {
    console.info('[feedback] refused', { reason: read.field });
    if (read.tooLarge) return refuse(413, 'feedback_too_large', read.field);
    return refuse(400, 'invalid_feedback', read.field);
  }
  // Outside development the page's own site names the app; the body's word is only a local page's.
  const feedback: Feedback = {
    ...read.feedback,
    app: sender === 'any' ? read.feedback.app : sender,
  };
  // A signed-in person has a budget of their own, wherever they send from.
  const account = await forumAccountOf(request, env);
  if (account && !(await withinBudget(env, `acct:${account}`))) return refuse(429, 'rate_limited');

  let screenshotId: string | null = null;
  if (feedback.screenshot) {
    if (!config.media) {
      console.warn('[feedback] unavailable', { reason: 'media', app: feedback.app });
      return refuse(503, 'feedback_unavailable');
    }
    const bytes = screenshotBytes(feedback.screenshot);
    if (bytes.byteLength > FEEDBACK_SCREENSHOT_BYTES_MAX)
      return refuse(413, 'feedback_too_large', 'screenshot');
    const stored = await storeScreenshot(
      env,
      config.media,
      config.planId,
      feedback.screenshot,
      bytes,
    );
    if (!stored.ok) {
      if (stored.reason === 'invalid') return refuse(400, 'invalid_feedback', 'screenshot');
      console.warn('[feedback] not-sent', { step: 'screenshot', status: stored.status });
      return refuse(502, 'feedback_not_sent');
    }
    screenshotId = stored.id;
  }

  const sent = await forward(config.webhookUrl, config.secret, webhookBody(feedback, screenshotId));
  if (sent === 'sent') {
    console.info('[feedback] sent', { app: feedback.app, screenshot: screenshotId !== null });
    return json({ ok: true }, { status: 201 });
  }
  if (sent === 'busy') return refuse(429, 'rate_limited');
  console.warn('[feedback] not-sent', { step: 'webhook', status: sent.failed });
  return refuse(502, 'feedback_not_sent');
}

const ALLOWED_HEADERS = 'Content-Type, Authorization';

/** The route, its preflight included, each answer with its own CORS. */
export async function handleFeedback(request: Request, env: Env): Promise<Response> {
  if (request.method === 'OPTIONS') {
    const headers = new Headers({
      'Access-Control-Allow-Methods': 'POST',
      'Access-Control-Allow-Headers': ALLOWED_HEADERS,
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    });
    const origin = request.headers.get('Origin');
    if (origin && senderApp(origin, env)) headers.set('Access-Control-Allow-Origin', origin);
    return new Response(null, { status: 204, headers });
  }
  return cors(request, env, await handle(request, env));
}
