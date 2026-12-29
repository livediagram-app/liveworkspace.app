// Creative (docs/specs/030-site/site-templates.md "Categories"), in the gallery's order.
import type { SiteTemplate } from '../../site-template';
import { ARCHITECT_SITE } from './architect';
import { PHOTOGRAPHER_SITE } from './photographer';
import { DESIGNER_SITE } from './designer';
import { ILLUSTRATOR_SITE } from './illustrator';
import { BAND_SITE } from './band';
import { AUTHOR_SITE } from './author';
import { FILM_MAKER_SITE } from './film-maker';
import { PODCAST_SITE } from './podcast';

export const CREATIVE_SITES: readonly SiteTemplate[] = [
  ARCHITECT_SITE,
  PHOTOGRAPHER_SITE,
  DESIGNER_SITE,
  ILLUSTRATOR_SITE,
  BAND_SITE,
  AUTHOR_SITE,
  FILM_MAKER_SITE,
  PODCAST_SITE,
];
