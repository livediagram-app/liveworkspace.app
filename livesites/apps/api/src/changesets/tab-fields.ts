// What an agent's restyle changes on a tab beyond its elements (docs/specs/015-api/mcp-server.md §4.9g): what an open
// editor is sent for it. And the write when no element changed, so no changeset records it, shared with an agent's site
// changes (site.ts).
import type { RoomOp } from '@livesites/api-schema';
import { pageStepsOf, type Tab } from '@livesites/design';
import { stampContactChoosers } from '@livesites/design/site';
import { isTabRevStale, upsertTabAtRev } from '../db';
import { TabTooLargeError } from '../limits';
import type { SiteEnv } from '../types';
import { queueAgentChanged } from '@liveworkspace/automations/room';
import type { StoredTab } from './stored-tab';
import type { Author } from './write';

// The tab fields a tab_style moves: its theme, the backdrop, New Page Background and page backgrounds the theme moves,
// its finish and font. An absent one is cleared.
const STYLE_FIELDS = [
  'pages',
  'theme',
  'backgroundColor',
  'backgroundPattern',
  'patternColor',
  'backgroundOpacity',
  'newPageBackground',
  'finish',
  'font',
] as const;

/** The ops an editor's own pick would send for the same change, minus the elements (the changeset carries those). */
export function tabStyleRoomOps(before: Tab, after: Tab): RoomOp[] {
  const ops: RoomOp[] = [];
  const patch: Record<string, unknown> = {};
  const clear: string[] = [];
  for (const key of STYLE_FIELDS) {
    if (before[key] === after[key]) continue;
    if (after[key] === undefined) clear.push(key);
    else patch[key] = after[key];
  }
  // The pages' steps too, so an editor applies the change over its own pages by id and keeps a page it added
  // meanwhile (docs/specs/012-collaboration/collab-race-hardening.md "Pages").
  const pageSteps = 'pages' in patch ? pageStepsOf(before, after) : [];
  if (Object.keys(patch).length || clear.length)
    ops.push({
      kind: 'tab-meta',
      tabId: after.id,
      patch: patch,
      ...(clear.length ? { clear: clear } : {}),
      ...(pageSteps.length ? { pageSteps } : {}),
    });
  return ops;
}

export type TabWrite = { kind: 'written'; rev: number } | { kind: 'stale' } | { kind: 'too_large' };

/** Writes the tab at the revision read when no changeset records the write (its elements did not change), then
 *  queues Agent Made Changes for a token's. */
export async function writeTabAtRev(
  env: SiteEnv,
  w: {
    siteId: string;
    tabId: string;
    stored: StoredTab;
    next: Tab;
    author: Author;
    tokenId: string | null;
    tokenName: string | null;
  },
): Promise<TabWrite> {
  // Who chose each Contact form's plan (section-library.md "Who chose the plan"): the stored site's, else this author.
  const site = stampContactChoosers(w.next.site, w.stored.tab.site, w.author.id);
  const next = site === w.next.site ? w.next : { ...w.next, site };
  try {
    const rev = await upsertTabAtRev(env, w.siteId, next, w.stored.orderIndex, w.stored.rev, {
      by: w.author.id,
      stored: w.stored.tab,
    });
    // Agent Made Changes for a write no changeset records (writeChangeset queues its own).
    if (w.tokenId)
      queueAgentChanged(env, {
        key: `pages:${w.tabId}:${rev}`,
        tab: w.tabId,
        author: w.author,
        tokenName: w.tokenName,
      });
    return { kind: 'written', rev };
  } catch (err) {
    if (err instanceof TabTooLargeError) return { kind: 'too_large' };
    if (isTabRevStale(err)) return { kind: 'stale' };
    throw err;
  }
}
