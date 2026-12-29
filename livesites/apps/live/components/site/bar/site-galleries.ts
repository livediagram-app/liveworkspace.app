// The category bar's galleries (docs/specs/004-interface-design/site-editor.md "The category bar"): the Section
// Library's kinds gathered into five galleries on the bar, and Connected in More, each a gallery whose kinds are its
// sub-categories down the side. Every kind is in exactly one gallery. Pure: the bar, its requests and the tests read it.
import { CONNECTED_KINDS, type SectionKind } from '@livesites/design/site';
import { APP_SITES } from '@liveworkspace/sites';

export type SiteGallery = {
  id: string;
  /** One word, on the bar and as the flyout's name. */
  label: string;
  /** The kind glyph name (kind-icons.tsx) its button shows. */
  icon: string;
  /** The flyout's line under its name. */
  blurb: string;
  kinds: readonly SectionKind[];
};

/** The galleries on the bar, in its order. */
export const SITE_GALLERIES: readonly SiteGallery[] = [
  {
    id: 'heroes',
    label: 'Intro',
    icon: 'intro',
    blurb: 'The header over every page, and what a page opens with.',
    kinds: ['header', 'hero'],
  },
  {
    id: 'content',
    label: 'Content',
    icon: 'layers',
    blurb: 'What you do and show: features, words, pictures, work, people, answers.',
    kinds: ['features', 'text', 'gallery', 'work', 'team', 'faq'],
  },
  {
    id: 'proof',
    label: 'Proof',
    icon: 'quote',
    blurb: 'Why to believe it: what people say, who uses it, the numbers.',
    kinds: ['testimonials', 'logos', 'stats'],
  },
  {
    id: 'conversion',
    label: 'Convert',
    icon: 'arrow-right',
    blurb: 'Where a visitor acts: prices, a call to action, a way to get in touch.',
    kinds: ['pricing', 'cta', 'contact'],
  },
  {
    id: 'footers',
    label: 'Footers',
    icon: 'map',
    blurb: 'The small print and links at every page’s foot.',
    kinds: ['footer'],
  },
];

/** The platform's apps in their standard order (APP_SITES: the app switcher's), by name. */
const APP_ORDER: readonly string[] = APP_SITES.map((s) => s.name);

/** Connected kinds by the app each reads, in the platform's app order; an app's kinds in the order given. Pure. */
export function byApp(kinds: readonly (keyof typeof CONNECTED_KINDS)[]): SectionKind[] {
  const rank = (k: keyof typeof CONNECTED_KINDS) => {
    const at = APP_ORDER.indexOf(CONNECTED_KINDS[k]);
    return at < 0 ? APP_ORDER.length : at;
  };
  return [...kinds].sort((a, b) => rank(a) - rank(b));
}

/** The gallery in More of sections filled from the person's other apps, its kinds by app (each app's under its
 *  heading down the side: site-bar-categories). */
export const CONNECTED_GALLERY: SiteGallery = {
  id: 'connected',
  label: 'Connected',
  icon: 'link',
  blurb: 'Sections filled from your other apps. Adding one opens Connect Content.',
  kinds: byApp(['articles', 'deck', 'infographic', 'form', 'cards', 'design', 'diagram', 'docs']),
};

const ALL = [...SITE_GALLERIES, CONNECTED_GALLERY];

/** The gallery a kind is in, or undefined for an id that is no kind (Saved, Describe a New One). */
export const galleryOfKind = (kind: string): SiteGallery | undefined =>
  ALL.find((g) => (g.kinds as readonly string[]).includes(kind));
