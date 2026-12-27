import { drawnCountWithForm } from '@liveworkspace/model-core/drawn-count';

export { drawnCountOfData } from '@liveworkspace/model-core/drawn-count';

type Pictured = { photos?: unknown; models?: unknown };

const listed = (byPage: unknown, list: string): number =>
  byPage !== null && typeof byPage === 'object'
    ? Object.values(byPage).filter((page: unknown) => {
        const items = (page as Record<string, unknown> | null)?.[list];
        return Array.isArray(items) && items.length > 0;
      }).length
    : 0;

/** The tab's photos with a layer and models with a part (docs/specs/031-photo/photo-store.md, 032-model/
 *  model-pages.md): kept beside its elements, so a tab can hold nothing else. */
export function pagePicturesCount(tab: Pictured): number {
  return listed(tab.photos, 'layers') + listed(tab.models, 'parts');
}

/** What a tab has to draw: its elements, its form, and its photos and models. */
export function drawnCount(tab: { elements?: unknown; form?: unknown } & Pictured): number {
  return drawnCountWithForm(tab) + pagePicturesCount(tab);
}
