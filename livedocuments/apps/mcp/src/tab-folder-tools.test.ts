// change_tabs and add_tab's `folder` (docs/specs/006-document/tab-folders.md "Agents"): the suite every product's MCP
// runs, over this one's tools.
import { describeTabFolderTools } from '@liveworkspace/mcp-kit/testing/tab-folder-tools-suite';
import { fileAddedTab, registerTabFolderTools } from './tab-folder-tools';

describeTabFolderTools({
  noun: 'document',
  word: 'document',
  registerTabFolderTools,
  fileAddedTab,
});
