import { GUIDE_TOPIC_NAMES, renderSkill } from '@liveplanner/agent-verbs';
import { describeCliRun } from '@liveworkspace/cli-kit/testing/suites/run';
import { run } from './main';
import { PRODUCT } from './product';
import { capabilities, fakeIo } from './testing/fake-io';

// One command from argv to an exit code (docs/specs/015-api/blueprints/cli.md "One command"): the suite every product
// CLI runs, over this CLI's verbs.
describeCliRun({
  product: PRODUCT,
  item: 'project',
  word: 'plan',
  arg: 'project',
  fakeIo,
  capabilities,
  run,
  guideTopics: GUIDE_TOPIC_NAMES,
  renderSkill,
  tabJson: { nodes: [] },
});
