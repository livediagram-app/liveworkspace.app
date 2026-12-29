// Events (docs/specs/030-site/site-templates.md "Categories"), in the gallery's order.
import type { SiteTemplate } from '../../site-template';
import { EVENT_SITE } from './conference';
import { WEDDING_SITE } from './wedding';
import { WEDDING_VENUE_SITE } from './wedding-venue';
import { MEETUP_SITE } from './meetup';
import { FESTIVAL_SITE } from './festival';
import { PARTY_SITE } from './party';

export const EVENTS_SITES: readonly SiteTemplate[] = [
  EVENT_SITE,
  WEDDING_SITE,
  WEDDING_VENUE_SITE,
  MEETUP_SITE,
  FESTIVAL_SITE,
  PARTY_SITE,
];
