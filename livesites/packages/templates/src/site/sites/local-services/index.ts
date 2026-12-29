// Local Services (docs/specs/030-site/site-templates.md "Categories"), in the gallery's order.
import type { SiteTemplate } from '../../site-template';
import { BARBER_SITE } from './barber';
import { BUILDER_SITE } from './builder';
import { CLEANING_SITE } from './cleaning';
import { DENTIST_SITE } from './dentist';
import { DRIVING_SCHOOL_SITE } from './driving-school';
import { GARAGE_SITE } from './garage';
import { PLUMBER_SITE } from './plumber';
import { SALON_SITE } from './salon';
import { TUTOR_SITE } from './tutor';
import { VET_SITE } from './vet';

export const LOCAL_SERVICES_SITES: readonly SiteTemplate[] = [
  PLUMBER_SITE,
  BUILDER_SITE,
  GARAGE_SITE,
  CLEANING_SITE,
  SALON_SITE,
  BARBER_SITE,
  DENTIST_SITE,
  VET_SITE,
  TUTOR_SITE,
  DRIVING_SCHOOL_SITE,
];
