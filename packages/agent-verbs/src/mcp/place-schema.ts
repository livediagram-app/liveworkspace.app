// How every MCP tool that files something describes where (liveworkspace/docs/specs/021-mcp/mcp.md "Folders and
// moving"): one folder and one space, each by id or by words, read by ../places. Each app's create tool spreads
// `placeShape`; the one MCP's core tools, which are listed as plain JSON Schema, say the same words.

import { z } from 'zod';

export const FOLDER_WORDS = 'A folder to file it in: its name, path ("Clients/Acme") or id.';
export const SPACE_WORDS =
  'The space: a team’s name or id, or "personal" for the user’s own. Alone: its top.';

export const placeShape = {
  folder: z.string().optional().describe(FOLDER_WORDS),
  space: z.string().optional().describe(SPACE_WORDS),
};
