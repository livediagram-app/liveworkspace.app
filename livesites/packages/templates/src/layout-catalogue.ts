// Which layouts a page offers (docs/specs/007-editor/pages-mode.md "Layouts"): a wireframe page its device class's,
// each by its own categories, a page whose kind is not chosen yet none; and any layout by its id, for placing it.
import type { Element } from '@livesites/design';
import type { LayoutBox } from './page-layout-kit';
import type { PageLayoutId } from './page-layouts';
import { WIREFRAME_LAYOUTS, wireframeLayoutsFor } from './wireframe-layouts';
import type { PageKind, WireframeDeviceClass } from '@livesites/design';

type CatalogueLayout = {
  id: PageLayoutId;
  label: string;
  category: string;
  description: string;
  build: (box: LayoutBox) => Element[];
};

type LayoutCatalogue = {
  categories: readonly { id: string; label: string }[];
  layouts: readonly CatalogueLayout[];
};

const NONE: LayoutCatalogue = { categories: [], layouts: [] };

/** The layouts a page of this kind starts from; a wireframe page its device class's (every
 *  wireframe layout when no class is given). A page whose kind is not chosen yet has none. */
export function layoutCatalogueFor(
  kind: PageKind | null,
  deviceClass?: WireframeDeviceClass | null,
): LayoutCatalogue {
  if (kind === 'wireframe') return wireframeLayoutsFor(deviceClass);
  return NONE;
}

/** A layout by its id. */
export function pageLayoutById(id: PageLayoutId): CatalogueLayout {
  return WIREFRAME_LAYOUTS.find((l) => l.id === id)!;
}
