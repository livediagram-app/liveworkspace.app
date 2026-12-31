// A site's snapshots (docs/specs/013-workspace/snapshots.md; liveworkspace/docs/specs/014-snapshots/snapshots.md):
// the thin door onto @liveworkspace/snapshots. A snapshot is the site's own file (site-file.ts), components
// included, and a revert reads it back keeping every tab's id, puts the component library back as it was, writes its
// tabs in place, then tells the room, which forgets its ledger and closes every socket so each open editor reloads.

import type { Tab } from '@livesites/design';
import { knownItemOwnerScope } from '@liveworkspace/media';
import {
  serveSnapshots,
  type SnapshotCaller,
  type SnapshotDoor,
  snapshotRetention,
} from '@liveworkspace/snapshots/server';
import { componentInsertStatements } from '../db/components';
import { replaceTabs } from '../db/tabs';
import { authorOf } from '../routes/changesets';
import { gateEdit, type SiteRouteContext } from '../routes/context';
import {
  isSnapshotTaken,
  revertedTabsOf,
  snapshotCallerOf,
  snapshotRouteOf,
  snapshotTextOf,
} from '@liveworkspace/index-app/room/storage/snapshots';
import type { TabConnection } from '@liveworkspace/index-client';
import { hearsEvent, keptSnapshots, queueEvent, silently } from '@liveworkspace/automations/room';
import type { SiteEnv } from '../types';
import { readSiteMeta } from './site-content';
import { exportSiteFile, readSiteFile } from './site-file';

// `by`: who puts a snapshot back, whom the connected sources it brings are held to (connected/source-people.ts); null for
// a rule, which nobody is behind.
export function siteSnapshotDoor(env: SiteEnv, siteId: string, by: string | null): SnapshotDoor {
  return {
    exportFile: async () =>
      snapshotTextOf(await exportSiteFile(env, siteId, null, { keepLinks: true })),
    replaceContent: async (text) => {
      const read = readSiteFile(text, { keepIds: true });
      if (!read.ok) return read.failure === 'too_large' ? 'too_large' : 'invalid';
      const { tabs, components = [] } = read.content.copy;
      // Nothing a revert rewrites is an edit, a tab added or a tab removed to the site's rules, whoever reverts
      // (docs/specs/013-workspace/automations.md; liveworkspace 018-automations "Revert to Snapshot"). Its rules
      // stay as they are: a snapshot puts back content, never a rule.
      await silently(env, async () => {
        // The library first: a main made since goes, the snapshot's come back as they were. Each tab write after
        // replaces that tab's component references.
        await env.SITE_DB.batch([
          env.SITE_DB.prepare(
            `DELETE FROM components WHERE id NOT IN (SELECT value ->> '$.id' FROM json_each(?1))`,
          ).bind(JSON.stringify(components)),
          ...componentInsertStatements(env, components),
        ]);
        await replaceTabs(
          env,
          siteId,
          revertedTabsOf<Omit<Tab, 'id' | 'name'>, TabConnection>(tabs),
          by,
        );
      });
      return 'ok';
    },
    afterRevert: (generation) => env.SNAPSHOT_REVERTED?.(generation),
    // The snapshots the site's rules revert to: kept beside the latest five, and not deletable.
    kept: () => keptSnapshots(env),
  };
}

// Editors of the whole site: a tab-scoped link, a workbench embed and a Participant or Viewer see nothing, and an
// API token is refused before anything is read.
const snapshotCaller = (ctx: SiteRouteContext, siteId: string): Promise<SnapshotCaller> =>
  snapshotCallerOf({
    token: ctx.token !== null,
    owner: ctx.resolveOwner(),
    workbench: !!ctx.workbench,
    mayEdit: () => gateEdit(ctx, siteId),
    person: (owner) => authorOf(ctx, owner),
    itemOwner: async () => (await readSiteMeta(ctx.env, siteId))?.ownerId ?? null,
  });

// Every request the room answers passes here: `/api/sites/<id>/snapshots...` is answered, a write on the site
// from before a revert is fenced, and the rest go on to `handle`.
export async function serveSiteSnapshots(
  ctx: SiteRouteContext,
  handle: () => Promise<Response>,
): Promise<Response> {
  // By index, and the rest as a slice (docs/specs/015-api/api-documentation.md "Drift test").
  const route = snapshotRouteOf(ctx.segments, 'sites');
  if (!route) return handle();
  const { itemId: siteId, rest } = route;
  const answer = await serveSnapshots({
    db: ctx.env.SITE_DB,
    itemId: siteId,
    request: ctx.request,
    rest,
    caller: () => snapshotCaller(ctx, siteId),
    door: () => siteSnapshotDoor(ctx.env, siteId, ctx.resolveOwner()),
    handle,
    // With Pro on, what the owner's tier keeps (liveworkspace/docs/specs/014-snapshots/snapshots.md "With Pro on"): the
    // owner is the index's grant's, and nothing is asked with Pro off.
    retention: () =>
      snapshotRetention(
        ctx.env,
        'livesites.app',
        knownItemOwnerScope(ctx.grant?.item === siteId ? ctx.grant : null),
      ),
  });
  // Snapshot Taken (docs/specs/013-workspace/automations.md): a person's take, never a rule's own or a revert's
  // safety snapshot.
  if (isSnapshotTaken(rest, ctx.request, answer) && hearsEvent(ctx.env, 'snapshot_taken')) {
    const owner = ctx.resolveOwner();
    queueEvent(ctx.env, {
      id: `snapshot:${crypto.randomUUID()}`,
      kind: 'snapshot_taken',
      at: Date.now(),
      ...(owner !== null ? { by: await authorOf(ctx, owner), role: 'editor' as const } : {}),
    });
  }
  return answer;
}
