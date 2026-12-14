// A new share link's role, expiry and tab as an API client asks for them: `POST /api/<collection>/:id/share` in every
// app's api (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Sharing and access"). Left out, each takes
// the index's default; anything else it can't read is refused, never dropped, since a dropped role is the app's
// default level (Editor) and a dropped tab a link to every tab.

import { isAccessLevel, type AccessLevel } from '@liveworkspace/api-schema/access-levels';
import { SHARE_LINK_EXPIRIES, type ShareLinkExpiry } from '@liveworkspace/index-client';

export type ShareLinkAsk = { level?: AccessLevel; expiry?: ShareLinkExpiry; tabId?: string };

export type ShareLinkAsked =
  { link: ShareLinkAsk } | { error: 'invalid_level' | 'invalid_expiry' | 'invalid_tab' };

/** The link a share body asks for, or why it can't be made: the same codes the index answers. */
export function shareLinkAskedOf(body: Record<string, unknown>): ShareLinkAsked {
  const { role, expiry, tabId } = body;
  const link: ShareLinkAsk = {};
  if (role !== undefined) {
    if (!isAccessLevel(role)) return { error: 'invalid_level' };
    link.level = role;
  }
  if (expiry !== undefined) {
    if (!(SHARE_LINK_EXPIRIES as readonly unknown[]).includes(expiry))
      return { error: 'invalid_expiry' };
    link.expiry = expiry as ShareLinkExpiry;
  }
  if (tabId !== undefined && tabId !== null) {
    if (typeof tabId !== 'string' || !tabId) return { error: 'invalid_tab' };
    link.tabId = tabId;
  }
  return { link };
}
