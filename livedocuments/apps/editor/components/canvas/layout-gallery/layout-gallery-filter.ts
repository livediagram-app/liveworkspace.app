// What the layout gallery shows (docs/specs/007-editor/pages-mode.md "The layout gallery"): the chosen category's
// layouts, or a search's matches across every category in a section each; the category it opens on, by the page's
// place among its tab's pages; each category's count; and the layout Surprise Me lands on. Pure, so each rule is
// tested alone.
import type { PageLayoutId } from '@livedocuments/templates';

export type GalleryLayout = {
  id: PageLayoutId;
  label: string;
  description: string;
  category: string;
};

type GalleryCategory = { id: string; label: string };

type GallerySection = {
  // The category's id, or null for the chosen category's one unnamed run.
  id: string | null;
  label: string | null;
  layouts: readonly GalleryLayout[];
};

/** The words typed, lower case and split on spaces: every word must match somewhere. */
function words(query: string): string[] {
  return query.toLowerCase().split(/\s+/).filter(Boolean);
}

/** Whether a layout answers every word typed, in its name, its description or its category. */
export function matchesQuery(layout: GalleryLayout, categoryLabel: string, query: string): boolean {
  const hay = `${layout.label} ${layout.description} ${categoryLabel}`.toLowerCase();
  return words(query).every((w) => hay.includes(w));
}

/** The layouts the gallery shows, as sections: with nothing typed, the chosen category's layouts in one unnamed run;
 *  with words typed, the matches across every category, one named section a category in the catalogue's order (a
 *  category with none left out). */
export function gallerySections(
  layouts: readonly GalleryLayout[],
  categories: readonly GalleryCategory[],
  category: string,
  query: string,
): GallerySection[] {
  if (words(query).length === 0) {
    const shown = layouts.filter((l) => l.category === category);
    return shown.length ? [{ id: null, label: null, layouts: shown }] : [];
  }
  return categories
    .map((c) => ({
      id: c.id,
      label: c.label,
      layouts: layouts.filter((l) => l.category === c.id && matchesQuery(l, c.label, query)),
    }))
    .filter((s) => s.layouts.length > 0);
}

/** Each category the side list offers, with how many layouts it holds; an empty one left out. */
export function categoryCounts(
  layouts: readonly GalleryLayout[],
  categories: readonly GalleryCategory[],
): { id: string; label: string; count: number }[] {
  return categories
    .map((c) => ({ ...c, count: layouts.filter((l) => l.category === c.id).length }))
    .filter((c) => c.count > 0);
}

/** The category the gallery opens on, by the page's place (`at`, from 0) among its tab's `count` pages, the first rule
 *  that matches winning: the first page Intro, the last (of two or more) Closing, the second Agenda, any other
 *  Content. A rule whose category is not `offered` falls to Content, then the first offered. */
export function startingCategory(at: number, count: number, offered: readonly string[]): string {
  const wanted = at <= 0 ? 'intro' : at >= count - 1 ? 'closing' : at === 1 ? 'agenda' : 'content';
  for (const id of [wanted, 'content']) if (offered.includes(id)) return id;
  return offered[0] ?? wanted;
}

/** Surprise Me: one of the layouts shown, never the one it landed on last while there is another
 *  to land on. `random` is in [0, 1). Null when nothing is shown. */
export function surprisePick(
  shown: readonly GalleryLayout[],
  last: PageLayoutId | null,
  random: number,
): PageLayoutId | null {
  const pool = shown.length > 1 ? shown.filter((l) => l.id !== last) : shown;
  if (pool.length === 0) return null;
  return pool[Math.min(pool.length - 1, Math.floor(random * pool.length))]!.id;
}
