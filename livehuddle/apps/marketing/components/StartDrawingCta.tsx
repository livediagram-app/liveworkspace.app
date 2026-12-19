import { ctaHref } from '@livehuddle/api-schema';
import { ClosingCta, type ClosingBrand } from '@liveworkspace/marketing-site/components/ClosingCta';

// The closing call to action (docs/specs/019-marketing/marketing-site.md "Closing CTA"), shared by the
// landing page and every feature category page, so a visitor who drilled into a category can start
// without going home, and its copy lives in one place. On the promises' deep indigo, so the page ends
// on a strong note: the invitation and its two ways in (Open a Space, /new, where the visitor picks
// the Space or session to start from, worded the same on every page; Browse Templates, the landing gallery).
// `surface` is the page it closes, for the landing funnel (docs/specs/019-marketing/landing-funnel.md);
// the link into the editor reports as its Closing slot.
// The band itself is @liveworkspace/marketing-site's ClosingCta, the one the template pages end on too.

/** This site's closing band: its colour, its eyebrow and three things true today, each a promise the page has
 *  already made. The template pages end on it too (app/templates/[kind]/page.tsx). */
export const CLOSING: ClosingBrand = {
  tone: 'emerald',
  eyebrow: 'Ready when you are',
  checks: ['Free for everyone', 'Open source', 'Works offline'],
};

export function StartDrawingCta({ surface }: { surface: 'Home' | 'Feature' }) {
  return (
    <ClosingCta
      id="get-started"
      titleId="get-started-title"
      brand={CLOSING}
      title="Your next huddle is one click away"
      lead="No sign-up, no card, nothing to install. Open a Space, walk in, and share the link when the team is ready to join you."
      primary={{ href: ctaHref('/new', `${surface}.Closing`), label: 'Open a Space' }}
      secondary={{ href: '/#templates', label: 'Browse Templates' }}
    />
  );
}
