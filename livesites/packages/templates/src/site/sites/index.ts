// The site templates Start a Site offers (docs/specs/030-site/site-templates.md), in the gallery's order: each
// category's in SITE_TEMPLATE_CATEGORIES order, each category's own list in its folder.
import type { SiteTemplate } from '../site-template';
import { FOOD_DRINK_SITES } from './food-drink';
import { LOCAL_SERVICES_SITES } from './local-services';
import { HEALTH_WELLNESS_SITES } from './health-wellness';
import { SHOPS_MAKERS_SITES } from './shops-makers';
import { CREATIVE_SITES } from './creative';
import { BUSINESS_SITES } from './business';
import { EVENTS_SITES } from './events';
import { COMMUNITY_SITES } from './community';
import { PROPERTY_TRAVEL_SITES } from './property-travel';
import { PERSONAL_SITES } from './personal';

export const SITE_TEMPLATES: readonly SiteTemplate[] = [
  ...FOOD_DRINK_SITES,
  ...LOCAL_SERVICES_SITES,
  ...HEALTH_WELLNESS_SITES,
  ...SHOPS_MAKERS_SITES,
  ...CREATIVE_SITES,
  ...BUSINESS_SITES,
  ...EVENTS_SITES,
  ...COMMUNITY_SITES,
  ...PROPERTY_TRAVEL_SITES,
  ...PERSONAL_SITES,
];

export function siteTemplate(id: string): SiteTemplate | undefined {
  return SITE_TEMPLATES.find((t) => t.id === id);
}

export { siteTemplateCreateHref } from '../link';
export { templateTheme, themeType } from './theme-kit';
