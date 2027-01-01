// docs/specs/014-identity/transactional-email.md: the email bodies. Plain, inline-styled, email-client-safe HTML
// (no external CSS, tables for layout where it matters). Each builder returns
// { subject, html }; links resolve against APP_BASE_URL via appBaseUrl(env).
// Content only: never a document's contents, only the user's own account facts
// plus a team name the inviter already chose.

import { cutText } from '@liveknowledge/document';
import { xmlEscape } from '@liveworkspace/icons';
import { createItemEmails } from '@liveworkspace/email/item-emails';
import { appBaseUrl } from './client';
import { EMAIL_SHELL } from './brand-layout';

export { MENTION_QUOTE_CHARS, mentionQuote } from '@liveworkspace/email/layout';

// `kind` is the template's telemetry token (docs/specs/017-telemetry/telemetry.md 'Email' category): it rides
// along on the builder's return so it reaches `sendEmail` through the same
// spread every caller already writes, rather than being re-stated (and
// forgotten) at each call site. A fixed literal, never a
// subject line or anything the recipient wrote.
export type EmailKind =
  | 'Milestone'
  | 'FirstShare'
  | 'DocumentJoined'
  | 'CommentNotification'
  | 'ActionAssigned'
  | 'ApprovalRequested'
  | 'AccessRequested'
  | 'AccessGranted'
  | 'Mentioned'
  | 'AccountDeleted'
  // The Knowledgebase Reviews notices (knowledge-templates.ts).
  | 'ReviewDue'
  | 'PagesDisagree'
  | 'OwnersReminded'
  // A page its owner answers for was rejected (docs/specs/030-knowledgebase/approval.md "Email").
  | 'PageRejected'
  // What changed on the pages someone watches, once a day (docs/specs/030-knowledgebase/watching.md).
  | 'WatchDigest'
  // Remind on a Required Reading page (docs/specs/030-knowledgebase/required-reading.md "Remind").
  | 'ReadingReminder'
  // A rule's Send Email (docs/specs/013-workspace/automations.md; @liveworkspace/automations/room email.ts).
  | 'AutomationEmail';

export type RenderedEmail = {
  kind: EmailKind;
  subject: string;
  html: string;
  // The plain-text alternative, for the emails that carry one.
  text?: string;
  unsubscribeUrl?: string;
};

const emails = createItemEmails({
  shell: EMAIL_SHELL,
  baseUrl: appBaseUrl,
  escape: xmlEscape,
  product: 'liveknowledge',
  noun: 'knowledgebase',
  nouns: 'knowledgebases',
  itemUrl: (env, id) => `${appBaseUrl(env)}/document/${encodeURIComponent(id)}`,
  inboxUrl: (env, requestId) =>
    `${appBaseUrl(env)}/explorer/inbox?at=${encodeURIComponent(`r:${requestId}`)}`,
  joinedKind: 'DocumentJoined',
  cut: cutText,
  freeToStart: 'liveknowledge',
  startText: 'Start a new knowledgebase',
  jumpStraight: 'into the knowledgebase',
});

export const {
  accountDeletedEmail,
  itemJoinedEmail: documentJoinedEmail,
  actionAssignedEmail,
  approvalRequestedEmail,
  commentNotificationEmail,
  mentionedEmail,
  milestoneEmail,
  firstShareEmail,
  accessRequestedEmail,
  accessGrantedEmail,
} = emails;
