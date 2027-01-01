// The pull file (docs/specs/015-api/blueprints/cli.md "The pull file", CLI27, CLI28):
// @liveworkspace/cli-kit's, over the editor's `livedesign.design` envelope plus `livedesignSync`.

import { canonicalJson, isValidTab, parseDesignEnvelope } from '@livedesign/design';
import { createPullFile, type PullSync } from '@liveworkspace/cli-kit/item/pull-file';
import type { DesignEnvelope } from '@livedesign/design';
import { ITEM } from '../item';

export type PullFile = DesignEnvelope & { livedesignSync: PullSync };

export const PULL_FILES = createPullFile({
  item: ITEM,
  syncKey: 'livedesignSync',
  parseEnvelope: parseDesignEnvelope,
  itemOf: (envelope: DesignEnvelope) => envelope.design,
  isValidTab: (tab) => isValidTab(tab),
  canonicalJson,
  wrongKind: 'not a livedesign design',
});
