// liveknowledge's email look and the parts every template shares (docs/specs/014-identity/transactional-email.md):
// the shared layout (@liveworkspace/email/layout) in this product's brand, the shell bound to the app's address, and
// the footer and link an opt-out notification carries. One place, so templates.ts and knowledge-templates.ts draw
// the same email.
import { createEmailShell } from '@liveworkspace/email/item-emails';
import { appBaseUrl } from './client';

/** brand-700: it carries the button's white text and the links' text (7.4:1 on white). */
export const EMAIL_BRAND = '#3f6212';

// The shared look (@liveworkspace/email/layout), in liveknowledge's brand.
export const EMAIL_SHELL = createEmailShell(
  {
    // brand-700: it carries the button's white text and the links' text, and white on
    // lime-500 is 2:1 where brand-700 clears AA at 7.4:1.
    brand: EMAIL_BRAND,
    wordmarkAccent: EMAIL_BRAND,
    bandGradient: 'linear-gradient(90deg,#a3e635 0%,#84cc16 45%,#4d7c0f 100%)',
    canvas: '#f7fee7',
    // `pnpm icons:brand` writes it into the marketing app's public/email/. 64px, 2x the slot.
    logoPath: '/email/liveknowledge-mark-64.png',
    wordmarkTail: 'knowledge',
    tagline: 'A team knowledgebase, for people and for AI. Open source.',
    accountFooter:
      'You’re receiving this because you have a liveknowledge account. The editor is open source.',
  },
  appBaseUrl,
);

export const { shell, manageNotificationsFooter, profilePath } = EMAIL_SHELL;
