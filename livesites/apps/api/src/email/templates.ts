// docs/specs/014-identity/transactional-email.md: the email bodies livesites sends. Plain, inline-styled, email-client-safe HTML
// (no external CSS, tables for layout where it matters). Each builder returns
// { subject, html }; links resolve against APP_BASE_URL via appBaseUrl(env).
// Content only: never a site's contents, only the user's own account facts
// plus a team name the inviter already chose.

import { xmlEscape } from '@liveworkspace/icons';
import { createItemEmails } from '@liveworkspace/email/item-emails';
import { subjectText } from '@liveworkspace/email/layout';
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
  | 'ContactMessage'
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

export function contactEmail(
  env: Env,
  input: {
    siteName: string;
    host: string | null;
    rows: readonly { label: string; value: string }[];
    /** Why a form that sends to a plan came by email: `unreached`, its chooser can no longer edit the plan;
     *  `not_added`, the card couldn't be added just now. */
    planMissed?: 'unreached' | 'not_added' | null;
  },
): RenderedEmail {
  const name = input.siteName.trim() || 'your site';
  const points = input.rows.map(
    (r) => `<strong>${xmlEscape(r.label)}:</strong> ${xmlEscape(r.value).replace(/\n/g, '<br>')}`,
  );
  return {
    kind: 'ContactMessage',
    subject: `New message from ${subjectText(name)}`,
    html: shell(env, {
      heading: 'A new message',
      intro: `Someone wrote to you through the contact form on ${xmlEscape(name)}${
        input.host ? ` (${xmlEscape(input.host)})` : ''
      }. Reply to this email to answer them.${
        input.planMissed === 'unreached'
          ? " The plan this form sends to can't be reached, so it came by email. Choose the plan again in the form's Send Answers To."
          : input.planMissed === 'not_added'
            ? " The card couldn't be added to the form's plan just now, so the answers are here."
            : ''
      }`,
      points,
      outro: 'livesites keeps no copy of it: this email is the only one.',
    }),
  };
}
