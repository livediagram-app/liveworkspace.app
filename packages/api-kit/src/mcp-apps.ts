// The apps liveworkspace's one MCP serves (liveworkspace/docs/specs/021-mcp/mcp.md "Sign-in and per-app consent"), in
// the order the approval page lists them. One list for both sides: the MCP Worker (liveworkspace/apps/mcp/src/apps.ts)
// has an entry for each, and the approval page offers each, whatever other lists an app is held out of. livehuddle has
// no MCP, so it is not here.
export const MCP_APPS = [
  'livediagram',
  'livedocuments',
  'liveplanner',
  'livedesign',
  'liveknowledge',
  'livesites',
  'livepeople',
] as const;

export type McpApp = (typeof MCP_APPS)[number];
