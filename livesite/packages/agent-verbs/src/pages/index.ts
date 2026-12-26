// Agents' Pages verbs (docs/specs/024-agents/pages-for-agents.md), shared by the MCP tools
// and the CLI.
export {
  changePages,
  pagesTabOf,
  sendPageChanges,
  type PagesDone,
  type PagesRefused,
} from './pages-calls';
export {
  styleTabs,
  type StyleAsked,
  type StyleDone,
  type StyleRefused,
  type Styled,
} from './style-tabs';
