// `export --all --to <dir> [--format json,svg,png]` (docs/specs/015-api/blueprints/cli.md "Pull and push",
// CLI29): @liveworkspace/cli-kit's, over this product's envelope and its own text formats.

import { EXPORT_FORMATS, listAllSites } from '@livesites/agent-verbs';
import { siteToEnvelopeText } from '@livesites/design';
import { aMinute, createExport, createPatiently } from '@liveworkspace/cli-kit/item/export';
import { ITEM } from '../item';
import { PULL_FILES } from '../sync/pull-file';

export type { ExportInput } from '@liveworkspace/cli-kit/item/export';

export const exportAll = createExport({
  item: ITEM,
  suffix: PULL_FILES.suffix,
  formats: EXPORT_FORMATS,
  texts: {},
  listAll: listAllSites,
  envelopeText: siteToEnvelopeText,
  patiently: createPatiently(aMinute),
});
