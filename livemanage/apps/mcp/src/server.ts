// livemanage's MCP server (livemanage/docs/specs/015-api/mcp.md). Every tool is defined once in @livemanage/agent-verbs, so this only registers them.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ToolCallback } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ZodRawShape } from 'zod';
import {
  AGENT_PRODUCT,
  apiRefusalOf,
  parseFileUrl,
  SERVER_INSTRUCTIONS,
  TOOLS,
  type Tool,
} from '@livemanage/agent-verbs';
import { AGENT_HEADER, CLIENT_HEADER, errorTypeToken, pascalToken } from '@livemanage/api-schema';
import type { Env } from '@liveworkspace/mcp-kit/env';
import { createItemLinks } from '@liveworkspace/mcp-kit/item-link';
import { serverIdentity } from '@liveworkspace/mcp-kit/listing';
import { createProductApi } from '@liveworkspace/mcp-kit/product-api';
import { registerShowMyPrompt } from '@liveworkspace/mcp-kit/prompts';
import {
  answerFixable,
  isErrorResult,
  requireToken,
  textResult,
  toolAnnotations,
} from '@liveworkspace/mcp-kit/tool-result';
import { runInTool } from '@liveworkspace/mcp-kit/tool-scope';
import { refuseUnknownKeys } from '@liveworkspace/mcp-kit/unknown-keys';
import { LISTING } from './listing';

const { apiJson, clientFor, postTelemetry } = createProductApi({
  product: 'livemanage',
  agentHeaders: { client: CLIENT_HEADER, agent: AGENT_HEADER },
  errorTypeToken,
});

const hostOf = (env: Env) => env.CONSENT_BASE_URL ?? 'https://www.livemanage.app';

// A person named by their share link, opened as the editor opens it: at the link's level, for the caller alone.
const withItemLink = createItemLinks({
  product: AGENT_PRODUCT,
  idKey: 'personId',
  hostOf,
  parseUrl: parseFileUrl,
  apiJson,
});

function register(server: McpServer, env: Env, { tool, run }: Tool): void {
  const name = tool.mcp.tool;
  const label = pascalToken(name);
  const answer: ToolCallback<ZodRawShape> = (args, extra) =>
    runInTool(label, async () => {
      const result = await answerFixable(async () => {
        const ctx = {
          api: clientFor(env, requireToken(extra)),
          now: Date.now,
          newId: () => crypto.randomUUID(),
          host: hostOf(env),
        };
        return withItemLink(env, [args, extra], async (input) =>
          textResult(await run(ctx, input as Record<string, unknown>)),
        );
      }, apiRefusalOf);
      // Only the tool's name is counted, and only once it has worked.
      if (!isErrorResult(result)) postTelemetry(env, 'Mcp', 'Used', label);
      return result as ReturnType<typeof textResult>;
    });
  server.registerTool(
    name,
    {
      title: tool.mcp.title,
      description: tool.description,
      inputSchema: tool.mcpShapes.input,
      outputSchema: tool.mcpShapes.output,
      annotations: toolAnnotations(tool),
    },
    answer,
  );
}

export function buildServer(env: Env): McpServer {
  const server = new McpServer(serverIdentity(LISTING), { instructions: SERVER_INSTRUCTIONS });
  for (const tool of TOOLS) register(server, env, tool);
  refuseUnknownKeys(server);
  registerShowMyPrompt(server, {
    product: 'livemanage',
    record: 'person',
    shown: { one: 'person', many: 'people' },
    called: 'person',
    purpose: 'and tell me when we last caught up, what is still to do, and the link',
  });
  return server;
}
