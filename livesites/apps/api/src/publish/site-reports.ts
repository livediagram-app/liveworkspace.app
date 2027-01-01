// Report This Site (docs/specs/040-publishing/abuse.md "Reporting a site", blueprint publish-api.md "Reports and
// moderation"): POST /api/site-reports, public, from the host's form (forwarded with the visitor's network) or
// straight from a browser. Always 204, so a report reveals nothing about the site or whether it was kept. The
// registry keeps it (one per network per site, five an hour per network) and holds a free site three networks report
// in a day, one of them for phishing or malware, whose owner is then emailed (moderation-mail.ts). Mailed to
// ABUSE_EMAIL when set.

import { sendEmail as sendThroughBinding } from '@liveworkspace/email';
import { xmlEscape } from '@liveworkspace/icons';
import { clientRateKey } from '@liveworkspace/api-kit/client-ip';
import { isReportReason, REPORT_NOTE_MAX, REPORT_REASONS } from '@livesites/api-schema/publish';
import { sha256Hex } from '@livesites/site-build';
import { CORS_HEADERS } from '../responses';
import type { Env } from '../types';
import { addressUrlOf } from './publish-env';
import { sendOwedMail } from './moderation-mail';
import { siteRegistry } from './site-registry';

const MAX_BODY = 4096;

const accepted = () => new Response(null, { status: 204, headers: CORS_HEADERS });

async function readReport(request: Request): Promise<Record<string, unknown> | null> {
  const len = Number(request.headers.get('content-length'));
  if (Number.isFinite(len) && len > MAX_BODY) return null;
  const type = request.headers.get('content-type') ?? '';
  try {
    if (type.includes('application/json')) return await request.json<Record<string, unknown>>();
    if (type.includes('form'))
      return Object.fromEntries((await request.formData()).entries()) as Record<string, unknown>;
  } catch {
    return null;
  }
  return null;
}

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export async function handleSiteReports(
  request: Request,
  env: Env,
  waitUntil: (p: Promise<unknown>) => void,
): Promise<Response> {
  if (request.method !== 'POST')
    return new Response(null, { status: 405, headers: { ...CORS_HEADERS, Allow: 'POST' } });
  const registry = siteRegistry(env);
  if (!registry) return accepted();
  const network = clientRateKey(request);
  if (env.REPORT_RATE_LIMITER && !(await env.REPORT_RATE_LIMITER.limit({ key: network })).success)
    return accepted();
  const body = await readReport(request);
  if (!body || !isReportReason(body.reason)) return accepted();
  const host = text(body.host, 253).toLowerCase();
  if (!host) return accepted();
  const note = text(body.note, REPORT_NOTE_MAX) || null;
  const emailRaw = text(body.email, 254);
  const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailRaw) ? emailRaw : null;
  // The network is kept as a hash: enough to count it once, never the address itself.
  const networkHash = (await sha256Hex(`site-report:${network}`)).slice(0, 32);
  const outcome = await registry.report({
    host,
    reason: body.reason,
    note,
    email,
    network: networkHash,
  });
  if (outcome.held && outcome.siteId) waitUntil(sendOwedMail(env, registry, outcome.siteId));
  if (outcome.kept && env.ABUSE_EMAIL && env.EMAIL) {
    const label = REPORT_REASONS.find((r) => r.id === body.reason)?.label ?? String(body.reason);
    // The address as a person opens it (a free address's URL), never its internal key.
    const where = addressUrlOf(env, host);
    // The websites its live pages show in a frame (abuse.md "Embedded websites"): what is reported may be one of them.
    const frames = outcome.siteId
      ? ((await registry.site(outcome.siteId))?.frameOrigins ?? [])
      : [];
    waitUntil(
      sendThroughBinding(env.EMAIL, {
        from: env.EMAIL_FROM ?? 'livesites <hello@livesites.app>',
        to: env.ABUSE_EMAIL,
        subject: `Site report: ${label} on ${where}${outcome.held ? ' (put on hold)' : ''}`,
        html: `<p><strong>${xmlEscape(label)}</strong> on <strong>${xmlEscape(where)}</strong> (site ${xmlEscape(outcome.siteId ?? '')}).</p>${
          note ? `<p>${xmlEscape(note)}</p>` : ''
        }${
          frames.length ? `<p>It embeds: ${xmlEscape(frames.join(', '))}</p>` : ''
        }${email ? `<p>Reply to: ${xmlEscape(email)}</p>` : ''}${
          outcome.held
            ? '<p>The site was put on hold automatically. Restore or take it down through the moderation door.</p>'
            : ''
        }`,
      }).catch((err: unknown) =>
        console.warn('[site-reports] email failed', { reason: String(err) }),
      ),
    );
  }
  return accepted();
}
