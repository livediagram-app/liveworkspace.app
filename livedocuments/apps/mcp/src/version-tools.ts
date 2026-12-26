// Version history for agents (docs/specs/015-api/mcp-server.md §4.9e; docs/specs/006-document/version-history.md
// "MCP"): list_versions and restore_version over the api's GET .../tabs/:tabId/versions and POST
// .../versions/:versionId/restore, with exactly their authority. A missing version points at list_versions; a held
// element and a busy tab answer in the route's words, as update_document's do.
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { Env } from '@liveworkspace/mcp-kit/env';
import type {
  DocumentResponse,
  VersionListResponse,
  VersionRestoreResponse,
} from '@livedocuments/api-schema';
import { mcpListVersions, mcpRestoreVersion } from '@livedocuments/agent-verbs/mcp';
import { callOnTabNamed, defaultTabOf, tabIdNamed } from '@liveworkspace/mcp-kit/tab-named';
import { ApiError, apiJson } from './api';
import { changesetErrorText } from './changeset-client';
import { registerTool } from './tool-annotations';
import { deepLink, errorResult, requireToken, textResult, ToolInputError } from './tool-helpers';

const tabPath = (documentId: string, tabId: string) =>
  `/documents/${encodeURIComponent(documentId)}/tabs/${encodeURIComponent(tabId)}/versions`;

export function registerVersionTools(server: McpServer, env: Env): void {
  registerTool(server, env, mcpListVersions, async (args, extra) => {
    const token = requireToken(extra);
    const { document } = await apiJson<DocumentResponse>(
      env,
      token,
      `/documents/${encodeURIComponent(args.documentId)}`,
    );
    const tabs = document.tabs
      .filter((t) => !t.outOfScope)
      .sort((a, b) => a.orderIndex - b.orderIndex);
    // A tab by its id, or by a name one tab alone has (@liveworkspace/mcp-kit/tab-named).
    const tab =
      args.tabId === undefined
        ? defaultTabOf(tabs)
        : tabs.find((t) => t.id === tabIdNamed(tabs, args.tabId!));
    if (!tab) {
      throw new ToolInputError(
        `No tab "${args.tabId ?? ''}" in this document. Tabs: ${tabs.map((t) => `${t.name} (${t.id})`).join(', ')}.`,
      );
    }
    const { versions } = await apiJson<VersionListResponse>(
      env,
      token,
      tabPath(args.documentId, tab.id),
    );
    return textResult({
      documentId: args.documentId,
      tabId: tab.id,
      tabName: tab.name,
      versions: versions.map((v) => ({
        id: v.id,
        rev: v.rev,
        kind: v.kind,
        name: v.name,
        author: v.author?.name ?? null,
        savedAt: new Date(v.savedAt).toISOString(),
      })),
      url: deepLink(env, args.documentId),
    });
  });

  registerTool(server, env, mcpRestoreVersion, async (args, extra) => {
    const token = requireToken(extra);
    let answer: VersionRestoreResponse;
    let tabId: string;
    try {
      // A tab by its id, or by a name one tab alone has: the route knows only ids, so a name is tried again with the
      // id it names after the route's 404, and a tab there is not is named with the tabs there are.
      ({ tabId, result: answer } = await callOnTabNamed(
        args.tabId,
        (id) =>
          apiJson<VersionRestoreResponse>(
            env,
            token,
            `${tabPath(args.documentId, id)}/${encodeURIComponent(args.versionId)}/restore`,
            { method: 'POST' },
          ),
        async () =>
          (
            await apiJson<DocumentResponse>(
              env,
              token,
              `/documents/${encodeURIComponent(args.documentId)}`,
            )
          ).document.tabs.filter((t) => !t.outOfScope),
        'document',
        (err) => err instanceof ApiError && err.status === 404,
      ));
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        throw new ToolInputError(
          `No version "${args.versionId}" of that tab: list_versions lists the tab's versions.`,
        );
      }
      if (err instanceof ApiError && err.status === 409)
        return errorResult(changesetErrorText(err));
      throw err;
    }
    const url = deepLink(env, args.documentId);
    if (!answer.restored) return textResult({ restored: false, tabId, url });
    return textResult({
      restored: true,
      tabId: answer.restored.tabId,
      rev: answer.restored.rev,
      changesetId: answer.restored.changesetId,
      undoVersionId: answer.restored.undoVersionId,
      url,
    });
  });
}
