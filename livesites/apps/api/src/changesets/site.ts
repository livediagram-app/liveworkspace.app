// An agent's site changes (docs/specs/024-agents/site-for-agents.md "change_site"): read the tab at its revision, apply
// the changes over the editor's own site edits, write the tab at that revision, then tell the room what an editor's
// own edit sends: one `tab-meta` op carrying the site and the steps that made it, so an open editor applies the batch
// over its own pages and sections by id. Elements never change here, so no changeset is written. A lost race repeats
// once from the read.
import type { RoomOp, SiteChange, SiteChangesAnswer, SiteRefusal } from '@livesites/api-schema';
import type { Tab } from '@livesites/design';
import { siteStepsOf } from '@livesites/design/site';
import {
  applySiteChanges,
  siteChecks,
  sitePageLines,
  type FoundMedia,
} from '@livesites/edit-operations';
import { siteOfApp } from '@liveworkspace/sites';
import { relayRoomOps } from '../room-client';
import type { SiteDTO, SiteEnv } from '../types';
import { readStoredTab } from './stored-tab';
import { writeTabAtRev } from './tab-fields';
import { WRITE_ATTEMPTS, type Author } from './write';

type SiteArgs = {
  env: SiteEnv;
  site: SiteDTO;
  tabId: string;
  changes: SiteChange[];
  author: Author;
  tokenId: string | null;
  tokenName?: string | null;
  /** What its set_media links are (site-media/agent.ts). */
  media?: ReadonlyMap<number, FoundMedia>;
};

export type SiteResult = {
  status: number;
  body: SiteChangesAnswer | ({ error: string } & Omit<SiteRefusal, 'code'>);
};

// Where a disconnected form's own page is: liveplanner's form link.
const links = {
  formHref: (code: string) =>
    `${siteOfApp('liveplanner').url.replace(/\/+$/, '')}/form/${encodeURIComponent(code)}`,
};

/** The op an editor's own site edit sends: the site, and the steps that made it. */
export function siteRoomOps(before: Tab, after: Tab): RoomOp[] {
  if (before.site === after.site || !after.site) return [];
  const siteSteps = siteStepsOf(before.site, after.site);
  return [
    {
      kind: 'tab-meta',
      tabId: after.id,
      patch: { site: after.site },
      ...(siteSteps ? { siteSteps } : {}),
    },
  ];
}

export async function submitSite(args: SiteArgs): Promise<SiteResult> {
  const { env, site: siteItem, tabId, changes } = args;
  const where = { siteId: siteItem.id, tabId };
  for (let attempt = 1; attempt <= WRITE_ATTEMPTS; attempt += 1) {
    const stored = await readStoredTab(env, siteItem.id, tabId);
    if (!stored) return { status: 404, body: { error: 'not_found', message: 'No such tab.' } };
    const out = applySiteChanges(stored.tab, changes, {
      links,
      ...(args.media ? { media: args.media } : {}),
    });
    if ('refusal' in out) {
      const { code, ...rest } = out.refusal;
      console.info('[site-agent] refused', { ...where, code, change: rest.change ?? null });
      return { status: code === 'no_site' ? 409 : 400, body: { error: code, ...rest } };
    }
    const next = out.tab;
    let rev = stored.rev;
    if (next.site !== stored.tab.site) {
      const w = await writeTabAtRev(env, {
        siteId: siteItem.id,
        tabId,
        stored,
        next,
        author: args.author,
        tokenId: args.tokenId,
        tokenName: args.tokenName ?? null,
      });
      if (w.kind === 'too_large')
        return {
          status: 413,
          body: {
            error: 'tab_too_large',
            message:
              'That would make the site larger than a tab holds: remove pages or sections first.',
          },
        };
      if (w.kind === 'stale') {
        console.warn('[site-agent] stale-retry', { ...where, attempt });
        continue;
      }
      rev = w.rev;
      // One op for the whole batch. Awaited, bounded per op; a room that misses it is logged and never fails the write.
      await relayRoomOps(env, siteItem.id, siteRoomOps(stored.tab, next), '[site-agent]');
    }
    console.info('[site-agent] applied', { ...where, changes: changes.length, rev });
    return {
      status: 200,
      body: {
        tab: { id: tabId, rev },
        lines: out.lines,
        pages: next.site ? sitePageLines(next.site) : [],
        checks: next.site ? siteChecks(next.site, stored.tab.site) : [],
      },
    };
  }
  console.warn('[site-agent] busy', where);
  return {
    status: 409,
    body: { error: 'tab_busy', message: 'The site kept changing; read it again and resubmit.' },
  };
}
