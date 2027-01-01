// The shell every liveplanner email is written into (docs/specs/014-identity/transactional-email.md): the shared look
// (@liveworkspace/email/layout) in liveplanner's brand, the footer of an opt-out notification, and where every opt-out
// category is turned off. Beside the templates (templates.ts), which hold the words.
import { createEmailShell } from '@liveworkspace/email/item-emails';
import { appBaseUrl } from './client';

// The shared look (@liveworkspace/email/layout), in liveplanner's brand.
export const EMAIL_SHELL = createEmailShell(
  {
    brand: '#8b5cf6',
    wordmarkAccent: '#7c3aed',
    bandGradient: 'linear-gradient(90deg,#a78bfa 0%,#8b5cf6 45%,#7e22ce 100%)',
    canvas: '#f5f3ff',
    // `pnpm icons:brand` writes it into the marketing app's public/email/. 64px, 2x the slot.
    logoPath: '/email/liveplanner-mark-64.png',
    wordmarkTail: 'planner',
    tagline: 'Plan the work together, live. Free, with no trackers.',
    accountFooter:
      'You’re receiving this because you have a liveplanner account. liveplanner is free, with no ads and no trackers.',
  },
  appBaseUrl,
);

export const { shell, manageNotificationsFooter, profilePath } = EMAIL_SHELL;
