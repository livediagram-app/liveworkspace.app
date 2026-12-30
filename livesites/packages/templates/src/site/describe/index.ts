// Describing with AI (docs/specs/030-site/site-ai.md): the requests the api sends a model for Describe a New One,
// Start a Site's Describe It and Add Page's Build with AI, and how their replies are read.
// Pure; the call is the api's `POST /api/site-ai`.
export {
  DESCRIBE_MAX_CHARS as SECTION_DESCRIBE_MAX,
  describePrompt,
  parseDescribed,
  type DescribedSection,
} from './describe-section';
export {
  DESCRIBE_MAX_CHARS as SITE_DESCRIBE_MAX,
  describeSiteMessage,
  describeSiteSystem,
  parseDescribedSite,
  siteFromDescription,
  type DescribedSite,
} from './describe-site';
export {
  PAGE_BRIEF_MAX,
  PRICE_PLACEHOLDER,
  describePageMessage,
  describePageSystem,
  pageBrief,
  pageSections,
  parseDescribedPage,
  siteHasTeam,
  type DescribedPageBuild,
} from './describe-page';
