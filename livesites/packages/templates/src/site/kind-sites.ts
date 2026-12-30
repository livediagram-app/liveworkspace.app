// The fork's template kinds as sites (docs/specs/030-site/section-library.md "The fork's template kinds"): a kind
// that arrives from outside (an old link, an agent, the CLI, an automation, a kit, Connect File) makes the closest
// site template, or the Blank Site, never a wireframe tab.
import type { Site } from '@livesites/design/site';
import { templateKindOf, type TemplateKind } from '../templates';
import { blankSite, buildSiteFromTemplate, type SiteTemplate } from './site-template';
import { siteTemplate } from './sites';

// Every kind's site: a site template's id, or null for the Blank Site. A Record, so a new kind can't land without one.
const KIND_SITES: Readonly<Record<TemplateKind, string | null>> = {
  blank: null,
  'blank-wireframe-browser': null,
  'blank-wireframe-laptop': null,
  'blank-wireframe-tablet': null,
  'blank-wireframe-phone': null,
  'wireframe-website': 'saas',
  'wireframe-launch-site': 'saas',
  'wireframe-company-site': 'saas',
  'wireframe-online-store': 'bakery',
  'wireframe-portfolio': 'architect',
  'wireframe-event-site': 'event',
  'wireframe-blog': 'journal',
};

/** Each of the fork's kinds with the listed id it stands for: a site template's, or the Blank Site's (`blank`). */
export const siteKindAliases = (): readonly (readonly [TemplateKind, string])[] =>
  (Object.entries(KIND_SITES) as [TemplateKind, string | null][]).map(([kind, id]) => [
    kind,
    id ?? 'blank',
  ]);

/** What a template id starts: a site template's site, or the Blank Site. */
export type SiteStart = { template: SiteTemplate } | { blank: true };

/** The site a template id makes: a site template's own id, else a template kind's (a retired one's included), else
 *  null for an id that is neither. */
export function siteStartOf(value: unknown): SiteStart | null {
  if (typeof value !== 'string') return null;
  const own = siteTemplate(value);
  if (own) return { template: own };
  const kind = templateKindOf(value);
  if (!kind) return null;
  const id = KIND_SITES[kind];
  const t = id ? siteTemplate(id) : undefined;
  return t ? { template: t } : { blank: true };
}

/** The site a start builds: the template's, every id fresh, or the Blank Site named `name`. */
export function siteOfStart(start: SiteStart, name: string): Site {
  return 'template' in start ? buildSiteFromTemplate(start.template) : blankSite(name);
}

/** The name a start's site goes by: the template's site's, else the one given. */
export const siteStartName = (start: SiteStart, name: string): string =>
  'template' in start ? start.template.name : name;
