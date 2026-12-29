// The index's grant on a site (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Grants"): a ten-minute token naming
// the site, the level and the tab, which the api and the site's room check offline. The shared holder
// (`@liveworkspace/index-client/browser` createItemGrants) asks for it while the site's code loads, keeps it until
// a minute before it lapses, and apiFetch sends it with every request about the site as `X-Index-Grant`. The
// boot script (app/pre-hydration-scripts.ts SITE_GRANT_BOOT_SCRIPT) leaves an early one on `window.__ldesGrant`.
import { createItemGrants } from '@liveworkspace/index-client/browser';
import { indexClient } from '@liveworkspace/workbench/lib/index-client';

const grants = createItemGrants({
  client: () => indexClient,
  bootGlobal: '__ldesGrant',
  itemsSegment: 'sites',
  // A walkthrough names its item in the query (liveworkspace/docs/specs/006-media/walkthroughs.md "The routes").
  queryItems: [{ segment: 'walkthroughs', param: 'd' }],
});

export const seedSiteGrant = grants.seed;
export const siteGrant = grants.grant;
export const heldSiteGrant = grants.held;
export const siteGrantRefusal = grants.refusal;
export const siteGrantRefusalDomains = grants.refusalDomains;
/** The link to ask for the password through when the site, reopened with no code, needs one, or null. */
export const sitePasswordLink = grants.passwordLink;
export const keepSiteGrantFresh = grants.keepFresh;
export const withSiteGrant = grants.withGrant;
