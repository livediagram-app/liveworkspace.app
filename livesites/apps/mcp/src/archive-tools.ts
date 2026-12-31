// Archived for agents (docs/specs/015-api/mcp-server.md "Archived"; liveworkspace/docs/specs/004-index/one-explorer-contracts.md
// "Archived"): archive_site puts a site in its space's Archive, and unarchive_site brings it back, through the api's
// POST /api/sites/:id/archive and /unarchive. A refusal (not theirs to edit, in the Trash, no such site) answers in
// words, as every api refusal does (registerTool, apiRefusalOf); find_sites with archived true lists them.
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { Env } from '@liveworkspace/mcp-kit/env';
import { mcpArchiveSite, mcpUnarchiveSite } from '@livesites/agent-verbs/mcp';
import { apiJson } from './api';
import { registerTool } from './tool-annotations';
import { deepLink, requireToken, textResult } from './tool-helpers';

type Moved = { site: { id: string; name?: string | null; teamId?: string | null } };

const door = (id: string, to: 'archive' | 'unarchive') => `/sites/${encodeURIComponent(id)}/${to}`;

export function registerArchiveTools(server: McpServer, env: Env): void {
  registerTool(server, env, mcpArchiveSite, async (args, extra) => {
    const token = requireToken(extra);
    const { site: siteItem } = await apiJson<Moved>(env, token, door(args.siteId, 'archive'), {
      method: 'POST',
    });
    return textResult({ archived: 'site', id: siteItem.id, name: siteItem.name ?? null });
  });

  registerTool(server, env, mcpUnarchiveSite, async (args, extra) => {
    const token = requireToken(extra);
    const { site: siteItem } = await apiJson<Moved>(env, token, door(args.siteId, 'unarchive'), {
      method: 'POST',
      body: JSON.stringify({ folderId: args.folderId ?? null, teamId: args.teamId ?? null }),
    });
    return textResult({
      unarchived: 'site',
      id: siteItem.id,
      name: siteItem.name ?? null,
      library: siteItem.teamId ? await teamName(env, token, siteItem.teamId) : 'personal',
      url: deepLink(env, siteItem.id),
    });
  });
}

// The team's name for `library`, as find_sites names it; its id when the teams list is unavailable.
async function teamName(env: Env, token: string, teamId: string): Promise<string> {
  try {
    const { teams } = await apiJson<{ teams: { id: string; name: string }[] }>(
      env,
      token,
      '/teams',
    );
    return teams.find((t) => t.id === teamId)?.name ?? teamId;
  } catch {
    return teamId;
  }
}
