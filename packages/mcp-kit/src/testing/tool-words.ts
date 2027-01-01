// What each suite over a product's tools is handed: how the product registers them, and the words they are named with.
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { Env } from '../env';

export type ToolSuiteFacts = {
  registerTools: (server: McpServer, env: Env) => void;
  // The api's name for one of the product's items, and for its collection: `archive_<noun>`, `find_<collection>`, and
  // `<noun>Id` as an argument.
  noun: string;
  collection: string;
};
