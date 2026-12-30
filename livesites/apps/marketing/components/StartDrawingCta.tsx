import { ctaHref } from '@livesites/api-schema';
import { ClosingCta, type ClosingBrand } from '@liveworkspace/marketing-site/components/ClosingCta';

// The closing call to action (docs/specs/019-marketing/marketing-site.md "Closing CTA"), shared by the
// landing page and every feature category page, so a visitor who drilled into a category can start
// without going home, and its copy lives in one place. On the shared deep band in livesites's cyan, so the page
// ends on a strong note: the invitation and its two ways in (Start a Site, /new, the same on every page; Browse
// Templates, the landing gallery).
// `surface` is the page it closes, for the landing funnel (docs/specs/019-marketing/landing-funnel.md);
// the link into the editor reports as its Closing slot.
// The band itself is @liveworkspace/marketing-site's ClosingCta, the one the template pages end on too.

/** This site's closing band: its colour, its eyebrow and three things true today, each a promise the page has
 *  already made. The template pages end on it too (app/templates/[kind]/page.tsx). */
export const CLOSING: ClosingBrand = {
  tone: 'cyan',
  eyebrow: 'Ready when you are',
  checks: ['Free to build and publish', 'Open source', 'No sign-up to start'],
};

export function StartDrawingCta({ surface }: { surface: 'Home' | 'Feature' }) {
  return (
    <ClosingCta
      id="get-started"
      titleId="get-started-title"
      brand={CLOSING}
      title="Your site is one click away"
      lead="No sign-up, no trial, nothing to install. Start a site, lay out its pages, and publish it at a free address when it is ready."
      primary={{ href: ctaHref('/new', `${surface}.Closing`), label: 'Start a Site' }}
      secondary={{ href: '/#templates', label: 'Browse Templates' }}
    />
  );
}
