// `pull <site> [--to <dir>] [--svg]` (docs/specs/015-api/blueprints/cli.md "Pull", CLI27): @liveworkspace/cli-kit's,
// over this CLI's pull file.

import { resolveSite } from '@livesites/agent-verbs';
import { revOfEtag, type SiteResponse } from '@livesites/api-schema';
import { SITE_ENVELOPE_KIND, SITE_SCHEMA_VERSION } from '@livesites/design';
import { createPull, createSnapshot } from '@liveworkspace/cli-kit/item/pull';
import { ITEM } from '../item';
import { PULL_FILES, type PullFile } from '../sync/pull-file';

const readSiteSnapshot = createSnapshot({
  item: ITEM,
  fieldsOf: ({ id, name }: SiteResponse['site']) => ({ id, name }),
  tabHashes: PULL_FILES.tabHashes,
  revOfEtag,
});

export const pullSite = createPull({
  item: ITEM,
  files: PULL_FILES,
  resolveItem: resolveSite,
  readSnapshot: readSiteSnapshot,
  fileFor: (site, tabs, sync): PullFile => ({
    kind: SITE_ENVELOPE_KIND,
    schemaVersion: SITE_SCHEMA_VERSION,
    exportedAt: sync.pulledAt,
    site: { ...site, tabs },
    livesitesSync: sync,
  }),
  unsent: null,
});
