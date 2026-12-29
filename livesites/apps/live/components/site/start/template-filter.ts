// What From a Template's list shows (docs/specs/004-interface-design/site-editor.md "Start a Site";
// docs/specs/030-site/site-templates.md "In Start a Site"): the templates narrowed by the chosen category and the words
// typed, in sections by category under All with nothing typed, and the category chips with what each would show.
// Pure, so each rule is tested alone.
import {
  SITE_TEMPLATE_CATEGORIES,
  siteTemplateCategoryId,
  type SiteTemplate,
} from '@livesites/templates/site';

/** The first chip: every category. */
export const ALL_TEMPLATES = 'all';

type Listed = Pick<SiteTemplate, 'id' | 'name' | 'label' | 'blurb' | 'category' | 'keywords'>;

export type TemplateSection<T extends Listed = Listed> = {
  /** The category's id, or null for one unnamed run of results (a search, or one category). */
  id: string | null;
  label: string | null;
  templates: readonly T[];
};

/** The words typed, lower case, split on spaces and punctuation: every word must match somewhere. */
function words(query: string): string[] {
  return query.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

/** Whether a word of the template's answers a word typed: it starts with it, or with it less a plural's "s" or "es",
 *  so "weddings" finds the wedding and "florists" the florist. */
function answersWord(own: string[], typed: string): boolean {
  const stems = [typed];
  if (typed.length > 3 && typed.endsWith('s')) stems.push(typed.slice(0, -1));
  if (typed.length > 4 && typed.endsWith('es')) stems.push(typed.slice(0, -2));
  return own.some((o) => stems.some((w) => o.startsWith(w)));
}

/** Whether a template answers every word typed: a word of its name, label, category, keywords or line starting with
 *  it, so "bake" finds the bakery and "wedding" the wedding, the photographer and the caterer. */
export function matchesTemplate(t: Listed, query: string): boolean {
  const asked = words(query);
  if (asked.length === 0) return true;
  const own = words([t.name, t.label, t.category, t.blurb, ...t.keywords].join(' '));
  return asked.every((w) => answersWord(own, w));
}

/** How closely a template answers the words: 0 when its label (what it is, "Wedding") or id answers them all, 1 when
 *  its name or category does, 2 when only its line or keywords do. A search lists the closest first. */
export function templateRank(t: Listed & { id: string }, query: string): number {
  const asked = words(query);
  const answers = (text: string) => {
    const own = words(text);
    return asked.every((w) => answersWord(own, w));
  };
  if (answers(`${t.label} ${t.id}`)) return 0;
  if (answers(`${t.name} ${t.category}`)) return 1;
  return 2;
}

const inCategory = (t: Listed, category: string) =>
  category === ALL_TEMPLATES || siteTemplateCategoryId(t.category) === category;

/** The templates shown, as sections: under All with nothing typed, one a category (an empty one left out);
 *  otherwise one unnamed run, the closest to the words first, else in the gallery's order. */
export function templateSections<T extends Listed>(
  templates: readonly T[],
  category: string,
  query: string,
): TemplateSection<T>[] {
  const shown = templates.filter((t) => inCategory(t, category) && matchesTemplate(t, query));
  if (category !== ALL_TEMPLATES || words(query).length > 0) {
    // Closest first (a stable sort keeps the gallery's order within a rank).
    const ranked = words(query).length
      ? [...shown].sort((a, b) => templateRank(a, query) - templateRank(b, query))
      : shown;
    return ranked.length ? [{ id: null, label: null, templates: ranked }] : [];
  }
  return SITE_TEMPLATE_CATEGORIES.map((c) => ({
    id: siteTemplateCategoryId(c),
    label: c,
    templates: shown.filter((t) => t.category === c),
  })).filter((s) => s.templates.length > 0);
}

/** The chips: All, then each category, with how many templates each would show for the words typed. A category none
 *  of them is in is left out, unless it is the one chosen. */
export function templateChips(
  templates: readonly Listed[],
  query: string,
  chosen: string,
): { id: string; label: string; count: number }[] {
  const matching = templates.filter((t) => matchesTemplate(t, query));
  return [
    { id: ALL_TEMPLATES, label: 'All', count: matching.length },
    ...SITE_TEMPLATE_CATEGORIES.map((c) => ({
      id: siteTemplateCategoryId(c),
      label: c,
      count: matching.filter((t) => t.category === c).length,
    })).filter((c) => c.count > 0 || c.id === chosen),
  ];
}
