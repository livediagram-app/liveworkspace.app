// docs/specs/014-identity/transactional-email.md: the bodies of the emails liveplanner sends itself, the
// notifications about other people's activity and the account-deleted notice. The onboarding series and the team
// emails are the liveworkspace accounts Worker's (liveworkspace/docs/specs/003-accounts/accounts.md). Plain, inline-styled,
// email-client-safe HTML (no external CSS, tables for layout where it matters). Each builder returns
// { subject, html }; links resolve against APP_BASE_URL via appBaseUrl(env).
// Content only: never a project's contents, only names the recipient already knows.

import { xmlEscape } from '@liveworkspace/icons';
import { createItemEmails } from '@liveworkspace/email/item-emails';
import { subjectText } from '@liveworkspace/email/layout';
import type { Env } from '../types';
import { appBaseUrl } from './client';
import { EMAIL_SHELL, manageNotificationsFooter, profilePath, shell } from './email-shell';

export { MENTION_QUOTE_CHARS, mentionQuote } from '@liveworkspace/email/layout';

// `kind` is the template's telemetry token (docs/specs/017-telemetry/telemetry.md 'Email' category): it rides
// along on the builder's return so it reaches `sendEmail` through the same
// spread every caller already writes, rather than being re-stated (and
// forgotten) at each call site. A fixed literal, never a
// subject line or anything the recipient wrote.
export type EmailKind =
  | 'Milestone'
  | 'FirstShare'
  | 'ProjectJoined'
  | 'CommentNotification'
  | 'ActionAssigned'
  | 'ApprovalRequested'
  | 'AccessRequested'
  | 'AccessGranted'
  | 'Mentioned'
  | 'FormResponse'
  | 'FormSuspended'
  | 'AutomationEmail'
  | 'AccountDeleted';

export type RenderedEmail = {
  kind: EmailKind;
  subject: string;
  html: string;
  unsubscribeUrl?: string;
};

const itemUrl = (env: Env, id: string) => `${appBaseUrl(env)}/project/${encodeURIComponent(id)}`;

const emails = createItemEmails({
  shell: EMAIL_SHELL,
  baseUrl: appBaseUrl,
  escape: xmlEscape,
  product: 'liveplanner',
  noun: 'plan',
  nouns: 'plans',
  itemUrl,
  inboxUrl: (env, requestId) =>
    `${appBaseUrl(env)}/explorer/inbox?at=${encodeURIComponent(`r:${requestId}`)}`,
  joinedKind: 'ProjectJoined',
  cut: (text, chars) => text.slice(0, chars),
  freeToStart: 'liveplanner',
  startText: 'Start a new plan',
  jumpStraight: 'in',
});

export const {
  accountDeletedEmail,
  itemJoinedEmail: projectJoinedEmail,
  actionAssignedEmail,
  approvalRequestedEmail,
  commentNotificationEmail,
  milestoneEmail,
  firstShareEmail,
  accessRequestedEmail,
  accessGrantedEmail,
} = emails;

// A card's part as a mention names it: `<card>`, or `<card>/<thread>` for one of its threads (the editor's deep
// link opens that thread, lib/collab-deep-link.ts). Card and thread ids never hold a slash.
function cardHash(part: string): string {
  const [card = '', thread] = part.split('/');
  const hash = `item=${encodeURIComponent(card)}`;
  // In an HTML attribute, so the ampersand is written as an entity.
  return thread ? `${hash}&amp;thread=${encodeURIComponent(thread)}` : hash;
}

export function mentionedEmail(
  env: Env,
  authorName: string | null,
  projectName: string,
  projectId: string,
  commentText: string,
  // A Plan card's comment: the button opens the card (docs/specs/012-collaboration/comment-mentions.md).
  itemId?: string,
): RenderedEmail {
  if (!itemId) return emails.mentionedEmail(env, authorName, projectName, projectId, commentText);
  const opens = {
    ctaText: 'Open the card',
    ctaHref: `${itemUrl(env, projectId)}#${cardHash(itemId)}`,
  };
  return emails.mentionedEmailAt(env, opens, authorName, projectName, commentText);
}

// A form's new response (docs/specs/030-forms/forms.md "Hearing about responses"): the card's title and a button
// to its board. `more`: responses that arrived while the last email held the throttle. Opt-out (notifyFormResponses).
export function formResponseEmail(
  env: Env,
  form: { heading: string; projectId: string; projectName: string },
  cardTitle: string,
  more: number,
): RenderedEmail {
  const base = appBaseUrl(env);
  const headingText = subjectText(form.heading.trim() || 'your form');
  const heading = xmlEscape(form.heading.trim() || 'your form');
  const title = xmlEscape(cardTitle.trim() || 'A new response');
  const docName = xmlEscape(form.projectName.trim() || 'your plan');
  const since =
    more > 0
      ? ` And ${more} more ${more === 1 ? 'response has' : 'responses have'} arrived since the last email.`
      : '';
  return {
    kind: 'FormResponse',
    subject: `New response to ${headingText}`,
    html: shell(env, {
      heading: `New response to ${heading}`,
      intro: `<strong>${title}</strong> just arrived on your board in <strong>${docName}</strong>.${since}`,
      ctaText: 'Open the board',
      ctaHref: `${base}/project/${encodeURIComponent(form.projectId)}`,
      footer: manageNotificationsFooter(
        env,
        'You’re receiving this because someone filled in a form in a plan you own.',
      ),
    }),
    unsubscribeUrl: profilePath(env),
  };
}

// A rule's Send Email (docs/specs/026-plan/automations.md "Actions"): the subject and body its Editor wrote (values
// filled in), the rule's name and the plan's, and a button that opens the card. Everything in it is escaped; the
// body's lines stay lines. Opt-out with assigned actions (notifyActionAssigned): it tells someone about a card.
export function automationEmail(
  env: Env,
  input: { subject: string; body: string; rule: string; planName: string; cardUrl: string },
): RenderedEmail {
  const body = input.body
    .split(/\r?\n/)
    .map((line) => xmlEscape(line))
    .join('<br>');
  return {
    kind: 'AutomationEmail',
    subject: subjectText(input.subject.trim() || input.rule),
    html: shell(env, {
      heading: xmlEscape(input.subject.trim() || input.rule),
      intro: body || xmlEscape(input.rule),
      outro: `Sent by the rule <strong>${xmlEscape(input.rule)}</strong> in <strong>${xmlEscape(input.planName.trim() || 'a plan')}</strong>.`,
      ctaText: 'Open the card',
      ctaHref: input.cardUrl,
      footer: manageNotificationsFooter(
        env,
        'You’re receiving this because a rule in a plan you work on sends it.',
      ),
    }),
    unsubscribeUrl: profilePath(env),
  };
}

// A rule's Send Email to typed-in addresses (docs/specs/026-plan/automations.md "Typed-in addresses"): the subject and
// body as automationEmail's, then fixed words the rule cannot change (which rule, which plan, why this address), and
// a link that stops this plan's rules emailing the address. `unsubscribeUrl` is the one-click POST door (sent as
// List-Unsubscribe with List-Unsubscribe-Post), `unsubscribePage` the page the footer's link opens. `why: 'field'`: the
// address came from an Email field of a card (automations.md "An Email field of the card"), so the words say that,
// and there is no Open the card button (whoever reported it can't open the plan).
export function automationAddressEmail(
  env: Env,
  input: {
    subject: string;
    body: string;
    rule: string;
    planName: string;
    cardUrl: string;
    unsubscribeUrl: string;
    unsubscribePage: string;
    why?: 'field';
  },
): RenderedEmail & { oneClick: true } {
  const body = input.body
    .split(/\r?\n/)
    .map((line) => xmlEscape(line))
    .join('<br>');
  const plan = xmlEscape(input.planName.trim() || 'a plan');
  return {
    kind: 'AutomationEmail',
    subject: subjectText(input.subject.trim() || input.rule),
    html: shell(env, {
      heading: xmlEscape(input.subject.trim() || input.rule),
      intro: body || xmlEscape(input.rule),
      outro: `Sent by the rule <strong>${xmlEscape(input.rule)}</strong> in the plan <strong>${plan}</strong> on liveplanner. ${
        input.why === 'field'
          ? 'You got this because your address is on a card in the plan.'
          : 'You got this because an Editor of the plan added your address to the rule.'
      }`,
      ...(input.why === 'field' ? {} : { ctaText: 'Open the card', ctaHref: input.cardUrl }),
      footer: `Don’t want these? <a href="${xmlEscape(input.unsubscribePage)}" style="color:#8b5cf6;text-decoration:underline">Stop emails from this plan’s rules</a>.`,
    }),
    unsubscribeUrl: input.unsubscribeUrl,
    oneClick: true,
  };
}

// A form's link suspended after reports (docs/specs/030-forms/forms.md "Report This Form"). Not opt-out: it is about
// something the owner published, and the link has stopped working.
export function formSuspendedEmail(
  env: Env,
  form: { heading: string; projectId: string; projectName: string },
): RenderedEmail {
  const base = appBaseUrl(env);
  const headingText = subjectText(form.heading.trim() || 'your form');
  const heading = xmlEscape(form.heading.trim() || 'your form');
  const docName = xmlEscape(form.projectName.trim() || 'your plan');
  return {
    kind: 'FormSuspended',
    subject: `The link to ${headingText} was suspended`,
    html: shell(env, {
      heading: 'Your form’s link was suspended',
      intro: `People who were sent the link to <strong>${heading}</strong> in <strong>${docName}</strong> reported it, so the link has stopped working. Its responses stay on your board. You can publish the form again, which makes a new link.`,
      ctaText: 'Open the plan',
      ctaHref: `${base}/project/${encodeURIComponent(form.projectId)}`,
      // No switch turns it off, so the footer gives the reason alone: no settings link promising otherwise.
      footer:
        'You’re receiving this because a form you published was reported by the people it was sent to.',
    }),
  };
}
