import type { CtaSurface } from '@livemanage/api-schema';
import { createSiteHeader } from '@liveworkspace/ui/site-header';
import { BrandWithBeta } from '@livemanage/ui';
import { ExplorerLink } from './ExplorerLink';
import { ShareRail } from './ShareRail';
import { SiteAccount } from './SiteAccount';
import { SITE_ID } from '@livemanage/ui/site';
import { SiteSwitcher } from './SiteSwitcher';
import { StartBlankLink } from './StartBlankLink';

export const SiteHeader = /* @__PURE__ */ createSiteHeader<CtaSurface, typeof SITE_ID>({
  siteId: SITE_ID,
  SiteSwitcher,
  Brand: BrandWithBeta,
  ExplorerLink,
  StartBlankLink,
  ShareRail,
  SiteAccount,
});
