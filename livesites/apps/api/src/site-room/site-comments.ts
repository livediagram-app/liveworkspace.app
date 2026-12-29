// The site's comment threads for the data export (liveworkspace/docs/specs/003-accounts/data-export.md "The apps'
// doors"; docs/specs/015-api/api.md "Internal"): the export door's `comments` format. Every thread on every tab, in the
// tabs' order and each tab's element order, with its comments oldest first and each comment's real author id, never
// redacted: the data export picks out the comments a person wrote by it. Read inside the site's Durable Object,
// from the same tab read the Drive file makes (site-content.ts readContentTabRows); nothing is written. Every
// room's export (@liveworkspace/index-app room/storage/comments.ts).

import type { ExportCommentsResult } from '@liveworkspace/index-app';
import { exportRoomComments } from '@liveworkspace/index-app/room/storage/comments';
import type { SiteEnv } from '../types';
import { readContentTabRows, readSiteHead } from './site-content';

// Every thread in the site, or `not_found` for a site not started.
export function exportSiteComments(env: SiteEnv, siteId: string): Promise<ExportCommentsResult> {
  return exportRoomComments({
    started: async () => (await readSiteHead(env, siteId)).meta !== null,
    rows: () => readContentTabRows(env, siteId, null),
  });
}
