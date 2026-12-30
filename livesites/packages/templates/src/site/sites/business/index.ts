// Business (docs/specs/030-site/site-templates.md "Categories"), in the gallery's order.
import type { SiteTemplate } from '../../site-template';
import { ACCOUNTANT_SITE } from './accountant';
import { AGENCY_SITE } from './agency';
import { APP_SITE } from './app';
import { COACH_SITE } from './coach';
import { CONSULTANCY_SITE } from './consultancy';
import { LAW_FIRM_SITE } from './law-firm';
import { PRODUCT_LAUNCH_SITE } from './product-launch';
import { SAAS_SITE } from './saas';

export const BUSINESS_SITES: readonly SiteTemplate[] = [
  SAAS_SITE,
  CONSULTANCY_SITE,
  AGENCY_SITE,
  COACH_SITE,
  LAW_FIRM_SITE,
  ACCOUNTANT_SITE,
  APP_SITE,
  PRODUCT_LAUNCH_SITE,
];
