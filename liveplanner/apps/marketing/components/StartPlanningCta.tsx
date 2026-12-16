import { ctaHref } from '@liveplanner/api-schema';
import { ClosingCta, type ClosingBrand } from '@liveworkspace/marketing-site/components/ClosingCta';

// The closing call to action (docs/specs/019-marketing/marketing-site.md "Closing CTA"), shared by the
// landing page and every feature category page, so a visitor who drilled into a category can start
// without going home, and its copy lives in one place. On the promises' deep indigo, so the page ends
// on a strong note: the invitation and its two ways in (Start planning, /new, where the visitor picks
// what they are making, worded the same on every page; Browse templates, the landing gallery).
// `surface` is the page it closes, for the landing funnel (docs/specs/019-marketing/landing-funnel.md);
// the link into the editor reports as its Closing slot.
// The band itself is @liveworkspace/marketing-site's ClosingCta, the one the template pages end on too.

/** This site's closing band: its colour, its eyebrow and three things true today, each a promise the page has
 *  already made. The template pages end on it too (app/templates/[kind]/page.tsx). */
export const CLOSING: ClosingBrand = {
  tone: 'violet',
  eyebrow: 'Ready when you are',
  checks: ['Free for everyone', 'No trackers', 'Works offline'],
};

export function StartPlanningCta({ surface }: { surface: 'Home' | 'Feature' }) {
  return (
    <ClosingCta
      id="get-started"
      titleId="get-started-title"
      brand={CLOSING}
      title="Your next plan is one click away"
      lead="No sign-up, no trial, nothing to install. Open a plan, add a board, and share the link when you are ready for company."
      primary={{ href: ctaHref('/new', `${surface}.Closing`), label: 'Start planning' }}
      secondary={{ href: '/#templates', label: 'Browse templates' }}
    />
  );
}
