// The pull file (docs/specs/015-api/blueprints/cli.md "The pull file", CLI27, CLI28): the suite every product CLI runs, over this
// CLI's envelope.
import { canonicalJson } from '@liveknowledge/document';
import { describePullFile } from '@liveworkspace/cli-kit/testing/suites/pull-file';
import { ITEM } from '../item';
import { PULL_FILES } from './pull-file';

describePullFile({
  item: ITEM,
  files: PULL_FILES,
  canonicalJson,
  fields: { presentation: null },
  wrongKind: 'not a liveknowledge document',
});
