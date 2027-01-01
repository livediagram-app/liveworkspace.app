import type { CtaSurface } from '@livemanage/api-schema';
import { SearchInput } from '@liveworkspace/help-site/components/SearchInput';
import { createSiteHeader } from '@liveworkspace/ui/site-header';
import { SITE_ID } from '../site-facts';
import {
  Brand,
  ExplorerLink,
  ShareRail,
  SiteAccount,
  SiteSwitcher,
  StartBlankLink,
} from './site-chrome';

// livemanage's help header: every app's bar, from @liveworkspace/ui, with the help search in its centre and help's wide
// column. Its links count as the `Help` surface.
const SiteHeader = /* @__PURE__ */ createSiteHeader<CtaSurface, typeof SITE_ID>({
  siteId: SITE_ID,
  SiteSwitcher,
  Brand,
  ExplorerLink,
  StartBlankLink,
  ShareRail,
  SiteAccount,
});

export function Header() {
  return <SiteHeader ctaSurface="Help" center={<SearchInput />} shareRail={false} wide />;
}
