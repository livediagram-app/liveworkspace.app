// The words of the owner's email about a hold, a takedown or a restore (docs/specs/040-publishing/abuse.md "What its
// owner is emailed"). Only the kind of reason is said: never who reported the site, what they wrote or how many did, nor
// a moderator's own note, and none of those is handed in.

import { xmlEscape } from '@liveworkspace/icons';
import { subjectText } from '@liveworkspace/email/layout';
import { CONTACT_FORM_URL } from '@liveworkspace/sites';
import type { ReportReason, SiteState } from '@livesites/api-schema/publish';
import type { Env } from '../types';
import { appBaseUrl } from './client';
import { shell } from './email-shell';
import type { RenderedEmail } from './templates';

const KINDS: Record<ReportReason, string> = {
  phishing: 'phishing or fraud',
  malware: 'malware',
  spam: 'spam',
  hate: 'hate or harassment',
  sexual: 'sexual content',
  impersonation: 'impersonation',
  copyright: 'copyright',
  other: 'something that may break our terms',
};

const SIGN_OFF =
  'You’re receiving this because it is about a site of yours, so it is sent whatever your notification settings are.';

export type ModerationEmail = {
  siteId: string;
  siteName: string;
  address: string | null;
  action: 'hold' | 'take-down' | 'restore';
  kind: ReportReason | null;
  /** Where the site stands now. */
  state: SiteState;
  /** What a restore undid. */
  after: 'hold' | 'take-down' | null;
  hadDomain: boolean;
};

export function moderationEmail(env: Env, m: ModerationEmail): RenderedEmail {
  const plain = m.siteName.trim() || 'your site';
  const name = xmlEscape(plain);
  const subject = subjectText(plain);
  const reply = `Reply to this email, or use our <a href="${CONTACT_FORM_URL}">contact form</a>`;
  const open = {
    ctaText: 'Open Your Site',
    ctaHref: `${appBaseUrl(env)}/site/${encodeURIComponent(m.siteId)}`,
    footer: SIGN_OFF,
  };
  if (m.action === 'hold')
    return {
      kind: 'SiteHeld',
      subject: `${subject} is on hold`,
      html: shell(env, {
        ...open,
        heading: 'Your site is on hold',
        intro: `Visitors can’t see ${name} for now, while we look at it.`,
        points: [
          m.kind
            ? `<strong>Why:</strong> a concern about ${KINDS[m.kind]}.`
            : '<strong>Why:</strong> it may not follow our terms.',
          '<strong>What you can do:</strong> you can still open and edit it. There is nothing you have to do.',
          '<strong>What happens next:</strong> someone looks at it, and we’ll email you with the outcome.',
        ],
        outro: `${reply} if there is something we should know.`,
      }),
    };
  if (m.action === 'take-down')
    return {
      kind: 'SiteTakenDown',
      subject: `${subject} was taken down`,
      html: shell(env, {
        ...open,
        heading: 'Your site was taken down',
        intro: `We looked at ${name} and took it down for breaking our <a href="https://www.liveworkspace.app/terms#acceptable-use">terms</a>. It is offline at every address and can’t be published.`,
        points: [
          ...(m.kind ? [`<strong>Why:</strong> ${KINDS[m.kind]}.`] : []),
          ...(m.hadDomain
            ? [
                '<strong>Your domain:</strong> it was disconnected from the site. It is still yours.',
              ]
            : []),
          '<strong>What you can do:</strong> you can still open and edit the site. Nothing in it was deleted.',
        ],
        outro: `${reply} to ask for a review.`,
      }),
    };
  const back = m.state === 'live';
  return {
    kind: 'SiteRestored',
    subject: back ? `${subject} is back online` : `${subject} can be published again`,
    html: shell(env, {
      ...open,
      heading: back ? 'Your site is back online' : 'Your site can be published again',
      intro: `${m.after === 'take-down' ? 'The takedown of' : 'The hold on'} ${name} is over.${
        back
          ? ` Visitors can see it again${m.address ? ` at ${xmlEscape(m.address)}` : ''}.`
          : ' It was unpublished before, and still is: publish it when you want it online.'
      }`,
      points: m.hadDomain
        ? [
            '<strong>Your domain:</strong> it isn’t connected any more. Add it again in the Publish panel.',
          ]
        : [],
      outro: `${reply} if anything looks wrong.`,
    }),
  };
}
