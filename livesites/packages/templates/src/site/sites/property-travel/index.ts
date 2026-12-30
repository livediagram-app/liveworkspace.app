// Property & Travel (docs/specs/030-site/site-templates.md "Categories"), in the gallery's order.
import type { SiteTemplate } from '../../site-template';
import { ESTATE_AGENT_SITE } from './estate-agent';
import { HOLIDAY_LET_SITE } from './holiday-let';
import { HOTEL_SITE } from './hotel';
import { TOUR_GUIDE_SITE } from './tour-guide';

export const PROPERTY_TRAVEL_SITES: readonly SiteTemplate[] = [
  HOLIDAY_LET_SITE,
  HOTEL_SITE,
  ESTATE_AGENT_SITE,
  TOUR_GUIDE_SITE,
];
