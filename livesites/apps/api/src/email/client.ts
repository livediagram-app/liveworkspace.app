// docs/specs/014-identity/transactional-email.md: livesites's email, sent through Cloudflare Email Service's
// `send_email` binding by the shared @liveworkspace/email (liveworkspace/docs/specs/003-accounts/email.md). The whole email feature is
// gated on the `EMAIL` binding: absent, every send is a no-op, so a deployment with email off does zero extra work.
// Sends are best-effort: this never throws, so an email failure can't fail or delay the request that triggered it
// (callers run sends inside ctx.waitUntil or the daily cron).

import { redactAddress, sendEmail as sendThroughBinding } from '@liveworkspace/email';
import type { Env } from '../types';
import { reportServerEvent } from '../server-telemetry';
import type { EmailKind } from './templates';
import { withoutTrailingSlashes } from '@liveworkspace/api-schema/url-slashes';

const DEFAULT_FROM = 'livesites <hello@livesites.app>';
const DEFAULT_BASE_URL = 'https://www.livesites.app';

export function emailEnabled(env: Env): boolean {
  return env.EMAIL !== undefined && env.EMAIL !== null;
}

// Public origin for links in emails. Trailing slashes stripped so callers can
// always template `${appBaseUrl(env)}/path`.
export function appBaseUrl(env: Env): string {
  return withoutTrailingSlashes(env.APP_BASE_URL ?? DEFAULT_BASE_URL);
}

type EmailMessage = {
  // Which template this is, for the docs/specs/017-telemetry/telemetry.md 'Email' telemetry below. Comes
  // from the builder's own return, so callers never spell it out.
  kind: EmailKind;
  to: string;
  subject: string;
  html: string;
  // For opt-out emails: a URL where the recipient can manage / turn off this
  // category. Emitted as a `List-Unsubscribe` header so mail clients can surface
  // a native unsubscribe affordance (we point it at the profile page rather than
  // a one-click POST endpoint, by design, per docs/specs/014-identity/transactional-email.md).
  unsubscribeUrl?: string;
  // `unsubscribeUrl` is a one-click POST door (RFC 8058), sent with List-Unsubscribe-Post: a rule's email to a
  // typed-in address (@liveworkspace/automations/room email.ts).
  oneClick?: boolean;
  /** Where a reply goes (a site's Contact form: the visitor). */
  replyTo?: string;
};

/** `unsure`: no answer came, so it may have gone; Email Service's own refusals carry a code, and then it never did. */
export async function sendEmail(
  env: Env,
  msg: EmailMessage,
): Promise<{ sent: boolean; unsure?: true }> {
  if (!emailEnabled(env)) return { sent: false };
  try {
    // @liveworkspace/email gives up after 10 s, so a hung send can't hold the daily email cron behind it.
    await sendThroughBinding(env.EMAIL!, {
      from: env.EMAIL_FROM ?? DEFAULT_FROM,
      to: msg.to,
      subject: msg.subject,
      html: msg.html,
      ...(msg.unsubscribeUrl ? { unsubscribeUrl: msg.unsubscribeUrl } : {}),
      ...(msg.unsubscribeUrl && msg.oneClick ? { oneClick: true } : {}),
      ...(msg.replyTo ? { replyTo: msg.replyTo } : {}),
    });
  } catch (err) {
    // One anonymous telemetry row per outcome (docs/specs/017-telemetry/telemetry.md), written server-side
    // because nothing about an email reaches a browser: the send happens in a cron or a waitUntil after the
    // response has gone. Without it the notifications (docs/specs/014-identity/transactional-email.md) were
    // unmeasurable and a refused sender was invisible. The code is Email Service's (E_RECIPIENT_SUPPRESSED, …);
    // a timeout or anything without one counts as Network. reportServerEvent gates on TELEMETRY_ENABLED and
    // swallows its own failure.
    const code = (err as { code?: unknown } | null)?.code;
    // By its kind: a rule may put a visitor's words in the subject.
    console.error(`[email] send failed kind=${msg.kind} to=${redactAddress(msg.to)}`, err);
    await reportServerEvent(
      env,
      'Error',
      'Api',
      `${typeof code === 'string' && code ? code : 'Network'}.SendEmail`,
    );
    return typeof code === 'string' && code ? { sent: false } : { sent: false, unsure: true };
  }
  await reportServerEvent(env, 'Email', 'Sent', msg.kind);
  return { sent: true };
}
