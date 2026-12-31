// The category bar's galleries (docs/specs/004-interface-design/site-editor.md "The category bar"): the Section
// Library's kinds gathered into six galleries on the bar, and Connected and Concepts in More, each a gallery whose kinds are its
// sub-categories down the side. Every kind is in exactly one gallery. Pure: the bar, its requests and the tests read it.
import { CONNECTED_KINDS, type SectionKind } from '@livesites/design/site';
import { APP_SITES } from '@liveworkspace/sites';
import { CONCEPTS_GROUPS } from '@liveworkspace/workbench/components/palette/DiagramsGalleryTab';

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
    id: 'media',
    label: 'Media',
    icon: 'play',
    blurb: 'A film to play, another website, or a live file from your apps.',
    kinds: ['video', 'embed'],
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
  label: 'Connect',
  icon: 'link',
  blurb: 'Sections filled from your other apps. Adding one opens Connect Content.',
  kinds: byApp(['articles', 'deck', 'infographic', 'form', 'cards', 'design', 'diagram', 'docs']),
};

/** The gallery in More of concept graphics (section-library.md "Concept graphics"): the canvas palette's Concepts
 *  gallery for a site, its one kind's graphics down the side in the Concepts gallery's groups (CONCEPT_GROUPS). */
export const CONCEPTS_GALLERY: SiteGallery = {
  id: 'concepts',
  label: 'Concepts',
  icon: 'concept',
  blurb: 'A pyramid, a funnel, a timeline or a cycle, drawn from rows you write.',
  kinds: ['concept'],
};

/** The palette's Concepts tiles (CONCEPTS_GROUPS' ids) by the Concept Graphic variant each is on a site. The Sankey
 *  has none: its flows are the canvas's alone. */
export const CONCEPT_TILE_VARIANT: Readonly<Record<string, string>> = {
  'concepts:layer-stack': 'concept.layer-stack',
  'concepts:pyramid': 'concept.pyramid',
  'concepts:onion': 'concept.onion',
  'concepts:funnel': 'concept.funnel',
  'concepts:chevrons': 'concept.chevrons',
  'tools:timeline': 'concept.timeline',
  'concepts:cycle': 'concept.cycle',
  'concepts:hub': 'concept.hub',
};

/** The Concepts gallery's groups down the side, in the palette's order, each its graphics' variants (`glyph`: the
 *  variant whose glyph the group's row shows). */
export const CONCEPT_GROUPS: readonly {
  id: string;
  label: string;
  glyph: string;
  variants: readonly string[];
}[] = CONCEPTS_GROUPS.map((g) => ({
  id: g.id,
  label: g.title,
  glyph: CONCEPT_TILE_VARIANT[g.glyphTile]!,
  variants: g.tiles.flatMap((t) => CONCEPT_TILE_VARIANT[t] ?? []),
}));

const ALL = [...SITE_GALLERIES, CONNECTED_GALLERY, CONCEPTS_GALLERY];

/** The gallery a kind is in, or undefined for an id that is no kind (Saved, Describe a New One). */
export const galleryOfKind = (kind: string): SiteGallery | undefined =>
  ALL.find((g) => (g.kinds as readonly string[]).includes(kind));
