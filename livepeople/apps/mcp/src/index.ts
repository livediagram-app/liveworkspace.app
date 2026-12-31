// livepeople's MCP (livepeople/docs/specs/015-api/mcp.md), as a package: liveworkspace's one MCP runs it in process and
// signs people in.
import { createMcpApp, type McpApp } from '@liveworkspace/mcp-kit/app';
import type { Env } from '@liveworkspace/mcp-kit/env';
import { LISTING } from './listing';
import { buildServer } from './server';

export type { Env };

const app: McpApp<Env> = createMcpApp<Env>({ buildServer, listing: LISTING });
export default app;
