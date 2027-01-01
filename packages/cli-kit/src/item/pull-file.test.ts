// The pull file over an envelope of cli-kit's own.
import { canonicalJson, FILES, ITEM } from '../testing/livetest-item';
import { describePullFile } from '../testing/suites/pull-file';

describePullFile({
  item: ITEM,
  files: FILES,
  canonicalJson,
  fields: {},
  wrongKind: 'not a livetest item',
});
