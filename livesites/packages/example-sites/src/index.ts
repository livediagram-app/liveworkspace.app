// The example sites the landing page shows (docs/specs/019-marketing/marketing-site.md "Example sites"): three site
// documents, each at its own free address, which the host answers from files shipped with its deploy
// (docs/specs/040-publishing/hosting.md "Example sites").
import type { ExampleSiteName } from '@livesites/api-schema/publish';
import type { Site } from '@livesites/design/site';
import { ARCHITECT_PICTURES } from './pictures/architects';
import { BAKERY_PICTURES } from './pictures/bakery';
import { SOFTWARE_PICTURES } from './pictures/software';
import { ARCHITECTS_SITE } from './sites/architects';
import { BAKERY_SITE } from './sites/bakery';
import { SOFTWARE_SITE } from './sites/software';
import type { Drawing } from './svg';

export type ExampleSiteDoc = { site: Site; pictures: Readonly<Record<string, Drawing>> };

export const EXAMPLE_SITE_DOCS: Readonly<Record<ExampleSiteName, ExampleSiteDoc>> = {
  harbourandhearth: { site: BAKERY_SITE, pictures: BAKERY_PICTURES },
  northwind: { site: SOFTWARE_SITE, pictures: SOFTWARE_PICTURES },
  okaforlowe: { site: ARCHITECTS_SITE, pictures: ARCHITECT_PICTURES },
};
