// Food & Drink (docs/specs/030-site/site-templates.md "Categories"), in the gallery's order.
import type { SiteTemplate } from '../../site-template';
import { BAKERY_SITE } from './bakery';
import { CATERING_SITE } from './catering';
import { COCKTAIL_BAR_SITE } from './cocktail-bar';
import { FOOD_TRUCK_SITE } from './food-truck';
import { PUB_SITE } from './pub';
import { RESTAURANT_SITE } from './restaurant';

export const FOOD_DRINK_SITES: readonly SiteTemplate[] = [
  BAKERY_SITE,
  RESTAURANT_SITE,
  PUB_SITE,
  COCKTAIL_BAR_SITE,
  FOOD_TRUCK_SITE,
  CATERING_SITE,
];
