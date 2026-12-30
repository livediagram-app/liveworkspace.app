import { GUIDE_TOPIC_NAMES, renderSkill } from '@livedesign/agent-verbs';
import { describeCliRun } from '@liveworkspace/cli-kit/testing/suites/run';
import { run } from './main';
import { PRODUCT } from './product';
import { capabilities, fakeIo } from './testing/fake-io';

// One command from argv to an exit code (docs/specs/015-api/blueprints/cli.md "One command"): the suite every product
// CLI runs, over this CLI's verbs.
describeCliRun({
  product: PRODUCT,
  item: 'design',
  arg: 'doc',
  fakeIo,
  capabilities,
  run,
  guideTopics: GUIDE_TOPIC_NAMES,
  renderSkill,
  tabJson: {
    measures: { extent: { width: 10, height: 10 }, boxes: 0, texts: 2 },
    findings: [
      {
        code: 'text-overflow',
        severity: 'error',
        refs: ['a', 'b'],
        message: 'a prints over b',
        fix: 'move b below:a',
      },
    ],
    counts: { error: 1, warning: 0, info: 0 },
  },
  lint: { code: 'text-overflow', fix: 'move b below:a' },
});
