'use client';

import type { ReactNode } from 'react';
import {
  asShapesGallery,
  PREVIEW_GALLERY_FLYOUT_PX,
} from '@liveworkspace/workbench/components/palette/CategoryBar';
import { barLabel } from './category-flyout-groups';
import { withFacilitateCategory } from './facilitate-category';
import type { BarCategory } from './CategoryBar';

// What the category bar offers (docs/specs/007-editor/toolbar-layout.md "The category bar"), from the mode's palette
// categories: no Popular (every category is one press away, so a pick from across them adds nothing), every name in
// one word, and Workshop's Collaborate categories gathered into Facilitate.

/** The bar's Diagrams category as its gallery of previews (`content`, DiagramsCategoryTab, Work Tracker 1922) rather
 *  than its tiles: a catalogue, its groups down the rail, at the preview gallery's width so its pictures read. Its
 *  tiles stay the category's everywhere else (Search, the Palette panel's layouts). */
export function asDiagramsGallery<
  C extends { id: string; tiles: unknown; width?: number | undefined },
>(category: C): C {
  return category.id === 'concepts'
    ? { ...category, tiles: null, width: PREVIEW_GALLERY_FLYOUT_PX }
    : category;
}

/** The bar's categories for a mode's palette categories. `facilitateBody` draws Facilitate's browse. */
export function barCategoriesFor(
  categories: readonly BarCategory[],
  facilitateBody: (groups: readonly BarCategory[]) => ReactNode,
): BarCategory[] {
  const named = categories
    .filter((c) => c.id !== 'popular')
    .map((c) => asDiagramsGallery(asShapesGallery({ ...c, label: barLabel(c.id, c.label) })));
  return withFacilitateCategory(named, facilitateBody);
}
