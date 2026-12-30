import { GUIDE_TOPIC_NAMES, renderSkill } from '@liveknowledge/agent-verbs';
import { describeCliRun } from '@liveworkspace/cli-kit/testing/suites/run';
import { run } from './main';
import { PRODUCT } from './product';
import { capabilities, fakeIo } from './testing/fake-io';

// One command from argv to an exit code (docs/specs/015-api/blueprints/cli.md "One command"): the suite every product
// CLI runs, over this CLI's verbs.
describeCliRun({
  product: PRODUCT,
  item: 'document',
  word: 'knowledgebase',
  arg: 'doc',
  fakeIo,
  capabilities,
  run,
  guideTopics: GUIDE_TOPIC_NAMES,
  renderSkill,
  tabJson: {
    measures: {
      crossings: 0,
      behind: 0,
      overlaps: 1,
      extent: { width: 10, height: 10 },
      arrows: 0,
      boxes: 2,
    },
    findings: [
      {
        code: 'box-overlap',
        severity: 'error',
        refs: ['a', 'b'],
        message: 'a overlaps b',
        fix: 'move b right-of:a',
      },
    ],
    counts: { error: 1, warning: 0, info: 0 },
    skipped: { crossings: false },
  },
  lint: { code: 'box-overlap', fix: 'move b right-of:a' },
});
