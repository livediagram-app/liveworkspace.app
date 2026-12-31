// The emails livepeople sends. What one may say about someone is livepeople/docs/specs/013-workspace/privacy.md: their name,
// and an action's own text to whoever it is assigned to.
import { accountAddresses, isAccountId } from '@liveworkspace/auth-client';
import type { ItemEmailLook } from '@liveworkspace/automations/room';
import { withoutTrailingSlashes } from '@liveworkspace/api-schema/url-slashes';
import { redactAddress, sendEmail as sendThroughBinding } from '@liveworkspace/email';
import { accessGrantedParts, accessRequestedParts } from '@liveworkspace/email/access-request';
import {
  createEmailLayout,
  dueDayWords,
  notificationSettingsUrl,
  subjectText,
  type EmailSection,
} from '@liveworkspace/email/layout';
import { xmlEscape } from '@liveworkspace/icons';
import { accountsAllowance, createNotifier } from '@liveworkspace/index-app';
import {
  accountCredentials,
  canOpen,
  profileOf,
  recipientsOf,
  teamPeople,
  type NotifySetting,
} from './accounts';
import { reportServerEvent } from './telemetry';
import type { Env, RoomEnv } from './types';

const GOLD = '#7d5a00';
const layout = createEmailLayout({
  brand: GOLD,
  wordmarkAccent: GOLD,
  bandGradient: 'linear-gradient(90deg,#ffe27a 0%,#f5c518 45%,#8f6800 100%)',
  canvas: '#faf9f6',
  logoPath: '/email/livepeople-mark-64.png',
  wordmarkTail: 'people',
  tagline: 'A private file for each person you support. Free and open source.',
  accountFooter: 'You’re receiving this because you have a livepeople account.',
});

export const appBaseUrl = (env: Env) =>
  withoutTrailingSlashes(env.APP_BASE_URL ?? 'https://www.livepeople.app');
export const personUrl = (env: Env, id: string) =>
  `${appBaseUrl(env)}/person/${encodeURIComponent(id)}`;
export const recordUrl = (env: Env, id: string, recordId: string) =>
  `${personUrl(env, id)}#r=${encodeURIComponent(recordId)}`;
export const emailEnabled = (env: Env) => !!env.EMAIL;

export type EmailKind =
  | 'ActionAssigned'
  | 'CatchupDue'
  | 'CatchupSummary'
  | 'PersonJoined'
  | 'AccessRequested'
  | 'AccessGranted'
  | 'AccountDeleted'
  | 'AutomationEmail';
export type Email = {
  kind: EmailKind;
  subject: string;
  html: string;
  text?: string;
  unsubscribeUrl?: string;
  oneClick?: boolean;
};

export async function sendEmail(env: Env, { kind, ...email }: Email & { to: string }) {
  if (!env.EMAIL) return { sent: false };
  try {
    await sendThroughBinding(env.EMAIL, {
      from: env.EMAIL_FROM ?? 'livepeople <hello@livepeople.app>',
      ...email,
    });
  } catch (error) {
    // Neither the subject nor the address: both can name someone.
    console.error('[email] not sent', { kind, to: redactAddress(email.to), error: String(error) });
    return { sent: false };
  }
  await reportServerEvent(env, 'Email', 'Sent', kind);
  return { sent: true };
}

const settingsUrl = (env: Env) => notificationSettingsUrl(appBaseUrl(env));
const named = (name: string | null, other: string) => xmlEscape(name?.trim() || other);

/** An email with a switch in Settings, which its footer and its unsubscribe header lead to. */
function notice(
  env: Env,
  kind: EmailKind,
  subject: string,
  reason: string,
  section: EmailSection,
): Email {
  return {
    kind,
    subject: subjectText(subject),
    html: layout.shell(appBaseUrl(env), {
      ...section,
      footer: layout.manageNotificationsFooter(appBaseUrl(env), reason),
    }),
    unsubscribeUrl: settingsUrl(env),
  };
}

export const catchupDueEmail = (env: Env, person: { id: string; name: string }): Email =>
  notice(
    env,
    'CatchupDue',
    `Time for a catchup with ${person.name}`,
    'You’re receiving this because you keep a file for someone in livepeople.',
    {
      heading: `Time for a catchup with ${xmlEscape(person.name)}`,
      intro: 'It has been longer than usual since your last one.',
      ctaText: 'Open Their File',
      ctaHref: personUrl(env, person.id),
    },
  );

export const accountDeletedEmail = (env: Env): Email => ({
  kind: 'AccountDeleted',
  subject: 'Your livepeople account has been deleted',
  html: layout.shell(appBaseUrl(env), {
    heading: 'Your account has been deleted',
    intro:
      'The people you kept in livepeople and your liveworkspace account have been permanently removed, as you asked. The account is closed for every liveworkspace app.',
    footer: 'We won’t send any further email to this address.',
  }),
});

const WORDS = { noun: 'person', escape: xmlEscape };

export const automationEmailLook = (env: Env): ItemEmailLook => ({
  shell: (section) => layout.shell(appBaseUrl(env), section),
  manageNotificationsFooter: (reason) => layout.manageNotificationsFooter(appBaseUrl(env), reason),
  profileUrl: settingsUrl(env),
  noun: 'person',
  product: 'livepeople',
  linkColour: GOLD,
});

const never = (): never => {
  throw new Error('livepeople sends no such email');
};

export const notifier = createNotifier<Env, Email>({
  enabled: emailEnabled,
  send: sendEmail,
  isAccount: isAccountId,
  recipients: (env, ids, setting) => recipientsOf(env, ids, setting as NotifySetting),
  // No milestones: how many people someone manages isn't a score.
  itemsMadeBy: async () => null,
  claimMilestone: async () => false,
  claims: (env) => (env as RoomEnv).DB,
  allowance: (env) => accountsAllowance(accountCredentials(env)),
  nameOf: async (env, id) => (await profileOf(env, id)).name,
  teamPeople,
  indexGrants: canOpen,
  addresses: (env, ids) => accountAddresses(accountCredentials(env), ids),
  settings: { join: 'notifyInviteResponse' },
  emails: {
    milestone: never,
    firstShare: never,
    mentioned: never,
    joined: (env, item, joiner) =>
      notice(
        env,
        'PersonJoined',
        'Someone opened a person you shared',
        'You’re receiving this because someone opened a person you shared.',
        {
          heading: 'Someone opened a person you shared',
          intro: `<strong>${named(joiner, 'Someone')}</strong> opened <strong>${named(item.name, 'a person')}</strong>. They can read everything in the file.`,
          ctaText: 'Open Their File',
          ctaHref: personUrl(env, item.id),
        },
      ),
    actionAssigned: (env, assigner, item, action, _description, due) => {
      const day = dueDayWords(due);
      return notice(
        env,
        'ActionAssigned',
        `${assigner?.trim() || 'Someone'} assigned you an action`,
        'You’re receiving this because someone assigned you an action.',
        {
          heading: 'You have a new action',
          intro: `<strong>${named(assigner, 'Someone')}</strong> assigned you an action: <strong>${xmlEscape(action)}</strong>${day ? `, due <strong>${day}</strong>` : ''}.`,
          ctaText: 'Open the Action',
          ctaHref: item ? personUrl(env, item.id) : `${appBaseUrl(env)}/explorer`,
        },
      );
    },
    accessRequested: (env, input) => {
      const href = `${appBaseUrl(env)}/explorer/inbox?at=${encodeURIComponent(`r:${input.requestId}`)}`;
      const { subject, section, reason } = accessRequestedParts(
        { requesterName: input.requesterName, itemTitle: input.item.name, note: input.note, href },
        WORDS,
      );
      return notice(env, 'AccessRequested', subject, reason, section);
    },
    accessGranted: (env, input) => {
      const { subject, section, reason } = accessGrantedParts(
        {
          granterName: input.granterName,
          itemTitle: input.item.name,
          level: input.level,
          href: personUrl(env, input.item.id),
        },
        WORDS,
      );
      return {
        kind: 'AccessGranted',
        subject,
        html: layout.shell(appBaseUrl(env), { ...section, footer: reason }),
      };
    },
  },
});
