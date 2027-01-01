// The shell every livehuddle email is written into (docs/specs/014-identity/transactional-email.md): the shared look
// (@liveworkspace/email/layout) in livehuddle's brand, the footer of an opt-out notification, and where every opt-out
// category is turned off. Beside the templates (templates.ts), which hold the words.
import { createEmailShell } from '@liveworkspace/email/item-emails';
import type { ItemEmailLook } from '@liveworkspace/automations/room';
import type { Env } from '../types';
import { appBaseUrl } from './client';

// The brand's links and button: brand-700, since white on emerald-500 is 2.5:1 where brand-700 clears AA at 5.5:1.
const BRAND = '#047857';

// The shared look (@liveworkspace/email/layout), in livehuddle's brand.
export const EMAIL_SHELL = createEmailShell(
  {
    brand: BRAND,
    wordmarkAccent: BRAND,
    bandGradient: 'linear-gradient(90deg,#34d399 0%,#10b981 45%,#0f766e 100%)',
    canvas: '#ecfdf5',
    // `pnpm icons:brand` writes it into the marketing app's public/email/. 64px, 2x the slot.
    logoPath: '/email/livehuddle-mark-64.png',
    wordmarkTail: 'huddle',
    tagline: 'Meet up in shared Spaces, live. Free and open source.',
    accountFooter:
      'You’re receiving this because you have a livehuddle account. The editor is free and open source.',
  },
  appBaseUrl,
);

export const { shell, manageNotificationsFooter, profilePath } = EMAIL_SHELL;

// A rule's Send Email (docs/specs/013-workspace/automations.md) in this shell: the platform's two emails
// (@liveworkspace/automations/room email.ts) with livehuddle's words, which call its item a Space.
export function automationEmailLook(env: Env): ItemEmailLook {
  return {
    shell: (section) => shell(env, section),
    manageNotificationsFooter: (reason) => manageNotificationsFooter(env, reason),
    profileUrl: profilePath(env),
    noun: 'Space',
    product: 'livehuddle',
    linkColour: BRAND,
  };
}
