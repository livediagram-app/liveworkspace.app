// Shops & Makers (docs/specs/030-site/site-templates.md "Categories"), in the gallery's order.
import type { SiteTemplate } from '../../site-template';
import { BOOKSHOP_SITE } from './bookshop';
import { CERAMICS_SITE } from './ceramics';
import { FLORIST_SITE } from './florist';
import { JEWELLER_SITE } from './jeweller';
import { BOUTIQUE_SITE } from './boutique';

export const SHOPS_MAKERS_SITES: readonly SiteTemplate[] = [
  CERAMICS_SITE,
  FLORIST_SITE,
  BOOKSHOP_SITE,
  JEWELLER_SITE,
  BOUTIQUE_SITE,
];
