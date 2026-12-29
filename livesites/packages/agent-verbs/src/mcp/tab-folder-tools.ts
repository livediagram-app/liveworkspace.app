// read_design's tab folders (docs/specs/015-api/mcp-server.md §4.9f, docs/specs/006-design/tab-folders.md "Agents"):
// the reading half of the shared tool (@liveworkspace/agent-verbs/mcp/tab-folder-tools) in livesites's words. A site
// has one tab, so livesites has no change_tabs and no `folder` on a new tab; a fork-era tab's folder still reads.
import { createTabFolderTools } from '@liveworkspace/agent-verbs/mcp/tab-folder-tools';
import { AGENT_PRODUCT } from '../agent-product';

export const { listedTab } = createTabFolderTools(AGENT_PRODUCT, 'designId');

export { listedTabsOf } from '@liveworkspace/agent-verbs/tab-folders';
