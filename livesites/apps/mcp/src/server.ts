// Build the MCP server for one request (stateless): the schema resource + the
// four tools, closing over the worker env for api calls. The caller's Bearer
// token arrives per-request via the transport's authInfo and is read inside
// each tool, so a fresh server per request carries no cross-request state.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { Env } from '@liveworkspace/mcp-kit/env';
import { serverIdentity } from '@liveworkspace/mcp-kit/listing';
import { refuseUnknownKeys } from '@liveworkspace/mcp-kit/unknown-keys';
import {
  elementSchemaDoc,
  SCHEMA_RESOURCE_URI,
  SERVER_INSTRUCTIONS,
} from '@livesites/agent-verbs/mcp';
import { LISTING } from './listing';
import { refuseRetiredTools } from './retired-tools';
import { registerTools } from './tools';
import { registerViewPage } from './view-tab';
import { registerShowMyPrompt } from '@liveworkspace/mcp-kit/prompts';

export function buildServer(env: Env): McpServer {
  const server = new McpServer(serverIdentity(LISTING), { instructions: SERVER_INSTRUCTIONS });

  server.registerResource(
    'element-schema',
    SCHEMA_RESOURCE_URI,
    {
      title: 'livesites element schema',
      description:
        'Element types, shape vocabulary, anchors, and the rules for well-formed pages ' +
        'of a site at Desktop, Tablet and Phone. Read before create_design / update_design.',
      mimeType: 'text/markdown',
    },
    async (uri) => ({
      contents: [{ uri: uri.href, mimeType: 'text/markdown', text: elementSchemaDoc() }],
    }),
  );

  // The interactive view's page (docs/specs/015-api/mcp-server.md "Interactive view (MCP Apps)").
  registerViewPage(server, env);
  registerTools(server, env);
  // A key a tool does not take is refused, never dropped (docs/specs/015-api/mcp-server.md "Unknown arguments refused").
  refuseUnknownKeys(server);
  // A tab tool a site no longer has, or a tab argument a tool no longer takes, is refused in words (§4.3a).
  refuseRetiredTools(server);
  // The one prompt (docs/specs/015-api/mcp-server.md §4.10): show_my_design.
  registerShowMyPrompt(server, {
    product: 'livesites',
    record: 'design',
    shown: { one: 'site', many: 'sites' },
    called: 'site',
  });
  return server;
}
