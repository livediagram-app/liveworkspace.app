import type { HelpArt } from '@liveworkspace/help-site/site';
import {
  cardSubtitle,
  CONTACT_FORM_URL,
  pageMetadata,
  REPO_URL,
  SITE_NAME,
  SITE_URL,
} from '@livesites/ui';
import { CATEGORY_ART } from './components/category-art';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { SUPPORT_ARTICLE_FALLBACK, SUPPORT_ARTICLE_ICONS } from './lib/articleIcons';
import { FEATURE_CATEGORY_HEX, FEATURE_ENTITY_HEX } from './lib/featureColours';
import { FEATURE_CATEGORY_ICONS, FEATURE_ICONS } from './lib/featureIcons';
import { HOME } from './lib/home-sections';
import type { Edition } from '../types';

// The livesites edition of the one help centre (liveworkspace/docs/specs/017-help/help-centre.md "livesites"): what is
// livesites's alone, in cyan. Started from livedesign's, the edition livesites was forked with, less its logo, photo
// and 3D model art. The framework's `editions/index.ts` picks it when the build's scope is `livesites`.
const art: HelpArt = {
  featureHex: FEATURE_ENTITY_HEX,
  categoryHex: FEATURE_CATEGORY_HEX,
  featureIcons: FEATURE_ICONS,
  categoryIcons: FEATURE_CATEGORY_ICONS,
  featureFallback: FEATURE_ICONS['the-canvas'],
  supportIcons: SUPPORT_ARTICLE_ICONS,
  supportFallback: SUPPORT_ARTICLE_FALLBACK,
  categoryArt: CATEGORY_ART,
};

export const edition: Edition = {
  app: 'livesites',
  header: Header,
  footer: Footer,
  uiFacts: {
    siteName: SITE_NAME,
    siteUrl: SITE_URL,
    contactFormUrl: CONTACT_FORM_URL,
    pageMetadata,
    cardSubtitle,
  },
  art,
  homeLayout: HOME,
  heroLede:
    'Guides and answers for every part of livesites, from your first site to publishing it.',
  issuesUrl: `${REPO_URL}/issues`,
};

export default edition;

// The name the generated pick (current.generated.ts) exports, so a test can alias this file in its place.
export { edition as EDITION };
