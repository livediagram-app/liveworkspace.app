// Shared result / auth plumbing for the MCP tools (docs/specs/015-api/mcp-server.md): the text and
// error result shapes, the deep links, the bearer-token guard every tool
// uses, and the load-a-tab sequence the read and edit tools share.
// Deliberately render-free, so it can be unit-tested: the inline-PNG
// result lives in image-result.ts and the pure tab builders in @livesites/design
// and @livesites/templates. tools.ts keeps the registrations.

import { defaultTabOf, tabIdNamed } from '@liveworkspace/mcp-kit/tab-named';
import type { LiveDoc, SiteResponse, TabRecord, TabResponse } from '@livesites/api-schema';
import { apiJson } from './api';
import type { Env } from '@liveworkspace/mcp-kit/env';
import { ToolInputError } from '@liveworkspace/mcp-kit/tool-result';

// The result shapes, the token guard and ToolInputError every product's tools share.
export {
  errorResult,
  requireToken,
  textResult,
  ToolInputError,
  viewResult,
  type Extra,
  type StructuredValue,
  type ToolResult,
} from '@liveworkspace/mcp-kit/tool-result';

// The live app this MCP server belongs to: its own host on staging and on any other host
// (CONSENT_BASE_URL, the editor's origin), livesites.app otherwise.
export const appBase = (env: Pick<Env, 'CONSENT_BASE_URL'>) =>
  env.CONSENT_BASE_URL ?? 'https://www.livesites.app';

export const deepLink = (env: Pick<Env, 'CONSENT_BASE_URL'>, id: string) =>
  `${appBase(env)}/site/${id}`;

// A share link's public URL (docs/specs/013-workspace/share-password.md): visitors land on /site/shared?s=<code>
// and the app resolves the code to the site + granted role.
export const shareUrl = (env: Pick<Env, 'CONSENT_BASE_URL'>, code: string) =>
  `${appBase(env)}/site/shared?s=${encodeURIComponent(code)}`;

// Load a site and one of its tabs: the named tab, or the first one when the
// caller didn't name one (the default every tab-scoped tool applies). Null when
// the site has no tabs to default to; a tab id the site lacks is a ToolInputError naming its tabs.

export async function loadTab(
  env: Env,
  token: string,
  siteId: string,
  tabId?: string,
): Promise<{ site: LiveDoc; tab: TabRecord } | null> {
  const { site: liveDoc } = await apiJson<SiteResponse>(
    env,
    token,
    `/sites/${encodeURIComponent(siteId)}`,
  );
  // A tab by its id, or by its name when one tab alone has it (@liveworkspace/mcp-kit/tab-named).
  // With none named, the first of the file's own the caller reaches (defaultTabOf).
  const id =
    tabId === undefined
      ? defaultTabOf(liveDoc.tabs)?.id
      : (tabIdNamed(liveDoc.tabs, tabId) ?? tabId);
  if (!id) return null;
  if (!liveDoc.tabs.some((t) => t.id === id))
    throw new ToolInputError(
      `No tab "${id}" in this site. Tabs: ${liveDoc.tabs.map((t) => `${t.name} (${t.id})`).join(', ')}.`,
    );
  const { tab } = await apiJson<TabResponse>(
    env,
    token,
    `/sites/${encodeURIComponent(siteId)}/tabs/${encodeURIComponent(id)}`,
  );
  return { site: liveDoc, tab };
}
