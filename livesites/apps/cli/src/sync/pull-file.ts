// The pull file (docs/specs/015-api/blueprints/cli.md "The pull file", CLI27):
// @liveworkspace/cli-kit's, over the editor's `livesites.site` envelope plus `livesitesSync`.

import { canonicalJson, isValidTab, parseSiteEnvelope } from '@livesites/design';
import { createPullFile, type PullSync } from '@liveworkspace/cli-kit/item/pull-file';
import type { SiteEnvelope } from '@livesites/design';
import { ITEM } from '../item';

export type PullFile = SiteEnvelope & { livesitesSync: PullSync };

export const PULL_FILES = createPullFile({
  item: ITEM,
  syncKey: 'livesitesSync',
  parseEnvelope: parseSiteEnvelope,
  itemOf: (envelope: SiteEnvelope) => envelope.site,
  isValidTab: (tab) => isValidTab(tab),
  canonicalJson,
  wrongKind: 'not a site pulled from livesites',
});
