import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import {
  agentsBeneathClosed,
  listOf,
  type BeneathParticipant,
  type TreeShape,
} from './agents-beneath';

// docs/specs/030-knowledgebase/knowledgebases-and-pages.md "The page tree" (Work Tracker 1883): an agent working under
// a closed page shows on that page's row.

// Handbook > Engineering > Deploys > Rollbacks; Handbook > Expenses; Payroll (top level).
const TREE: [string, string | undefined, string][] = [
  ['handbook', undefined, 'Handbook'],
  ['engineering', 'handbook', 'Engineering'],
  ['deploys', 'engineering', 'Deploys'],
  ['rollbacks', 'deploys', 'Rollbacks'],
  ['expenses', 'handbook', 'Expenses'],
  ['payroll', undefined, 'Payroll'],
];
const shapeOf = (tree = TREE): TreeShape => ({
  parents: new Map(tree.map(([id, parent]) => [id, parent])),
  order: new Map(tree.map(([id], i) => [id, i])),
  names: new Map(tree.map(([id, , name]) => [id, name])),
});
const agent = (id: string, name: string): BeneathParticipant => ({ id, name, agent: true });
const person = (id: string, name: string): BeneathParticipant => ({ id, name });
const PRIYA = agent('a1', "Priya Shah's Agent");
const SAM = agent('a2', "Sam Lee's Agent");

describe('agentsBeneathClosed', () => {
  it('shows an agent at any depth on the highest closed page above it', () => {
    const on = new Map([['rollbacks', [PRIYA]]]);
    const all = agentsBeneathClosed(shapeOf(), new Set(), on);
    expect([...all.keys()]).toEqual(['handbook']);
    expect(all.get('handbook')).toEqual({
      agents: [PRIYA],
      label: "Working beneath: Priya Shah's Agent on Rollbacks",
    });
  });

  it('moves down as pages open, and leaves the row when every page above is open', () => {
    const on = new Map([['rollbacks', [PRIYA]]]);
    expect([...agentsBeneathClosed(shapeOf(), new Set(['handbook']), on).keys()]).toEqual([
      'engineering',
    ]);
    expect([
      ...agentsBeneathClosed(shapeOf(), new Set(['handbook', 'engineering']), on).keys(),
    ]).toEqual(['deploys']);
    expect(
      agentsBeneathClosed(shapeOf(), new Set(['handbook', 'engineering', 'deploys']), on).size,
    ).toBe(0);
    // A page closed below an open one: still the highest closed one.
    expect([
      ...agentsBeneathClosed(shapeOf(), new Set(['handbook', 'deploys']), on).keys(),
    ]).toEqual(['engineering']);
  });

  it('names several agents once each, in the tree’s order, with every page they are on', () => {
    const on = new Map<string, BeneathParticipant[]>([
      ['expenses', [SAM, person('u1', 'Olu')]],
      ['rollbacks', [PRIYA]],
      ['deploys', [SAM]],
    ]);
    const handbook = agentsBeneathClosed(shapeOf(), new Set(), on).get('handbook')!;
    expect(handbook.agents).toEqual([SAM, PRIYA]);
    expect(handbook.label).toBe(
      "Working beneath: Sam Lee's Agent on Deploys and Expenses; Priya Shah's Agent on Rollbacks",
    );
  });

  it('never rolls up a person, nor repeats an agent already on the closed page itself', () => {
    expect(
      agentsBeneathClosed(shapeOf(), new Set(), new Map([['rollbacks', [person('u1', 'Olu')]]]))
        .size,
    ).toBe(0);
    const on = new Map([
      ['handbook', [PRIYA]],
      ['rollbacks', [PRIYA]],
    ]);
    expect(agentsBeneathClosed(shapeOf(), new Set(), on).size).toBe(0);
    on.set('expenses', [SAM]);
    expect(agentsBeneathClosed(shapeOf(), new Set(), on).get('handbook')?.agents).toEqual([SAM]);
  });

  it('leaves top-level pages, pages it does not know, and an empty roster alone', () => {
    const on = new Map([
      ['payroll', [PRIYA]],
      ['gone', [SAM]],
    ]);
    expect(agentsBeneathClosed(shapeOf(), new Set(), on).size).toBe(0);
    expect(agentsBeneathClosed(shapeOf(), new Set(), new Map()).size).toBe(0);
  });

  it('calls a page with no name Untitled Page', () => {
    const shape = shapeOf([
      ['top', undefined, 'Top'],
      ['blank', 'top', '  '],
    ]);
    expect(
      agentsBeneathClosed(shape, new Set(), new Map([['blank', [PRIYA]]])).get('top')?.label,
    ).toBe("Working beneath: Priya Shah's Agent on Untitled Page");
  });

  it('stays cheap on a large knowledgebase: 500 pages eight deep, 20 agents', () => {
    const tree: [string, string | undefined, string][] = [];
    for (let i = 0; i < 500; i++)
      tree.push([`p${i}`, i % 8 === 0 ? undefined : `p${i - 1}`, `Page ${i}`]);
    const shape = shapeOf(tree);
    const on = new Map(
      Array.from({ length: 20 }, (_, i) => [`p${i * 25 + 7}`, [agent(`a${i}`, `Agent ${i}`)]]),
    );
    const ms = cpuMsOf(() => {
      for (let run = 0; run < 100; run++) agentsBeneathClosed(shape, new Set(), on);
    });
    expect(ms).toBeLessThan(cpuBudgetMs(200));
    // Three of the twenty sit on a top-level page (32, 232, 432), so on their own row.
    expect(agentsBeneathClosed(shape, new Set(), on).size).toBe(17);
  });
});

describe('listOf', () => {
  it('joins with commas and a last and', () => {
    expect(listOf([])).toBe('');
    expect(listOf(['a'])).toBe('a');
    expect(listOf(['a', 'b'])).toBe('a and b');
    expect(listOf(['a', 'b', 'c'])).toBe('a, b and c');
  });
});
