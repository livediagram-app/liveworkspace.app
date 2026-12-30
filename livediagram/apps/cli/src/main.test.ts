import { describe, expect, it } from 'vitest';
import { GUIDE_TOPIC_NAMES, renderSkill } from '@livediagram/agent-verbs';
import { describeCliRun } from '@liveworkspace/cli-kit/testing/suites/run';
import { run } from './main';
import { PRODUCT } from './product';
import { capabilities, fakeIo } from './testing/fake-io';

// One command from argv to an exit code (docs/specs/015-api/blueprints/cli.md "One command"): the suite every product
// CLI runs, over this CLI's verbs.
describeCliRun({
  product: PRODUCT,
  item: 'document',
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

describe('graph lint', () => {
  it('lints a file or stdin locally, reaching no host, and refuses what is no graph', async () => {
    const graph = JSON.stringify({
      nodes: [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' },
      ],
      edges: [{ from: 'a', to: 'b' }],
    });
    const io = fakeIo({ files: { '/work/g.json': graph }, stdin: 'flowchart LR\n  a --> b' });
    expect(await run(['graph', 'lint', 'g.json'], io)).toBe(0);
    expect(io.out()).toMatch(/^0 crossings · 0 behind · 0 overlaps/);
    expect(await run(['graph', 'lint', '-', '--compare', 'direction'], io)).toBe(0);
    expect(io.out()).toContain('variant');
    expect(io.requests).toEqual([]);
    const debug = fakeIo({ env: { LIVEDIAGRAM_DEBUG: '1' }, files: { '/work/g.json': graph } });
    await run(['graph', 'lint', 'g.json'], debug);
    expect(debug.out()).not.toContain('[lint]');
    expect(debug.err()).toMatch(/\[cli\] \[lint\] run \{/);
    const bad = fakeIo({ stdin: 'rm n1' });
    expect(await run(['graph', 'lint', '-'], bad)).toBe(1);
    expect(bad.err()).toContain('stdin holds no graph or Mermaid');
  });
});
