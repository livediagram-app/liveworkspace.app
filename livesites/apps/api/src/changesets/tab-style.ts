// An agent's restyle of a tab (docs/specs/015-api/mcp-server.md §4.9g): read the tab at its revision, set its theme,
// finish and font as the editor's picks do, and write it at that revision. Elements a tab still stores that the theme
// recolours go through the changeset write, so they are recorded, merged into later saves and relayed; the tab's own
// fields ride the same batch. Then the room hears what an editor's own pick sends. A lost race repeats once from the
// read.
import type { TabStyleAnswer, TabStyleRefusal, TabStyleRequest } from '@livesites/api-schema';
import { diffToElementOps } from '@livesites/design';
import { applyTabStyle } from '@livesites/edit-operations';
import { lastChangesetRev } from '../db';
import { relayRoomOps } from '../room-client';
import type { SiteDTO, SiteEnv } from '../types';
import { readStoredTab } from './stored-tab';
import { tabStyleRoomOps, writeTabAtRev } from './tab-fields';
import { WRITE_ATTEMPTS, writeChangeset, type Author } from './write';

type TabStyleArgs = {
  env: SiteEnv;
  site: SiteDTO;
  tabId: string;
  request: TabStyleRequest;
  author: Author;
  tokenId: string | null;
  // The token's name, for a rule's Who Did It (docs/specs/013-workspace/automations.md "Agent Made Changes").
  tokenName?: string | null;
};

type TabStyleResult = {
  status: number;
  body: TabStyleAnswer | ({ error: string } & Omit<TabStyleRefusal, 'code'>);
};

export async function submitTabStyle(args: TabStyleArgs): Promise<TabStyleResult> {
  const { env, site: siteItem, tabId, request, author, tokenId } = args;
  const where = { siteId: siteItem.id, tabId };
  const tokenName = args.tokenName ?? null;
  for (let attempt = 1; attempt <= WRITE_ATTEMPTS; attempt += 1) {
    const [stored, prevRev] = await Promise.all([
      readStoredTab(env, siteItem.id, tabId),
      lastChangesetRev(env, tabId),
    ]);
    if (!stored) return { status: 404, body: { error: 'not_found', message: 'No such tab.' } };
    const out = applyTabStyle(stored.tab, request.pages);
    if ('refusal' in out) {
      const { code, ...rest } = out.refusal;
      console.info('[tab-style] refused', { ...where, code, change: rest.change ?? null });
      return { status: 400, body: { error: code, ...rest } };
    }
    const next = out.tab;
    const write = { siteId: siteItem.id, tabId, stored, next, author, tokenId, tokenName };
    const recoloured = diffToElementOps(stored.tab.elements, next.elements).length > 0;
    const written = recoloured
      ? await writeChangeset(env, {
          ...write,
          baseRev: null,
          prevRev,
          textFor: () => out.lines.join('\n'),
          revertOf: null,
        })
      : await writeTabAtRev(env, write);
    if (written.kind === 'too_large') return tooLarge();
    if (written.kind === 'stale') {
      console.warn('[tab-style] stale-retry', { ...where, attempt });
      continue;
    }
    const changeset = 'written' in written ? written.written : null;
    // 'unchanged' cannot happen with recoloured elements; it would leave the stored revision.
    const rev = 'rev' in written ? written.rev : (changeset?.rev ?? stored.rev);
    // Awaited, bounded per op by ROOM_RELAY_TIMEOUT_MS; a room that misses one is logged and never fails the write.
    await relayRoomOps(env, siteItem.id, tabStyleRoomOps(stored.tab, next), '[tab-style]');
    console.info('[tab-style] applied', { ...where, changes: request.pages.length, rev });
    return {
      status: 200,
      body: { tab: { id: tabId, rev }, lines: out.lines, changesetId: changeset?.id ?? null },
    };
  }
  console.warn('[tab-style] busy', where);
  return {
    status: 409,
    body: { error: 'tab_busy', message: 'The tab kept changing; read it again and resubmit.' },
  };
}

const tooLarge = (): TabStyleResult => ({
  status: 413,
  body: { error: 'tab_too_large', message: 'That would make the tab larger than a tab holds.' },
});
