// Agents' site calls (docs/specs/024-agents/site-for-agents.md), shared by the MCP tools and the CLI.
export {
  changeSite,
  changeSiteTab,
  publishSite,
  readSite,
  siteTabIdOf,
  siteViewOf,
  tabSiteView,
  type SiteChangeInput,
  type SiteDone,
  type SitePublished,
  type SiteRead,
} from './site-calls';
export { refusedBy, type SiteRefused } from './refused-by';
export {
  styleTabs,
  type StyleAsked,
  type StyleDone,
  type StyleRefused,
  type Styled,
} from './style-tabs';
