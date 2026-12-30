// Health & Wellness (docs/specs/030-site/site-templates.md "Categories"), in the gallery's order.
import type { SiteTemplate } from '../../site-template';
import { NUTRITIONIST_SITE } from './nutritionist';
import { PERSONAL_TRAINER_SITE } from './personal-trainer';
import { PHYSIO_SITE } from './physio';
import { THERAPIST_SITE } from './therapist';
import { YOGA_SITE } from './yoga';

export const HEALTH_WELLNESS_SITES: readonly SiteTemplate[] = [
  THERAPIST_SITE,
  PHYSIO_SITE,
  NUTRITIONIST_SITE,
  YOGA_SITE,
  PERSONAL_TRAINER_SITE,
];
