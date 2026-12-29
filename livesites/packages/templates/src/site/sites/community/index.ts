// Community (docs/specs/030-site/site-templates.md "Categories"), in the gallery's order.
import type { SiteTemplate } from '../../site-template';
import { CHARITY_SITE } from './charity';
import { CLUB_SITE } from './club';
import { CHURCH_SITE } from './church';
import { PTA_SITE } from './pta';
import { SPORTS_CLUB_SITE } from './sports-club';
import { NURSERY_SITE } from './nursery';
import { PARISH_COUNCIL_SITE } from './parish-council';

export const COMMUNITY_SITES: readonly SiteTemplate[] = [
  CHARITY_SITE,
  CLUB_SITE,
  CHURCH_SITE,
  PTA_SITE,
  SPORTS_CLUB_SITE,
  NURSERY_SITE,
  PARISH_COUNCIL_SITE,
];
