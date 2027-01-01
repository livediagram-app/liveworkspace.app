// The pull file (docs/specs/015-api/blueprints/cli.md "The pull file", CLI27, CLI28) as @liveworkspace/cli-kit's commands read and
// write it: @livediagram/repository-link's, whose mirror files hold no time.

import {
  PULL_FILE_SUFFIX,
  mirrorFileText,
  parsePullFile,
  pullFileText,
  tabHashes,
  type PullFile,
} from '@livediagram/repository-link';
import type { Tab } from '@livediagram/document';
import type { PullFiles } from '@liveworkspace/cli-kit/item/pull-file';
import { isLocallyChanged } from '../link/sync-state';

export type { PullFile };

export const PULL_FILES: PullFiles<PullFile, Tab> = {
  suffix: PULL_FILE_SUFFIX,
  parse: parsePullFile,
  // A mirror file stays one: it holds no time, so a push never touches a line beyond what changed.
  text: (file) =>
    file.livediagramSync.pulledAt === undefined ? mirrorFileText(file) : pullFileText(file),
  tabHashes,
  isLocallyChanged,
  itemOf: (file) => file.document,
  syncOf: (file) => file.livediagramSync,
};
