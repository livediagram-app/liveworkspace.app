import { GUIDE_TOPIC_NAMES, renderSkill } from '@livesites/agent-verbs';
import { describeCliRun } from '@liveworkspace/cli-kit/testing/suites/run';
import { run } from './main';
import { PRODUCT } from './product';
import { capabilities, fakeIo } from './testing/fake-io';

// One command from argv to an exit code (docs/specs/015-api/blueprints/cli.md "One command"): the suite every product
// CLI runs, over this CLI's verbs.
describeCliRun({
  product: PRODUCT,
  item: 'site',
  arg: 'site',
  fakeIo,
  capabilities,
  run,
  guideTopics: GUIDE_TOPIC_NAMES,
  renderSkill,
  view: 'comments',
  editGuide: 'Edit a site',
  tabJson: { header: { view: 'comments' }, threads: [] },
});
