// archive_site and unarchive_site, and find_sites' `archived` (docs/specs/015-api/mcp-server.md
// "Archived"): the shared Archived tools (@liveworkspace/agent-verbs/mcp/archive-tools) in this product's words.
import { createArchiveTools } from '@liveworkspace/agent-verbs/mcp/archive-tools';
import { AGENT_PRODUCT } from '../agent-product';

export const {
  archive: mcpArchiveSite,
  unarchive: mcpUnarchiveSite,
  findArchived,
  findArchivedIn,
  findShared,
  foundShared,
  foundArchived,
} = createArchiveTools(AGENT_PRODUCT, 'siteId');

// Their outputs by name, as the other tools' are (output-schema.ts).
export const archiveSiteOutput = mcpArchiveSite.mcpShapes.output;
export const unarchiveSiteOutput = mcpUnarchiveSite.mcpShapes.output;
