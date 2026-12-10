// set_ai_editing (docs/specs/030-knowledgebase/ai-editing.md "Who sets it", Work Tracker 1657): one PUT of the
// knowledgebase's settings, as the caller's person. The api decides whether this connection may (an Editor's full
// token) and records the change in History, naming the agent from the client header knowledgeApi sends; a refusal
// answers in the api's own words (tool-annotations.ts).
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { KnowledgeSettingsResponse } from '@liveknowledge/api-schema';
import { jsonBody, knowledgePath } from '@liveknowledge/agent-verbs';
import { aiEditingAnswer, aiEditingWriteOf, mcpSetAiEditing } from '@liveknowledge/agent-verbs/mcp';
import type { Env } from '@liveworkspace/mcp-kit/env';
import { knowledgeApi } from './knowledge-client';
import { registerTool } from './tool-annotations';
import { textResult } from './tool-helpers';

export function registerAiEditingTool(server: McpServer, env: Env): void {
  registerTool(server, env, mcpSetAiEditing, async (args, extra) => {
    const api = await knowledgeApi(server, env, extra);
    const answer = await api.json<KnowledgeSettingsResponse>(
      knowledgePath(args.documentId, 'knowledge-settings'),
      jsonBody('PUT', aiEditingWriteOf(args)),
    );
    return textResult(aiEditingAnswer(args.documentId, answer));
  });
}
