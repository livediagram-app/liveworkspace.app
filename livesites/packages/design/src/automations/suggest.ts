// Which templates a site sees first (docs/specs/013-workspace/automations.md "Which come first"): three for the kind of
// site it is, one that is on already giving its place to the next in its group. Pure: the gallery and the places that
// offer a template (the Publish panel, the dashboard) read it.
import { SITE_TEMPLATES } from './templates';

/** A kind of site, as the site templates' categories name it (`siteTemplateCategoryId`). */
export type SiteKind =
  | 'food-drink'
  | 'local-services'
  | 'health-wellness'
  | 'shops-makers'
  | 'creative'
  | 'business'
  | 'events'
  | 'community'
  | 'property-travel'
  | 'personal';

type Three = readonly [string, string, string];

export const FIRST_FOR: Readonly<Record<SiteKind, Three>> = {
  'food-drink': ['holidays', 'enquiry-email', 'update-from-plan'],
  'local-services': ['enquiry-email', 'enquiry-card', 'enquiry-follow'],
  'health-wellness': ['holidays', 'enquiry-email', 'enquiry-follow'],
  'shops-makers': ['sale', 'holidays', 'update-from-plan'],
  creative: ['enquiry-email', 'publish-approved', 'feedback-slack'],
  business: ['publish-approved', 'republish-content', 'enquiry-person'],
  events: ['event-finished', 'enquiry-email', 'share-news'],
  community: ['event-finished', 'share-news', 'welcome-editors'],
  'property-travel': ['enquiry-follow', 'summer-hours', 'enquiry-email'],
  personal: ['enquiry-email', 'changes-waiting', 'still-current'],
};
/** A site made from no template. */
export const FIRST_FOR_ANY: Three = ['tell-me-live', 'publish-friday', 'enquiry-email'];

export const SUGGESTED_MAX = 3;

const GROUP_OF = new Map(SITE_TEMPLATES.map((t) => [t.id, t.category]));

export const firstFor = (kind: string | null): Three =>
  (kind !== null && FIRST_FOR[kind as SiteKind]) || FIRST_FOR_ANY;

/** The templates to show first, at most three. `on`: those on already. `offered`: whether one may be shown at all
 *  (AI is off, and it uses AI). `form`: the site has a Contact form, without which Email Me Each Enquiry is passed by. */
export function suggestedFor(
  kind: string | null,
  site: {
    on: ReadonlySet<string>;
    form: boolean;
    offered?: (id: string) => boolean;
  },
): string[] {
  const free = (id: string): boolean =>
    !site.on.has(id) && (site.offered?.(id) ?? true) && (site.form || id !== 'enquiry-email');
  const out: string[] = [];
  const first = firstFor(kind);
  const ids = SITE_TEMPLATES.map((t) => t.id);
  for (const id of first) {
    const group = GROUP_OF.get(id);
    const pick = [
      id,
      ...ids.filter((x) => GROUP_OF.get(x) === group),
      ...ids,
      // What is this site's anyway is never taken by another's place.
    ].find((x) => free(x) && !out.includes(x) && (x === id || !first.includes(x)));
    if (pick) out.push(pick);
  }
  return out;
}
