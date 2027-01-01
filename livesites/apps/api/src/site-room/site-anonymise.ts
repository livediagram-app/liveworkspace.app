// A closed account's name off a site that outlives them (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Closing an
// account"): the index tells the app which sites name them (POST /api/internal/people/:id/purge), and each site's
// Durable Object runs this over what it stores, with @liveworkspace/index-app's anonymiseJsonText: the comments
// and assignments in each tab, the changesets they wrote, the email claims they sent, the site's owner when it
// was their team site, and their right to have images placed here. Only rows that mention them are read and rewritten, in
// one batch; running it again changes nothing.
//
// The person is every id they had: the account's and the guests merged into it (the door's `guests`, Work Tracker
// 1241), so what they left as a guest reads Deleted account as theirs does. Their comment reactions are found by the
// reaction person the room stamps on each (`reactionPersonFor`, docs/specs/012-collaboration/comment-reactions.md).
//
// The room's side is every room's (@liveworkspace/index-app room/storage/anonymise.ts); this names the site's tables.

import { anonymiseRules } from '@liveworkspace/automations/room';
import { clearSnapshotAuthors } from '@liveworkspace/snapshots/server';
import { anonymiseRoom } from '@liveworkspace/index-app/room/storage/anonymise';
import { forgetSourcePeople } from '../connected/source-people';
import type { SiteEnv } from '../types';

export function anonymiseSite(
  env: SiteEnv,
  siteId: string,
  personId: string,
  guestIds: readonly string[] = [],
): Promise<number> {
  return anonymiseRoom({
    db: env.SITE_DB,
    clearSnapshotAuthors,
    item: 'site',
    itemId: siteId,
    personId,
    guestIds,
    // And whom its connected sources are held to (connected/source-people.ts): nobody, once their account is closed.
    ...anonymiseRules(env, env.SITE_DB, (ctx) =>
      forgetSourcePeople(env.SITE_DB, ctx.idList, JSON.stringify(ctx.persons)),
    ),
  });
}
