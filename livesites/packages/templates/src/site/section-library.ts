// The Section Library (docs/specs/030-site/section-library.md): the kinds a page's sections come in, each with sample
// content in its own words, and the variants each kind's content can be laid out in. A section is built from a variant
// and content; Swap Layout reads its content back and builds the kind's next variant from it.
import {
  conceptAfterSwap,
  conceptGraphicOf,
  siteNodeId,
  type ConnectedSectionKind,
  type SectionKind,
  type SectionSource,
  type SiteSection,
} from '@livesites/design/site';
import { extractContent, withSample, type SectionContent } from './section-content';
import { keepLeftovers } from './section-keep';
import { carryMotion } from './section-motion';
import { carryBackdrop, contentWithBackdrop, shownWithBackdrop } from './section-backdrop';
import { BACKDROP_VARIANTS } from './variants/backdrop';
import { HERO_VARIANTS } from './variants/hero';
import { HEADER_VARIANTS, FOOTER_VARIANTS } from './variants/chrome';
import { FEATURES_VARIANTS } from './variants/features';
import { WORK_VARIANTS } from './variants/work';
import { TEXT_VARIANTS } from './variants/text';
import { GALLERY_VARIANTS } from './variants/gallery';
import { TESTIMONIALS_VARIANTS } from './variants/testimonials';
import { TEAM_VARIANTS } from './variants/team';
import { PRICING_VARIANTS } from './variants/pricing';
import { FAQ_VARIANTS } from './variants/faq';
import { CONTACT_VARIANTS } from './variants/contact';
import { CTA_VARIANTS } from './variants/cta';
import { LOGOS_VARIANTS } from './variants/logos';
import { STATS_VARIANTS } from './variants/stats';
import { shownAs, slotsForShow, takesShow } from '@liveworkspace/connected-content';
import { CONNECTED_VARIANTS, connectedShowOf, connectedVariantOf } from './variants/connected';
import { CONCEPT_VARIANTS } from './variants/concept';
import { VIDEO_VARIANTS } from './variants/video';
import { EMBED_VARIANTS } from './variants/embed';
import { NEW_LOOK } from './section-look';
import { isMediaKind, mediaFor } from './section-media';
import { withMore } from './section-more';
import { SECTION_SAMPLES } from './section-samples';
import type { SectionVariant } from './section-variant';

export type { SectionVariant } from './section-variant';

/** The library's kinds in their canonical order, with their labels, one-word short names for the category bar, icons
 *  and one-line blurbs (docs/specs/030-site/section-library.md "Kinds"). Header and Footer last: a site has one of each,
 *  so inserting one replaces the one it has. */
export const LIBRARY_KINDS: readonly {
  kind: SectionKind;
  label: string;
  short: string;
  icon: string;
  blurb: string;
}[] = [
  {
    kind: 'hero',
    label: 'Hero',
    short: 'Hero',
    icon: 'sparkles',
    blurb: 'The first thing a page says: a headline, a line and a button.',
  },
  {
    kind: 'features',
    label: 'Features',
    short: 'Features',
    icon: 'layers',
    blurb: 'What it does, point by point, each with an icon or a picture.',
  },
  {
    kind: 'work',
    label: 'Work',
    short: 'Work',
    icon: 'pen',
    blurb: 'Projects to show, each with a picture and a line.',
  },
  {
    kind: 'text',
    label: 'Text',
    short: 'Text',
    icon: 'book',
    blurb: 'Words to read: a story, an about, a pulled-out quote.',
  },
  {
    kind: 'gallery',
    label: 'Gallery',
    short: 'Gallery',
    icon: 'image',
    blurb: 'Pictures first, with a caption each.',
  },
  {
    kind: 'video',
    label: 'Video',
    short: 'Video',
    icon: 'play',
    blurb: 'A film from YouTube, Vimeo or a file, played on a press.',
  },
  {
    kind: 'embed',
    label: 'Embed',
    short: 'Embed',
    icon: 'embed',
    blurb: 'Another website, or a live file from your own apps.',
  },
  {
    kind: 'testimonials',
    label: 'Testimonials',
    short: 'Quotes',
    icon: 'quote',
    blurb: 'Your customers in their own words, with their names.',
  },
  {
    kind: 'team',
    label: 'Team',
    short: 'Team',
    icon: 'users',
    blurb: 'The people behind it, with their roles.',
  },
  {
    kind: 'pricing',
    label: 'Pricing',
    short: 'Pricing',
    icon: 'ticket',
    blurb: 'Plans side by side, with what each includes.',
  },
  {
    kind: 'faq',
    label: 'FAQ',
    short: 'FAQ',
    icon: 'message',
    blurb: 'The questions people ask, answered before they ask.',
  },
  {
    kind: 'contact',
    label: 'Contact',
    short: 'Contact',
    icon: 'mail',
    blurb: 'Where you are, how to reach you, and a form.',
  },
  {
    kind: 'cta',
    label: 'Call to Action',
    short: 'Action',
    icon: 'arrow-right',
    blurb: 'One clear ask, with a button to act on it.',
  },
  {
    kind: 'logos',
    label: 'Logos',
    short: 'Logos',
    icon: 'star',
    blurb: 'Who already trusts you, by name.',
  },
  {
    kind: 'stats',
    label: 'Stats',
    short: 'Stats',
    icon: 'chart',
    blurb: 'The numbers worth knowing, set large.',
  },
  {
    kind: 'header',
    label: 'Header',
    short: 'Header',
    icon: 'compass',
    blurb: 'The brand and the links on every page. A site has one.',
  },
  {
    kind: 'footer',
    label: 'Footer',
    short: 'Footer',
    icon: 'map',
    blurb: 'The small print and links at every page’s foot. A site has one.',
  },
];

/** The library's Connected group (docs/specs/050-connected-content): sections filled from the person's other apps,
 *  each with the app it reads. Inserting one opens Connect Content. */
export const CONNECTED_LIBRARY_KINDS: readonly {
  kind: ConnectedSectionKind;
  label: string;
  app: 'livedocuments' | 'liveknowledge' | 'liveplanner' | 'livedesign' | 'livediagram';
  blurb: string;
}[] = [
  { kind: 'articles', label: 'Articles', app: 'livedocuments', blurb: 'A blog from your articles' },
  { kind: 'docs', label: 'Docs', app: 'liveknowledge', blurb: 'Help pages from a knowledgebase' },
  {
    kind: 'form',
    label: 'Forms',
    app: 'liveplanner',
    blurb: 'A form whose answers land in a plan',
  },
  { kind: 'design', label: 'Designs', app: 'livedesign', blurb: 'A gallery of design pages' },
  {
    kind: 'diagram',
    label: 'Diagrams',
    app: 'livediagram',
    blurb: 'Diagrams drawn from your tabs',
  },
  {
    kind: 'cards',
    label: 'Cards',
    app: 'liveplanner',
    blurb: 'A menu, team or events from a board or sheet',
  },
  { kind: 'deck', label: 'Slides', app: 'livedocuments', blurb: 'A slideshow from a deck' },
  {
    kind: 'infographic',
    label: 'Infographics',
    app: 'livedocuments',
    blurb: 'An infographic from livedocuments',
  },
];

/** The library's Concept Graphic kind (section-library.md "Concept graphics"): the Concepts gallery's graphics as a
 *  section, its variants the graphics (variants/concept.ts). In More, apart from the bar's galleries. */
export const CONCEPT_LIBRARY_KIND = {
  kind: 'concept',
  label: 'Concept Graphic',
  icon: 'concept',
  blurb: 'A pyramid, a funnel, a timeline or a cycle, drawn from rows you write.',
} as const satisfies { kind: SectionKind; label: string; icon: string; blurb: string };

export const SECTION_VARIANTS: readonly SectionVariant[] = [
  ...HERO_VARIANTS,
  ...FEATURES_VARIANTS,
  ...WORK_VARIANTS,
  ...TEXT_VARIANTS,
  ...GALLERY_VARIANTS,
  ...VIDEO_VARIANTS,
  ...EMBED_VARIANTS,
  ...TESTIMONIALS_VARIANTS,
  ...TEAM_VARIANTS,
  ...PRICING_VARIANTS,
  ...FAQ_VARIANTS,
  ...CONTACT_VARIANTS,
  ...CTA_VARIANTS,
  ...LOGOS_VARIANTS,
  ...STATS_VARIANTS,
  // Layouts over a picture, each after its kind's others (variants/backdrop.ts).
  ...BACKDROP_VARIANTS,
  ...HEADER_VARIANTS,
  ...FOOTER_VARIANTS,
  ...CONNECTED_VARIANTS,
  ...CONCEPT_VARIANTS,
  // Each lays out every paragraph and button where its first goes (section-more.ts).
].map(withMore);

const BY_ID = new Map(SECTION_VARIANTS.map((v) => [v.id, v]));

export function sectionVariant(id: string | undefined): SectionVariant | undefined {
  return id ? BY_ID.get(id) : undefined;
}

export function variantsOf(kind: SectionKind): SectionVariant[] {
  return SECTION_VARIANTS.filter((v) => v.kind === kind);
}

/** The layouts a section may take: its kind's, but for a look its source can't fill (a sheet has no Reminders:
 *  connected-content.md "Cards"). What the Template tiles, Swap Layout and Shuffle choose from. */
export function layoutsOf(section: Pick<SiteSection, 'kind' | 'source'>): SectionVariant[] {
  const { source } = section;
  const all = variantsOf(section.kind);
  if (source?.kind !== 'cards') return all;
  return all.filter((v) => takesShow(source, connectedShowOf(v.id) ?? 'grid'));
}

/** The layout a section is drawn in: its own, or the one it is shown as when its source can't take that. */
export function shownVariant(
  section: Pick<SiteSection, 'kind' | 'variant' | 'source'>,
): string | undefined {
  const { source, variant } = section;
  if (source?.kind !== 'cards' || layoutsOf(section).some((v) => v.id === variant)) return variant;
  const show = connectedShowOf(variant);
  return show
    ? connectedVariantOf('cards', shownAs({ ...source, show: show as typeof source.show }))
    : variant;
}

export function kindLabel(kind: SectionKind): string {
  return (
    LIBRARY_KINDS.find((k) => k.kind === kind)?.label ??
    CONNECTED_LIBRARY_KINDS.find((k) => k.kind === kind)?.label ??
    (kind === CONCEPT_LIBRARY_KIND.kind ? CONCEPT_LIBRARY_KIND.label : 'Section')
  );
}

/** A kind's sample content (the words a fresh section of it shows). */
export function sampleContent(kind: SectionKind): SectionContent {
  return SECTION_SAMPLES[kind] ?? {};
}

/** Content laid over its kind's sample for a section on a site. A header or footer takes the sample's words but never
 *  its buttons: the sample's Get in Touch names /contact, a page a site may not have, so a header with no button keeps
 *  none and a Blank Site stays publishable through any swap, shuffle or new header. No section takes the sample's
 *  eyebrow: an eyebrow is optional, so a section without one keeps none (section-library.md "Content", Eyebrow). */
export function fillFromSample(kind: SectionKind, content: SectionContent): SectionContent {
  const { eyebrow: _eyebrow, ...sample } = sampleContent(kind);
  if (kind !== 'header' && kind !== 'footer') return withSample(content, sample);
  const { buttons: _, ...words } = sample;
  return withSample(content, words);
}

/** The words a swap never takes from the sample: a section that had none keeps none, so another business's sentences
 *  never land on a site (section-library.md "Swap Layout"). */
const SWAP_UNFILLED = ['eyebrow', 'heading', 'body', 'moreBody', 'note'] as const;

/** Content laid over its kind's sample for a section swapped to another layout: as fillFromSample, but only the
 *  sample's pictures, icons and items fill what the section lacks, never its words. */
function fillForSwap(kind: SectionKind, content: SectionContent): SectionContent {
  const filled = fillFromSample(kind, content);
  for (const key of SWAP_UNFILLED)
    if (content[key] === undefined || content[key] === '') delete filled[key];
  return filled;
}

/** A new section from a variant: the given content, or the kind's sample. With `sample: false` the content is built
 *  as given, its gaps left empty (Describe It: site-ai.md "Describe It's site"). */
export function buildSection(
  variantId: string,
  content?: SectionContent,
  opts: SampleOption = {},
): Omit<SiteSection, 'pageId'> {
  const v = BY_ID.get(variantId);
  if (!v) throw new Error(`Unknown section variant ${variantId}`);
  const given = !content
    ? sampleContent(v.kind)
    : opts.sample === false
      ? content
      : fillFromSample(v.kind, content);
  const look = NEW_LOOK[v.kind];
  const dressed = look ? { ...given, look: { ...look, ...given.look } } : given;
  const c = isMediaKind(v.kind) ? mediaFor(v.id, dressed) : dressed;
  const built = { id: siteNodeId('s'), kind: v.kind, variant: v.id, root: v.build(c) };
  // A Concept Graphic starts from the rows it is given, else its graphic's own (section-library.md "Concept graphics").
  return v.kind === 'concept'
    ? { ...built, concept: structuredClone(content?.concept ?? conceptGraphicOf(v.id).sample) }
    : built;
}

/** A link as another Show draws it: a Cards section's new parts start empty, so a swap publishes no field that wasn't
 *  shown (connected-content.md "Field mapping"). */
const sourceWithShow = (source: SectionSource, show: string): SectionSource =>
  ({
    ...source,
    show,
    ...(source.kind === 'cards' ? { slots: slotsForShow(source.slots, source.show, show) } : {}),
  }) as SectionSource;

/** Whether a kind's sample may fill what a section lacks. An agent's change says `false`: a part nobody gave is left
 *  out, never filled with another business's (docs/specs/024-agents/site-for-agents.md "Sample text"). */
export type SampleOption = { sample?: boolean };

/** The section laid out as another variant of its kind (the next, or `variantId`), keeping its words and pictures.
 *  The section keeps its id and page. With `sample: false` nothing it lacks is filled from the sample. Null for a section with no other variant, or a variant it can't take
 *  (layoutsOf). */
export function swapLayout(
  section: SiteSection,
  variantId?: string,
  opts: SampleOption = {},
): SiteSection | null {
  const options = layoutsOf(section);
  if (options.length < 2 && !variantId) return null;
  const shown = shownVariant(section);
  const at = options.findIndex((v) => v.id === shown);
  const next = variantId
    ? options.find((v) => v.id === variantId)
    : options[(at + 1) % options.length];
  if (!next) return null;
  // A layout over a picture holds its picture as its background; the background goes with the section
  // (./section-backdrop.ts).
  const current = section.variant ? BY_ID.get(section.variant) : undefined;
  const held = contentWithBackdrop(section.root, current, extractContent(section.root));
  // A Media layout of several shows the one film as its first, and one of one the first of several.
  const content = isMediaKind(next.kind) ? mediaFor(next.id, held) : held;
  const filled = opts.sample === false ? content : fillForSwap(next.kind, content);
  const built = carryBackdrop(section.root, current, next.build(filled));
  // A connected section's Look is its link's Show (connected-content.md "Layouts"): the two move together.
  const show = connectedShowOf(next.id);
  const source = section.source && show ? sourceWithShow(section.source, show) : section.source;
  // Whatever the new layout has no place for is kept in the section, hidden, for a later swap (./section-keep.ts).
  // A Concept Graphic keeps the rows it showed, and a Cycle or Hub it becomes is never left without a centre.
  const concept =
    next.kind === 'concept'
      ? conceptAfterSwap(section.variant, next.id, section.concept, content.heading)
      : undefined;
  return {
    ...section,
    ...(source ? { source } : {}),
    ...(concept ? { concept } : {}),
    variant: next.id,
    // Its animations stay where their nodes survive (./section-motion.ts).
    root: carryMotion(
      section.root,
      keepLeftovers(built, content, shownWithBackdrop(built, next, content, extractContent(built))),
    ),
  };
}

/** A random other variant of the section's kind, by its id, for Shuffle with Layout unkept; none when the kind has
 *  no other. */
export function pickLayout(section: SiteSection, rand: () => number): string | undefined {
  const shown = shownVariant(section);
  const options = layoutsOf(section).filter((v) => v.id !== shown);
  if (!options.length) return undefined;
  return options[Math.floor(rand() * options.length)]!.id;
}
