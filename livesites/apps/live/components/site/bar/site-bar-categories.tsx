'use client';
// The site's category bar, its categories and its flyout kit (docs/specs/004-interface-design/site-editor.md "The
// category bar", docs/specs/030-site/section-library.md "In the category bar"): five galleries of section kinds on
// the bar, each kind a sub-category whose cards are its variants; Connected, Saved and Describe a New One kept in
// More; and the kit that lays each gallery's own body in the workbench's shared flyout (CategoryBarFlyout).
import type { ReactNode } from 'react';
import type { SectionKind, Site } from '@livesites/design/site';
import {
  CONCEPT_LIBRARY_KIND,
  CONNECTED_LIBRARY_KINDS,
  LIBRARY_KINDS,
  variantsOf,
} from '@livesites/templates/site';
import {
  PREVIEW_GALLERY_FLYOUT_PX,
  type BarCategoryBase,
} from '@liveworkspace/workbench/components/palette/CategoryBar';
import type {
  FlyoutCategory,
  FlyoutKit,
} from '@liveworkspace/workbench/components/palette/category-flyout-kit';
import type { RailSection } from '@liveworkspace/workbench/components/palette/palette-tools-nav';
import { BrowseLayoutContext } from '@/components/palette/PaletteCategoryBrowser';
import { componentKey } from '../library/library-preview';
import { appGlyph, connectedVariantGlyph, kindGlyph, variantGlyph } from './kind-icons';
import {
  CONCEPT_GROUPS,
  CONCEPTS_GALLERY,
  CONNECTED_GALLERY,
  SITE_GALLERIES,
  type SiteGallery,
} from './site-galleries';

/** A card in a kind's flyout: a variant, or one of the site's saved components. */
export type SectionCard = {
  id: string;
  label: string;
  description: string;
  blurb?: string | undefined;
  icon: ReactNode;
  disabled?: { reason: string } | undefined;
  badge?: string | undefined;
  variants?: readonly SectionCard[] | undefined;
  kind: SectionKind;
  /** The variant a press builds and a drag carries; absent for a saved component (`componentId`). */
  variant?: string | undefined;
  componentId?: string | undefined;
  /** Its preview's key (previewRender): the variant id or `componentKey`. */
  previewKey: string;
};

export type SiteBarCategory = FlyoutCategory<SectionCard> & BarCategoryBase;

/** What a press on a card does: the bar's insert (placementFor). */
export type SectionCardActions = { insert: (card: SectionCard) => void };

export const SAVED_CATEGORY = 'saved';
export const DESCRIBE_CATEGORY = 'describe';

const NOT_EDITOR = { reason: 'Only an Editor can add sections.' };
const IN_USE = 'In Use';

/** The site widths of the flyouts that lay out their own body (CategoryBar's GRID_PX). */
export const OWN_BODY_FLYOUT_PX = 416;

/** A gallery category's kinds and their cards, for the bar to draw as its flyout (SectionGallery). */
export type GalleryGroups = readonly {
  id: string;
  label: string;
  icon: ReactNode;
  items: SectionCard[];
  // The heading the side files it under: a connected kind's app.
  section?: RailSection | undefined;
}[];

/** Every gallery's groups, in the bar's order then More's: what a search with no hits in one looks through. */
export type GalleryShelf = { id: string; label: string; groups: GalleryGroups };

/** The bar's categories: the galleries of SITE_GALLERIES (on the bar, folding into More as the room runs out), then
 *  the ones always in More: Connected, Concepts, Saved (with a count, when the site has components) and Describe a New One (when
 *  there is one to show). `gallery` draws a gallery's flyout from its kinds' cards. */
export function siteBarCategories({
  site,
  inUse,
  canEdit,
  describe,
  gallery,
}: {
  site: Pick<Site, 'components'>;
  inUse: ReadonlySet<string>;
  canEdit: boolean;
  // Whether Describe a New One shows (AI can be reached); its body is the bar's, which holds its insert.
  describe: boolean;
  // `every`: each gallery's groups, filled as the categories are made (read at search time, once all are in).
  gallery: (
    id: string,
    label: string,
    groups: GalleryGroups,
    every: readonly GalleryShelf[],
  ) => ReactNode;
}): { kinds: SiteBarCategory[]; moreOnly: SiteBarCategory[] } {
  const every: GalleryShelf[] = [];
  const disabled = canEdit ? undefined : NOT_EDITOR;
  const card = (kind: SectionKind, icon: ReactNode, v: ReturnType<typeof variantsOf>[number]) => ({
    id: v.id,
    label: v.label,
    description: v.blurb,
    blurb: v.blurb,
    icon,
    disabled,
    badge: inUse.has(v.id) ? IN_USE : undefined,
    kind,
    variant: v.id,
    previewKey: v.id,
  });
  const kindGroup = (kind: SectionKind): GalleryGroups[number] => {
    const lib = LIBRARY_KINDS.find((k) => k.kind === kind);
    const connected = CONNECTED_LIBRARY_KINDS.find((k) => k.kind === kind);
    const variants = variantsOf(kind);
    const mark = connected ? appGlyph(connected.app) : null;
    // A connected kind sits under its app's heading (the app's mark and name), so its own row shows its first
    // layout's glyph rather than the mark again (section-library.md "Connected").
    const icon = lib
      ? kindGlyph(lib.icon)
      : ((variants[0] && connectedVariantGlyph(variants[0].id)) ?? mark);
    return {
      id: kind,
      label: lib?.label ?? connected?.label ?? kind,
      icon,
      items: variants.map((v) =>
        card(kind, lib ? variantGlyph(v.id, lib.icon) : (connectedVariantGlyph(v.id) ?? mark), v),
      ),
      section: connected ? { id: connected.app, label: connected.app, icon: mark } : undefined,
    };
  };
  const asCategory = (g: SiteGallery, section?: string): SiteBarCategory => {
    const groups = g.kinds.map(kindGroup);
    every.push({ id: g.id, label: g.label, groups });
    return {
      id: g.id,
      label: g.label,
      description: g.blurb,
      icon: kindGlyph(g.icon),
      tiles: null,
      content: gallery(g.id, g.label, groups, every),
      width: PREVIEW_GALLERY_FLYOUT_PX,
      section,
    };
  };
  // Concepts: the Concept Graphic kind's graphics down the side in the palette's Concepts groups (Layers, Process,
  // Relationships), not by kind (section-library.md "Concept graphics").
  const conceptsCategory = (): SiteBarCategory => {
    const g = CONCEPTS_GALLERY;
    const variants = variantsOf('concept');
    const groups: GalleryGroups = CONCEPT_GROUPS.map((group) => ({
      id: group.id,
      label: group.label,
      icon: variantGlyph(group.glyph, CONCEPT_LIBRARY_KIND.icon),
      items: group.variants.flatMap((id) => {
        const v = variants.find((x) => x.id === id);
        return v ? [card('concept', variantGlyph(v.id, CONCEPT_LIBRARY_KIND.icon), v)] : [];
      }),
    }));
    every.push({ id: g.id, label: g.label, groups });
    return {
      id: g.id,
      label: g.label,
      description: g.blurb,
      icon: kindGlyph(g.icon),
      tiles: null,
      content: gallery(g.id, g.label, groups, every),
      width: PREVIEW_GALLERY_FLYOUT_PX,
      section: 'Graphics',
    };
  };
  const kinds = SITE_GALLERIES.map((g) => asCategory(g));
  const moreOnly: SiteBarCategory[] = [
    asCategory(CONNECTED_GALLERY, 'From Your Work'),
    conceptsCategory(),
  ];
  const components = site.components ?? [];
  if (components.length > 0) {
    // The saved components by their kind, in the library's order; a saved Concept Graphic under its own kind, after
    // the library's (section-library.md "Concept graphics").
    const byKind = [...LIBRARY_KINDS, CONCEPT_LIBRARY_KIND]
      .filter((k) => components.some((c) => c.kind === k.kind))
      .map((k) => ({
        id: k.kind,
        label: k.label,
        icon: kindGlyph(k.icon),
        items: components
          .filter((c) => c.kind === k.kind)
          .map((c) => ({
            id: componentKey(c.id),
            label: c.name,
            description: `A saved ${k.label} section.`,
            icon: kindGlyph(k.icon),
            disabled,
            badge: inUse.has(c.id) ? IN_USE : undefined,
            kind: c.kind,
            componentId: c.id,
            previewKey: componentKey(c.id),
          })),
      }));
    every.push({ id: SAVED_CATEGORY, label: 'Saved', groups: byKind });
    moreOnly.push({
      id: SAVED_CATEGORY,
      label: 'Saved',
      description: 'Sections saved as components, placed again and changed in one place.',
      icon: kindGlyph('bookmark'),
      count: components.length,
      section: 'Yours',
      tiles: null,
      content: gallery(SAVED_CATEGORY, 'Saved', byKind, every),
      width: PREVIEW_GALLERY_FLYOUT_PX,
    });
  }
  if (describe)
    moreOnly.push({
      id: DESCRIBE_CATEGORY,
      label: 'Describe a New One',
      description:
        'Say what the section should hold, and AI picks its kind and layout and writes its words.',
      icon: kindGlyph('wand'),
      section: components.length > 0 ? undefined : 'Yours',
      tiles: null,
      content: null,
      width: OWN_BODY_FLYOUT_PX,
    });
  return { kinds, moreOnly };
}

/** Whether a card drags onto a frame: a variant of a page's own kind. A header or footer replaces the site's one, so
 *  it has no place on a page to drop at, and a saved component is placed by a press. */
export const cardDrags = (card: Pick<SectionCard, 'variant' | 'kind' | 'disabled'>): boolean =>
  !!card.variant && !card.disabled && card.kind !== 'header' && card.kind !== 'footer';

const noGlyph = { glyphStyle: undefined, glyphClass: '' };
const useGlyph = () => noGlyph;
const noop = () => {};

/** The flyout kit for the site's bar. Every category is a gallery or Describe a New One, each laying out its own body
 *  (`content`); a gallery browses as two panes, edge to edge (BrowseLayoutContext "rail"). */
export function sectionFlyoutKit(): FlyoutKit<SectionCard, SectionCardActions, null> {
  return {
    displayName: (def) => def.label,
    visible: (tiles) => [...tiles],
    press: (def, actions) => actions.insert(def),
    active: () => false,
    dragStart: () => undefined,
    dragEnd: noop,
    useGlyph,
    opensSide: () => false,
    groups: (id, tiles) => [{ id, title: null, tiles: [...tiles] }],
    layout: () => 'cards',
    columns: () => 1,
    cardColumns: () => 2,
    tagline: (_id, fallback) => fallback,
    catalogue: (content, id) =>
      id === DESCRIBE_CATEGORY ? (
        content
      ) : (
        <BrowseLayoutContext.Provider value="rail">{content}</BrowseLayoutContext.Provider>
      ),
  };
}

/** A card's footer line: its blurb, then where a press puts it ("after Logos"), or why it is disabled. */
export function cardFooterLine(card: SectionCard, whereOf: (kind: SectionKind) => string): string {
  return card.disabled
    ? `${card.description} ${card.disabled.reason}`
    : `${card.description} Click to add it ${whereOf(card.kind)}${cardDrags(card) ? ', or drag it onto the page.' : '.'}`;
}
