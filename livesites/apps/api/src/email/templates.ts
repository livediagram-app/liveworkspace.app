// docs/specs/014-identity/transactional-email.md: the email bodies livesites sends. Plain, inline-styled, email-client-safe HTML
// (no external CSS, tables for layout where it matters). Each builder returns
// { subject, html }; links resolve against APP_BASE_URL via appBaseUrl(env).
// Content only: never a site's contents, only the user's own account facts
// plus a team name the inviter already chose.

import { xmlEscape } from '@liveworkspace/icons';
import { dueDayWords, mentionQuote, subjectText } from '@liveworkspace/email/layout';
import { accessGrantedParts, accessRequestedParts } from '@liveworkspace/email/access-request';
import type {
  AccessGrantedEmailInput,
  AccessRequestedEmailInput,
  ApprovalEmailInput,
} from '@liveworkspace/index-app';
import type { Env } from '../types';
import { appBaseUrl } from './client';
import { elementThreadUrl } from '../accounts/push';
import { manageNotificationsFooter, profilePath, shell } from './email-shell';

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
  | 'ContactMessage';

export type RenderedEmail = {
  kind: EmailKind;
  subject: string;
  html: string;
  unsubscribeUrl?: string;
};

export function accountDeletedEmail(env: Env): RenderedEmail {
  const base = appBaseUrl(env);
  return {
    kind: 'AccountDeleted',
    subject: 'Your livesites account has been deleted',
    html: shell(env, {
      heading: 'Your account has been deleted',
      intro:
        'This confirms that your livesites sites and your liveworkspace account have been permanently removed, as you requested. The account is closed for every liveworkspace app. There’s nothing left for you to do.',
      outro:
        'If this wasn’t you, or you change your mind, you’re always welcome back. The canvas is free and needs no account to start.',
      ctaText: 'Start a new site',
      ctaHref: `${base}/new`,
      footer:
        'This is a one-time confirmation of your account deletion. We won’t send any further email to this address.',
    }),
  };
}

// docs/specs/014-identity/profile-and-email-notifications.md: a new person opened one of the owner's shared sites for the
// first time. Sent to the site OWNER, so the site name is their own
// content coming back to them (not a docs/specs/014-identity/transactional-email.md §7 leak). `joinerName` is the
// visitor's display name when known (already visible to the owner in live
// presence / the Shared list); null falls back to "Someone".
export function siteJoinedEmail(
  env: Env,
  siteItem: { id: string; name: string },
  joinerName: string | null,
): RenderedEmail {
  const base = appBaseUrl(env);
  const who = joinerName && joinerName.trim() ? escapeHtml(joinerName.trim()) : 'Someone';
  const named = siteItem.name.trim() ? escapeHtml(siteItem.name.trim()) : 'your site';
  const whoText = joinerName && joinerName.trim() ? escapeText(joinerName.trim()) : 'Someone';
  return {
    kind: 'SiteJoined',
    subject: `${whoText} opened one of your sites`,
    html: shell(env, {
      heading: 'Someone joined your site',
      intro: `<strong>${who}</strong> just opened <strong>${named}</strong>, a site you shared. They can collaborate on it with the access you granted.`,
      outro:
        'Join notifications are on by default for sites you share. You can turn them off any time in your notification settings.',
      ctaText: 'Open the site',
      ctaHref: `${base}/site/${encodeURIComponent(siteItem.id)}`,
      footer: manageNotificationsFooter(
        env,
        'You’re receiving this because someone opened a site you shared.',
      ),
    }),
    unsubscribeUrl: profilePath(env),
  };
}

// docs/specs/012-collaboration/assigned-actions.md: someone assigned the recipient an action on a site element.
// Sent to the assignee (a joined teammate of the assigner). Opt-out
// (notifyActionAssigned). Everything user-influenced here (assigner name,
// design name, action name, description) is either the assigner's own words
// being delivered on their behalf or a design/team fact the two already
// share (docs/specs/014-identity/transactional-email.md §7), and all of it is escaped.
const ACTION_DESCRIPTION_PREVIEW_CHARS = 200;

export function actionAssignedEmail(
  env: Env,
  assignerName: string | null,
  // Null when the assignee cannot open the site (docs/specs/012-collaboration/assigned-actions.md §4): the
  // email names no site and its button opens the Explorer instead of a page they would be refused.
  siteItem: { id: string; name: string } | null,
  actionName: string,
  description: string | null,
  // Its due day (`YYYY-MM-DD`), named in the intro; null for none.
  due: string | null = null,
): RenderedEmail {
  const base = appBaseUrl(env);
  const who = assignerName && assignerName.trim() ? escapeHtml(assignerName.trim()) : 'A teammate';
  const whoText =
    assignerName && assignerName.trim() ? escapeText(assignerName.trim()) : 'A teammate';
  const liveDoc =
    siteItem && siteItem.name.trim() ? escapeHtml(siteItem.name.trim()) : 'a shared site';
  const action = escapeHtml(actionName.trim());
  const detail = description?.trim()
    ? escapeHtml(
        description.trim().length > ACTION_DESCRIPTION_PREVIEW_CHARS
          ? `${description.trim().slice(0, ACTION_DESCRIPTION_PREVIEW_CHARS)}…`
          : description.trim(),
      )
    : null;
  const dueDay = dueDayWords(due);
  const dueText = dueDay ? `, due <strong>${dueDay}</strong>` : '';
  const intro = siteItem
    ? `<strong>${who}</strong> assigned you an action on <strong>${liveDoc}</strong>: <strong>${action}</strong>${dueText}.`
    : `<strong>${who}</strong> assigned you an action: <strong>${action}</strong>${dueText}. You can’t open its site yet, so ask them to share it with you.`;
  return {
    kind: 'ActionAssigned',
    subject: `${whoText} assigned you an action`,
    html: shell(env, {
      heading: 'You have a new action',
      intro,
      ...(detail ? { outro: detail } : {}),
      ...(siteItem
        ? {
            ctaText: 'Open the site',
            ctaHref: `${base}/site/${encodeURIComponent(siteItem.id)}`,
          }
        : { ctaText: 'Open livesites', ctaHref: `${base}/explorer` }),
      footer: manageNotificationsFooter(
        env,
        'You’re receiving this because a teammate assigned you an action.',
      ),
    }),
    unsubscribeUrl: profilePath(env),
  };
}

// docs/specs/012-collaboration/comment-mentions.md: a teammate @-mentioned the recipient in a comment. The
// author and design name come from server state (the comment post and tab save);
// the quote is the author's own words, escaped and cut at a word.
// Someone asked the recipient to approve a site (liveworkspace/docs/specs/004-index/approvals.md "The email"):
// who asked, the site, the day hoped for and their note. Opt-out with assigned actions (notifyActionAssigned).
export function approvalRequestedEmail(env: Env, input: ApprovalEmailInput): RenderedEmail {
  const base = appBaseUrl(env);
  const name = input.requesterName?.trim();
  const who = name ? escapeHtml(name) : 'A teammate';
  const whoText = name ? escapeText(name) : 'A teammate';
  const title = input.item.name.trim();
  const item = title ? escapeHtml(title) : 'a shared site';
  const itemText = title ? escapeText(title) : 'a site';
  const due = input.due ? APPROVAL_DUE.format(new Date(`${input.due}T00:00:00Z`)) : null;
  const note = input.note?.trim()
    ? escapeHtml(
        input.note.trim().length > ACTION_DESCRIPTION_PREVIEW_CHARS
          ? `${input.note.trim().slice(0, ACTION_DESCRIPTION_PREVIEW_CHARS)}…`
          : input.note.trim(),
      )
    : null;
  return {
    kind: 'ApprovalRequested',
    subject: `${whoText} asked you to approve ${itemText}`,
    html: shell(env, {
      heading: 'Your approval is requested',
      intro: `<strong>${who}</strong> asked you to approve <strong>${item}</strong>${due ? ` by <strong>${due}</strong>` : ''}. Open it to approve it or request changes.`,
      ...(note ? { outro: note } : {}),
      ctaText: 'Review the site',
      ctaHref: `${base}/site/${encodeURIComponent(input.item.id)}`,
      footer: manageNotificationsFooter(
        env,
        'You’re receiving this because a teammate asked you to approve their work.',
      ),
    }),
    unsubscribeUrl: profilePath(env),
  };
}

// A due day as the email says it ("20 November 2026"), read as the calendar day it names.
const APPROVAL_DUE = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

export function mentionedEmail(
  env: Env,
  authorName: string | null,
  siteName: string,
  siteId: string,
  commentText: string,
  // The thread the comment is in (a site's section thread), for the button; null opens the site.
  at: { tabId: string; elementId: string } | null = null,
): RenderedEmail {
  const base = appBaseUrl(env);
  const docHref = at
    ? elementThreadUrl(env, siteId, at.tabId, at.elementId)
    : `${base}/site/${encodeURIComponent(siteId)}`;
  const who = authorName && authorName.trim() ? escapeHtml(authorName.trim()) : 'A teammate';
  const whoText = authorName && authorName.trim() ? escapeText(authorName.trim()) : 'A teammate';
  const liveDoc = siteName && siteName.trim() ? escapeHtml(siteName.trim()) : 'a shared site';
  const siteText = siteName && siteName.trim() ? escapeText(siteName.trim()) : 'a site';
  return {
    kind: 'Mentioned',
    subject: `${whoText} mentioned you in ${siteText}`,
    html: shell(env, {
      heading: 'You were mentioned',
      intro: `<strong>${who}</strong> mentioned you in a comment on <strong>${liveDoc}</strong>:`,
      outro: `“${escapeHtml(mentionQuote(commentText))}”`,
      ctaText: at ? 'Open the Comment' : 'Open the site',
      ctaHref: docHref,
      footer: manageNotificationsFooter(
        env,
        'You’re receiving this because a teammate mentioned you in a comment.',
      ),
    }),
    unsubscribeUrl: profilePath(env),
  };
}

// Escaping for the one piece of user-influenced text in an email body (the
// team name): the repo's one markup escaper for the body, and a plain-text
// variant for the subject line. A local copy used to skip the apostrophe.
const escapeHtml = xmlEscape;

const escapeText = subjectText;

// docs/specs/014-identity/transactional-email.md (#1): someone other than the owner left a comment on a site the
// recipient owns. Opt-out (notifyComments). Never includes the comment text
// (privacy): just who, which site, and a link to open it.
export function commentNotificationEmail(
  env: Env,
  siteName: string,
  siteId: string,
  commenterName: string | null,
  // Written by an agent with the commenter's access: said as Generated by AI (agent-presence.md "Comments").
  ai = false,
): RenderedEmail {
  const base = appBaseUrl(env);
  const whoText =
    commenterName && commenterName.trim() ? escapeText(commenterName.trim()) : 'Someone';
  const nameText = siteName && siteName.trim() ? escapeText(siteName.trim()) : 'your site';
  const who = commenterName && commenterName.trim() ? escapeHtml(commenterName.trim()) : 'Someone';
  const name = siteName && siteName.trim() ? escapeHtml(siteName.trim()) : 'your site';
  return {
    kind: 'CommentNotification',
    subject: `${whoText} commented on ${nameText}${ai ? ' (Generated by AI)' : ''}`,
    html: shell(env, {
      heading: 'New comment on your site',
      intro: `<strong>${who}</strong> left a comment on <strong>${name}</strong>. ${ai ? 'The comment is marked <strong>Generated by AI</strong>: an AI assistant wrote it with their access. ' : ''}Open the site to read it and reply.`,
      ctaText: 'Open the site',
      ctaHref: `${base}/site/${encodeURIComponent(siteId)}`,
      footer: manageNotificationsFooter(
        env,
        'You’re receiving this because someone commented on a site you own.',
      ),
    }),
    unsubscribeUrl: profilePath(env),
  };
}

// docs/specs/014-identity/transactional-email.md (#6): a small celebration when an owner reaches a design-count
// milestone. Opt-out (notifyMilestones).
export function milestoneEmail(env: Env, count: number): RenderedEmail {
  const base = appBaseUrl(env);
  return {
    kind: 'Milestone',
    subject: `You’ve made ${count} sites on livesites`,
    html: shell(env, {
      heading: `That’s ${count} sites`,
      intro: `Nice work, you’ve created <strong>${count}</strong> sites on livesites. Thanks for building with us.`,
      outro: 'Here’s to the next one.',
      ctaText: 'Open your Explorer',
      ctaHref: `${base}/explorer`,
      footer: manageNotificationsFooter(
        env,
        'You’re receiving this because you reached a milestone and milestone emails are on.',
      ),
    }),
    unsubscribeUrl: profilePath(env),
  };
}

// docs/specs/014-identity/transactional-email.md (#6): the first time an owner creates a share link. Opt-out
// (notifyMilestones), same category as the design-count milestone.
export function firstShareEmail(env: Env): RenderedEmail {
  const base = appBaseUrl(env);
  return {
    kind: 'FirstShare',
    subject: 'You shared your first site',
    html: shell(env, {
      heading: 'Your first shared site',
      preheader: 'Anyone with the link can open it now, and you stay in control.',
      intro:
        'Nice work, you just shared a site for the first time. Anyone with the link can open it, and you stay in control:',
      points: [
        'Hand out a <strong>view-only</strong> or an <strong>editor</strong> link, whichever fits.',
        'Set a link to <strong>expire</strong> after a week, a month, or six months.',
        'Revoke a link any time from the Share dialog, and it stops working instantly.',
      ],
      outro:
        'Collaboration needs no account, so whoever you share with can jump straight onto the canvas.',
      ctaText: 'Open your Explorer',
      ctaHref: `${base}/explorer`,
      footer: manageNotificationsFooter(
        env,
        'You’re receiving this because you reached a milestone and milestone emails are on.',
      ),
    }),
    unsubscribeUrl: profilePath(env),
  };
}

// Request Access (liveworkspace/docs/specs/004-index/request-access.md "The emails"), worded once
// (@liveworkspace/email/access-request) in this app's look: someone asked for access to a site the recipient manages
// (opt-out with the join switch), and a manager shared it with the person who asked (no switch: they asked for it).
const ACCESS_WORDS = { noun: 'site', escape: xmlEscape };

export function accessRequestedEmail(env: Env, input: AccessRequestedEmailInput): RenderedEmail {
  const inbox = `${appBaseUrl(env)}/explorer/inbox?at=${encodeURIComponent(`r:${input.requestId}`)}`;
  const parts = accessRequestedParts(
    {
      requesterName: input.requesterName,
      itemTitle: input.item.name,
      note: input.note,
      href: inbox,
    },
    ACCESS_WORDS,
  );
  return {
    kind: 'AccessRequested',
    subject: parts.subject,
    html: shell(env, { ...parts.section, footer: manageNotificationsFooter(env, parts.reason) }),
    unsubscribeUrl: profilePath(env),
  };
}

export function accessGrantedEmail(env: Env, input: AccessGrantedEmailInput): RenderedEmail {
  const parts = accessGrantedParts(
    {
      granterName: input.granterName,
      itemTitle: input.item.name,
      level: input.level,
      href: `${appBaseUrl(env)}/site/${encodeURIComponent(input.item.id)}`,
    },
    ACCESS_WORDS,
  );
  return {
    kind: 'AccessGranted',
    subject: parts.subject,
    html: shell(env, { ...parts.section, footer: parts.reason }),
  };
}

/** A visitor's message through a published site's Contact form, to the site's owner (publish/site-contact.ts). */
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
    (r) => `<strong>${escapeHtml(r.label)}:</strong> ${escapeHtml(r.value).replace(/\n/g, '<br>')}`,
  );
  return {
    kind: 'ContactMessage',
    subject: `New message from ${subjectText(name)}`,
    html: shell(env, {
      heading: 'A new message',
      intro: `Someone wrote to you through the contact form on ${escapeHtml(name)}${
        input.host ? ` (${escapeHtml(input.host)})` : ''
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
