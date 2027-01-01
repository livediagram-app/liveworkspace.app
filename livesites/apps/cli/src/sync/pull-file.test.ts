// The pull file (docs/specs/015-api/blueprints/cli.md "The pull file", CLI27): the suite every product CLI runs, over this
// CLI's envelope.
import { canonicalJson } from '@livesites/design';
import { describePullFile } from '@liveworkspace/cli-kit/testing/suites/pull-file';
import { ITEM } from '../item';
import { PULL_FILES } from './pull-file';

describePullFile({
  item: ITEM,
  files: PULL_FILES,
  canonicalJson,
  fields: {},
  wrongKind: 'not a site pulled from livesites',
});
