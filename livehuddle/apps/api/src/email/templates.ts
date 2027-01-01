// docs/specs/014-identity/transactional-email.md: the five email bodies. Plain, inline-styled, email-client-safe HTML
// (no external CSS, tables for layout where it matters). Each builder returns
// { subject, html }; links resolve against APP_BASE_URL via appBaseUrl(env).
// Content only: never a document's contents, only the user's own account facts
// plus a team name the inviter already chose.

import { xmlEscape } from '@liveworkspace/icons';
import { createItemEmails } from '@liveworkspace/email/item-emails';
import type { Env } from '../types';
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
  | 'DocumentJoined'
  | 'ActionAssigned'
  | 'AccessRequested'
  | 'AccessGranted'
  | 'Mentioned'
  | 'FormResponse'
  | 'FormSuspended'
  | 'AccountDeleted'
  | 'CallsBudget'
  // A rule's Send Email (docs/specs/013-workspace/automations.md; @liveworkspace/automations/room email.ts).
  | 'AutomationEmail';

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
  product: 'livehuddle',
  noun: 'space',
  nouns: 'spaces',
  itemUrl: (env, id) => `${appBaseUrl(env)}/document/${encodeURIComponent(id)}`,
  // livehuddle has no Inbox of its own: the request is answered from liveworkspace.app's (INDEX_ORIGIN), or,
  // with no such origin set, the Explorer here.
  inboxUrl: (env, requestId) =>
    env.INDEX_ORIGIN
      ? `${env.INDEX_ORIGIN.replace(/\/+$/, '')}/explorer/inbox?at=${encodeURIComponent(`r:${requestId}`)}`
      : `${appBaseUrl(env)}/explorer`,
  joinedKind: 'DocumentJoined',
  cut: (text, chars) => text.slice(0, chars),
  freeToStart: 'livehuddle',
  startText: 'Start a New Space',
  jumpStraight: 'into the space',
});

export const {
  accountDeletedEmail,
  itemJoinedEmail: documentJoinedEmail,
  actionAssignedEmail,
  mentionedEmail,
  milestoneEmail,
  firstShareEmail,
  accessRequestedEmail,
  accessGrantedEmail,
} = emails;

// docs/specs/016-platform/calls-kill-switch.md "The email": the budget poll tripped the calls switch. Sent to the
// owner's CALLS_ALERT_TO alone, once per level per month. Every figure is the worker's own, so nothing here is
// anyone's content.
export function callsBudgetEmail(
  env: Env,
  trip: {
    level: 'audio-only' | 'off';
    usageGb: number;
    costUsd: number;
    thresholdUsd: number;
    mode: 'on' | 'audio-only' | 'off';
  },
): RenderedEmail {
  const paused = trip.level === 'off' ? 'Calls are paused' : 'Calls are audio only';
  const what =
    trip.level === 'off'
      ? 'No new call can start, and the Space, its chat and its avatars carry on as before.'
      : 'Calls carry on with audio; no new video or screen share can start. The Space, its chat and its avatars carry on as before.';
  const gb = Math.round(trip.usageGb).toLocaleString('en-US');
  const cost = trip.costUsd.toFixed(2);
  const threshold = trip.thresholdUsd.toFixed(2);
  return {
    kind: 'CallsBudget',
    subject: `livehuddle calls: ${paused.toLowerCase()} (Realtime at $${cost} this month)`,
    html: shell(env, {
      heading: paused,
      preheader: `Realtime usage reached $${cost} above the free tier this month.`,
      intro: `Cloudflare Realtime has used ${gb} GB this month, $${cost} above the free 1,000 GB, which reached the $${threshold} threshold. ${what}`,
      points: [
        `The calls switch now says <strong>${trip.mode}</strong>.`,
        'The budget poll never turns calls back on. When you are ready, run this from <code>livehuddle/apps/api</code>:',
        '<code>corepack pnpm exec wrangler kv key put --binding CALLS_SWITCH --remote calls-mode on</code> (add <code>--env staging</code> for staging)',
      ],
      outro:
        'You will not hear about this level again this month. The thresholds are CALLS_AUDIO_ONLY_AT_USD and CALLS_OFF_AT_USD in the api worker’s settings.',
      footer:
        'You’re receiving this because this address is set as livehuddle’s calls budget contact.',
    }),
  };
}
