import { ctaHref } from '@liveknowledge/api-schema';
import { ClosingCta, type ClosingBrand } from '@liveworkspace/marketing-site/components/ClosingCta';

// The closing call to action (docs/specs/019-marketing/marketing-site.md "Closing CTA"), on the landing page. On the promises' deep band with a lime glow, so the page
// ends on a strong note: the invitation and its two ways in (Start a Knowledgebase, /new, worded as the hero's
// button is; Browse Templates, the landing gallery).
// `surface` is the page it closes, for the landing funnel (docs/specs/019-marketing/landing-funnel.md);
// the link into the editor reports as its Closing slot.
// The band itself is @liveworkspace/marketing-site's ClosingCta, the one the template pages end on too.

/** This site's closing band: its colour, its eyebrow and three things true today, each a promise the page has
 *  already made. The template pages end on it too (app/templates/[kind]/page.tsx). */
export const CLOSING: ClosingBrand = {
  tone: 'lime',
  eyebrow: 'Ready When You Are',
  checks: ['Free to Start', 'Open Source', 'Works Offline'],
};

export function StartDrawingCta({ surface }: { surface: 'Home' | 'Feature' }) {
  return (
    <ClosingCta
      id="get-started"
      titleId="get-started-title"
      brand={CLOSING}
      title="Start Your Knowledgebase"
      lead="No sign-up, no card, nothing to install. Write the first page now, and bring your team and your agents in when it is worth reading."
      primary={{ href: ctaHref('/new', `${surface}.Closing`), label: 'Start a Knowledgebase' }}
      secondary={{ href: '/#templates', label: 'Browse Templates' }}
    />
  );
}
