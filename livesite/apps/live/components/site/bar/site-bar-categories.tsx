'use client';
// The site's category bar, its categories and its flyout kit (docs/specs/004-interface-design/site-editor.md "The
// category bar", docs/specs/030-site/section-library.md "In the category bar"): each section kind a category whose
// tiles are its variants as cards, the Connected kinds, Saved and Describe a New One kept in More, and the kit that
// binds a card's press, drag and words to the workbench's shared flyout (CategoryBarFlyout).
import type { DragEvent, ReactNode } from 'react';
import type { SectionKind, Site } from '@livesite/design/site';
import { CONNECTED_LIBRARY_KINDS, LIBRARY_KINDS, variantsOf } from '@livesite/templates/site';
import type { BarCategoryBase } from '@liveworkspace/workbench/components/palette/CategoryBar';
import type {
  FlyoutCategory,
  FlyoutKit,
} from '@liveworkspace/workbench/components/palette/category-flyout-kit';
import { VARIANT_DRAG_TYPE } from '../library/library-model';
import { componentKey } from '../library/library-preview';
import { appGlyph, kindGlyph, variantGlyph } from './kind-icons';
import { barKinds } from './site-bar-model';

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
export const THEME_CATEGORY = 'theme';

const NOT_EDITOR = { reason: 'Only an Editor can add sections.' };
const IN_USE = 'In Use';

/** The design widths of the flyouts that lay out their own body (CategoryBar's GRID_PX). */
export const OWN_BODY_FLYOUT_PX = 416;

/** The bar's categories: the kinds in SITE_BAR_ORDER (on the bar, folding into More as the room runs out), then the
 *  ones always in More: Connected, Saved (with a count, when the site has components) and Describe a New One (when
 *  there is one to show). */
export function siteBarCategories({
  site,
  inUse,
  canEdit,
  describe,
}: {
  site: Pick<Site, 'components'>;
  inUse: ReadonlySet<string>;
  canEdit: boolean;
  // Whether Describe a New One shows (AI can be reached); its body is the bar's, which holds its insert.
  describe: boolean;
}): { kinds: SiteBarCategory[]; moreOnly: SiteBarCategory[] } {
  const disabled = canEdit ? undefined : NOT_EDITOR;
  const card = (kind: SectionKind, icon: string, v: ReturnType<typeof variantsOf>[number]) => ({
    id: v.id,
    label: v.label,
    description: v.blurb,
    blurb: v.blurb,
    icon: variantGlyph(v.id, icon),
    disabled,
    badge: inUse.has(v.id) ? IN_USE : undefined,
    kind,
    variant: v.id,
    previewKey: v.id,
  });
  const kinds: SiteBarCategory[] = barKinds().map((k) => ({
    id: k.kind,
    label: k.short,
    ariaLabel: k.label,
    description: k.blurb,
    icon: kindGlyph(k.icon),
    tiles: variantsOf(k.kind).map((v) => card(k.kind, k.icon, v)),
    content: null,
  }));
  const moreOnly: SiteBarCategory[] = CONNECTED_LIBRARY_KINDS.map((k, i) => ({
    id: k.kind,
    label: k.label,
    description: `${k.blurb}, from ${k.app}. Adding one opens Connect Content.`,
    icon: appGlyph(k.app),
    tiles: variantsOf(k.kind).map((v) => ({ ...card(k.kind, 'link', v), icon: appGlyph(k.app) })),
    content: null,
    section: i === 0 ? 'Connected' : undefined,
  }));
  const components = site.components ?? [];
  if (components.length > 0)
    moreOnly.push({
      id: SAVED_CATEGORY,
      label: 'Saved',
      description: 'Sections saved as components, placed again and changed in one place.',
      icon: kindGlyph('bookmark'),
      count: components.length,
      section: 'Yours',
      tiles: components.map((c) => ({
        id: componentKey(c.id),
        label: c.name,
        description: `A saved ${LIBRARY_KINDS.find((k) => k.kind === c.kind)?.label ?? 'section'} section.`,
        icon: kindGlyph(LIBRARY_KINDS.find((k) => k.kind === c.kind)?.icon ?? 'bookmark'),
        disabled,
        badge: inUse.has(c.id) ? IN_USE : undefined,
        kind: c.kind,
        componentId: c.id,
        previewKey: componentKey(c.id),
      })),
      content: null,
    });
  if (describe)
    moreOnly.push({
      id: DESCRIBE_CATEGORY,
      label: 'Describe a New One',
      description:
        'Say what the section should hold, and AI picks its kind and layout and writes its words.',
      icon: kindGlyph('sparkles'),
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

/** The flyout kit for section cards. `whereOf` says where a pressed card of a kind lands ("after Logos"). On a phone
 *  the cards stand in one column, so their lines read whole. */
export function sectionFlyoutKit(
  whereOf: (kind: SectionKind) => string,
  phone = false,
): FlyoutKit<SectionCard, SectionCardActions, null> {
  return {
    displayName: (def) => def.label,
    visible: (tiles) => [...tiles],
    press: (def, actions) => actions.insert(def),
    active: () => false,
    dragStart: (def) => {
      const variant = def.variant;
      if (!variant || !cardDrags(def)) return undefined;
      return (e: DragEvent) => {
        e.dataTransfer.setData(VARIANT_DRAG_TYPE, variant);
        e.dataTransfer.effectAllowed = 'copy';
      };
    },
    dragEnd: noop,
    useGlyph,
    opensSide: () => false,
    footerLine: (def) =>
      def.disabled
        ? `${def.description} ${def.disabled.reason}`
        : `${def.description} Click to add it ${whereOf(def.kind)}${cardDrags(def) ? ', or drag it onto any frame.' : '.'}`,
    hint: {
      click: 'Click one to add it, or drag it onto any frame. Point at one to see it drawn.',
      touch: 'Tap one to add it.',
    },
    tileHint: { click: 'Click to add it, or drag it onto a frame.', touch: 'Tap to add it.' },
    groups: (id, tiles) => [{ id, title: null, tiles: [...tiles] }],
    layout: () => 'cards',
    columns: () => 1,
    cardColumns: (count) => (!phone && count >= 4 ? 2 : 1),
    tagline: (_id, fallback) => fallback,
    catalogue: (content) => content,
  };
}
