// Personal (docs/specs/030-site/site-templates.md "Categories"), in the gallery's order.
import type { SiteTemplate } from '../../site-template';
import { PERSONAL_SITE } from './personal';
import { JOURNAL_SITE } from './journal';
import { CV_SITE } from './cv';
import { LINKS_SITE } from './links';
import { MEMORIAL_SITE } from './memorial';

export const PERSONAL_SITES: readonly SiteTemplate[] = [
  PERSONAL_SITE,
  JOURNAL_SITE,
  CV_SITE,
  LINKS_SITE,
  MEMORIAL_SITE,
];
