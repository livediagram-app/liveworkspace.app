// The Mermaid and PlantUML readers stay linear on text built to stall them (docs/specs/020-import-export/mermaid.md,
// plantuml-import.md): it is untrusted, so a run of one mark must cost the text's length, not its square.

import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuNowMs } from '@liveworkspace/vitest-config/cpu-time';
import { parseMermaid } from './mermaid';
import { readPlantUml } from './plantuml';

const LENGTH = 200_000;
const filled = (head: string, unit: string, length = LENGTH) =>
  head + unit.repeat(Math.ceil(length / unit.length));

// Each kind took from one to eight seconds in the form that stalled; its neighbours are held to the same.
const MERMAID: [string, string][] = [
  ['directives closed one after another on one line', filled('flowchart TD\n', '%%{}%%')],
  ['directives after text on one line', filled('flowchart TD\nA --> B', '%%{}%%')],
  ['hops that each open a label nothing closes', filled('flowchart TD\nA', 'a-- ')],
  ['dotted hops that each open a label nothing closes', filled('flowchart TD\nA', 'a-. ')],
  ['tight dotted hops', filled('flowchart TD\nA', '-.a b')],
];
const PLANTUML: [string, string][] = [
  ['an activity never ended, over many lines', filled('@startuml\nstart\n:', 'ab\n')],
  ['a component name of opening brackets', filled('@startuml\ncomponent a', '[', 4 * LENGTH)],
  ['a component name of opening round brackets', filled('@startuml\ncomponent a', '(', 4 * LENGTH)],
  ['notes linked one after another', filled('@startuml\nclass A\n', 'note "n" as N\nN .. A\n')],
];

const spent = (run: () => unknown) => {
  const from = cpuNowMs();
  run();
  return cpuNowMs() - from;
};

describe('text built to stall a reader', () => {
  it.each(MERMAID)('Mermaid: %s', (_, text) => {
    expect(spent(() => parseMermaid(text))).toBeLessThan(cpuBudgetMs(250));
  });
  it.each(PLANTUML)('PlantUML: %s', (_, text) => {
    expect(spent(() => readPlantUml(text))).toBeLessThan(cpuBudgetMs(250));
  });
});

describe('what the shortcuts still read', () => {
  it('a label after a hop whose own label never closed', () => {
    const read = parseMermaid('flowchart TD\nA -- yes --> B -. maybe .-> C == no ==> D --> E');
    expect(read.ok && read.graph.edges.map((e) => e.label)).toEqual([
      'yes',
      'maybe',
      'no',
      undefined,
    ]);
  });
  it('a tight label past a bare hop', () => {
    const read = parseMermaid('flowchart TD\nA--B--yes-->C');
    expect(read.ok && read.graph.edges.map((e) => [e.from, e.to, e.label])).toEqual([
      ['A', 'B', undefined],
      ['B', 'C', 'yes'],
    ]);
  });
  it('a colon past an opener that never closes starts the text', () => {
    const read = readPlantUml('@startuml\nstate S : waits (for one [ more\nS --> T\n@enduml');
    expect(JSON.stringify(read)).toContain('waits (for one [ more');
  });
});
