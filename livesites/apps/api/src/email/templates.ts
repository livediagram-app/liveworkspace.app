// docs/specs/014-identity/transactional-email.md: the email bodies livesites sends. Plain, inline-styled, email-client-safe HTML
// (no external CSS, tables for layout where it matters). Each builder returns
// { subject, html }; links resolve against APP_BASE_URL via appBaseUrl(env).
// Content only: never a site's contents, only the user's own account facts
// plus a team name the inviter already chose.

import { xmlEscape } from '@liveworkspace/icons';
import { createItemEmails } from '@liveworkspace/email/item-emails';
import type { Env } from '../types';
import { elementThreadUrl } from '../accounts/push';
import { appBaseUrl } from './client';
import { EMAIL_SHELL, shell } from './email-shell';

export { MENTION_QUOTE_CHARS, mentionQuote } from '@liveworkspace/email/layout';

// `kind` is the template's telemetry token (docs/specs/017-telemetry/telemetry.md 'Email' category): it rides
// along on the builder's return so it reaches `sendEmail` through the same
// spread every caller already writes, rather than being re-stated (and
// forgotten) at each call site. A fixed literal, never a
// subject line or anything the recipient wrote.
export type EmailKind =
  | 'Milestone'
  | 'FirstShare'
  | 'SiteJoined'
  | 'CommentNotification'
  | 'ActionAssigned'
  | 'ApprovalRequested'
  | 'AccessRequested'
  | 'AccessGranted'
  | 'Mentioned'
  | 'AccountDeleted'
  // A rule's Send Email (docs/specs/013-workspace/automations.md; @liveworkspace/automations/room email.ts).
  | 'AutomationEmail'
  // A published site's Contact form (docs/specs/040-publishing/hosting.md "Contact answers").
  | 'EnquiriesWaiting'
  // A site put on hold, taken down or restored (docs/specs/040-publishing/abuse.md "What its owner is emailed").
  | 'SiteHeld'
  | 'SiteTakenDown'
  | 'SiteRestored';

export type RenderedEmail = {
  kind: EmailKind;
  subject: string;
  html: string;
  unsubscribeUrl?: string;
};

const emails = createItemEmails({
  shell: EMAIL_SHELL,
  baseUrl: appBaseUrl,
  escape: xmlEscape,
  product: 'livesites',
  noun: 'site',
  nouns: 'sites',
  itemUrl: (env, id) => `${appBaseUrl(env)}/site/${encodeURIComponent(id)}`,
  inboxUrl: (env, requestId) =>
    `${appBaseUrl(env)}/explorer/inbox?at=${encodeURIComponent(`r:${requestId}`)}`,
  joinedKind: 'SiteJoined',
  cut: (text, chars) => text.slice(0, chars),
  freeToStart: 'The canvas',
  startText: 'Start a new site',
  jumpStraight: 'onto the canvas',
});

export const {
  accountDeletedEmail,
  itemJoinedEmail: siteJoinedEmail,
  actionAssignedEmail,
  approvalRequestedEmail,
  commentNotificationEmail,
  milestoneEmail,
  firstShareEmail,
  accessRequestedEmail,
  accessGrantedEmail,
} = emails;

export function mentionedEmail(
  env: Env,
  authorName: string | null,
  siteName: string,
  siteId: string,
  commentText: string,
  // The thread the comment is in (a site's section thread), for the button; null opens the site.
  at: { tabId: string; elementId: string } | null = null,
): RenderedEmail {
  if (!at) return emails.mentionedEmail(env, authorName, siteName, siteId, commentText);
  const opens = {
    ctaText: 'Open the Comment',
    ctaHref: elementThreadUrl(env, siteId, at.tabId, at.elementId),
  };
  return emails.mentionedEmailAt(env, opens, authorName, siteName, commentText);
}

/** Enquiries that were kept and not sent (docs/specs/040-publishing/enquiries.md "Telling the owner"). Nothing a visitor
 *  wrote is in it. */
export function enquiriesWaitingEmail(
  env: Env,
  input: {
    count: number;
    siteName: string;
    url: string;
    why: readonly string[];
    days: number;
    /** How many the site keeps, when that many are kept and one was turned away. */
    full: number | null;
  },
): RenderedEmail {
  const { count } = input;
  const name = xmlEscape(input.siteName.trim() || 'your site');
  const many = count === 1 ? '1 enquiry is' : `${count.toLocaleString('en-GB')} enquiries are`;
  return {
    kind: 'EnquiriesWaiting',
    subject: count > 0 ? `${many} waiting for you` : 'Enquiries is full',
    html: shell(env, {
      heading: count > 0 ? `${many} waiting for you` : 'Enquiries is full',
      intro: `${
        count > 0
          ? `People wrote to you through ${name}, and ${count === 1 ? 'their answer was' : 'their answers were'} kept but not sent on.`
          : `Somebody tried to write to you through ${name}.`
      }${
        input.full === null
          ? ''
          : ` Enquiries is full: it holds ${input.full.toLocaleString('en-GB')}, and a visitor was told their message couldn’t be sent. Send some on, or delete some.`
      }`,
      ...(input.why.length ? { points: input.why.map((w) => xmlEscape(w)) } : {}),
      outro: `Each one is kept for ${input.days} days. Sending them on by hand uses no automation run.`,
      ctaText: 'See Enquiries',
      ctaHref: input.url,
      footer:
        'You’re receiving this because you own this site. It comes once a day, only while an enquiry waits.',
    }),
  };
}
