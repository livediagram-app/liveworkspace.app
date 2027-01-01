// Agents' Pages verbs (docs/specs/024-agents/pages-for-agents.md), shared by the MCP tools
// and the CLI.
export {
  changePages,
  pagesTabOf,
  readArticle,
  withArticlePictures,
  writeArticle,
  type PagesDone,
  type PagesRefused,
} from './pages-calls';
export { SAVED_DESIGNS_PATH, savedDesigns, whoseDesign, withSavedDesigns } from './saved-designs';
export { NO_LOOK, styleTabs, type TabLook, type TabsRestyled } from './style-tabs';
