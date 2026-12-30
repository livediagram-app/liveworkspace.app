// How Start a Site's search finds a template (docs/specs/004-interface-design/site-editor.md "Start a Site";
// docs/specs/030-site/site-templates.md "In Start a Site"): by the words typed, and how closely it answers them.
// Pure, so each rule is tested alone.
import type { SiteTemplate } from '@livesites/templates/site';

type Listed = Pick<SiteTemplate, 'id' | 'name' | 'label' | 'blurb' | 'category' | 'keywords'>;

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
