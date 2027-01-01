// `pull` and `push` through the whole command (docs/specs/015-api/blueprints/cli.md "Pull and push", CLI27, CLI28, E18 to E20):
// the suite every product CLI runs, over this CLI's pull file.
import { PROJECT_FORMAT } from '@liveplanner/api-schema';
import { describePullPush } from '@liveworkspace/cli-kit/testing/suites/pull-push';
import { ITEM } from '../item';
import { run } from '../main';
import { PULL_FILES } from '../sync/pull-file';
import { fakeIo } from '../testing/fake-io';

describePullPush({
  item: ITEM,
  files: PULL_FILES,
  fakeIo,
  run,
  format: PROJECT_FORMAT,
  fields: {},
  answer: {},
  words: 'plans',
  unsent: 'name, theme or background',
  writing: false,
});
