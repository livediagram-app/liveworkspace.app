// The sweep of the caller's sites the MCP's find_sites and the CLI's addressing share
// (@liveworkspace/agent-verbs/find), bound to this product's summaries and folders.
import type { SiteSummary, Folder } from '@livesites/api-schema';
import {
  createFind,
  type FoundFile,
  type Libraries as SharedLibraries,
} from '@liveworkspace/agent-verbs/find';
import { AGENT_PRODUCT } from './agent-product';

// Every library the caller reaches, with its folders: the personal one, then each joined team's.
export type Libraries = SharedLibraries<'sites', SiteSummary, Folder>;

export type FoundSite = FoundFile;

export const {
  fetchTeamLibraries,
  readLibraries,
  matchFiles: matchSites,
  searchFiles: searchSites,
  sharedFiles: sharedSites,
  listAllFiles: listAllSites,
} = createFind<SiteSummary, Folder, 'sites'>(AGENT_PRODUCT);
