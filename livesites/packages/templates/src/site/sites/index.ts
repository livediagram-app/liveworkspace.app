// The site templates Start a Site offers (docs/specs/030-site/section-library.md "Site templates"), in the gallery's order.
import type { SiteTemplate } from '../site-template';
import { BAKERY_SITE } from './bakery';
import { SAAS_SITE } from './saas';
import { ARCHITECT_SITE } from './architect';
import { EVENT_SITE } from './event';
import { JOURNAL_SITE } from './journal';
import { PERSONAL_SITE } from './personal';

export const SITE_TEMPLATES: readonly SiteTemplate[] = [
  BAKERY_SITE,
  SAAS_SITE,
  ARCHITECT_SITE,
  EVENT_SITE,
  JOURNAL_SITE,
  PERSONAL_SITE,
];

export function siteTemplate(id: string): SiteTemplate | undefined {
  return SITE_TEMPLATES.find((t) => t.id === id);
}

export { siteTemplateCreateHref } from '../link';
