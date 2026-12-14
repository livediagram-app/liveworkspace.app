import { describe, expect, it } from 'vitest';
import type { Tab } from '@livediagram/document';
import {
  fingerprints,
  recordedAsker,
  regressions,
  runCase,
  startOf,
  type EvalCase,
  type EvalScore,
} from './score';

// The eval's scoring (blueprint ai-drawing.md "The eval"): what makes a case worse than its baseline.

const score = (over: Partial<EvalScore> = {}): EvalScore => ({
  passed: true,
  failure: null,
  asks: 1,
  elements: 10,
  added: 10,
  changed: 0,
  removed: 0,
  errors: 0,
  warnings: 0,
  overlaps: 0,
  crossings: 0,
  behind: 0,
  lineCrossings: 0,
  borderRuns: 0,
  throughFrames: 0,
  throughShapes: 0,
  merges: 0,
  keptIds: 0,
  lostIds: 0,
  disturbed: 0,
  ...over,
});

describe('regressions', () => {
  it('holds when nothing got worse, a better score included', () => {
    expect(regressions('a', score({ crossings: 0 }), score({ crossings: 2 }))).toEqual([]);
  });

  it('names each thing that got worse', () => {
    expect(
      regressions(
        'a',
        score({
          passed: false,
          failure: 'ai_draw_unclean',
          errors: 1,
          overlaps: 1,
          crossings: 3,
          behind: 1,
          disturbed: 2,
          lineCrossings: 2,
          borderRuns: 1,
          throughFrames: 1,
          throughShapes: 1,
          merges: 1,
          keptIds: 4,
          lostIds: 1,
        }),
        score({ keptIds: 5 }),
      ),
    ).toEqual([
      'a: no longer passes (ai_draw_unclean)',
      'a: lost 1 element ids',
      'a: lint errors 0 → 1',
      'a: overlaps 0 → 1',
      'a: crossings 0 → 3',
      'a: arrows behind boxes 0 → 1',
      'a: elements disturbed 0 → 2',
      'a: line crossings 0 → 2',
      'a: lines along a frame border 0 → 1',
      'a: lines through a frame 0 → 1',
      'a: lines through a shape 0 → 1',
      'a: merging lines 0 → 1',
      'a: kept ids 5 → 4',
    ]);
  });

  it('asks for a baseline for a new case', () => {
    expect(regressions('new', score(), undefined)[0]).toContain('no baseline');
  });
});

describe('recordedAsker and startOf', () => {
  it('answers in order, then fails', async () => {
    const ask = recordedAsker(['one', 'two']);
    const request = { system: '', messages: [], maxTokens: 1, effort: 'low' as const };
    expect([await ask(request), await ask(request), await ask(request)]).toEqual([
      'one',
      'two',
      null,
    ]);
  });

  it('starts from the empty tab, the frame, or an earlier result, and refuses one not run yet', () => {
    const c = (from: string) => ({ from }) as EvalCase;
    const earlier: Tab = { id: 'x', name: 'X', elements: [] };
    expect(startOf(c('empty'), new Map()).elements).toEqual([]);
    expect(startOf(c('frame'), new Map()).elements[0]).toMatchObject({ shape: 'frame' });
    expect(startOf(c('done'), new Map([['done', earlier]]))).toBe(earlier);
    expect(() => startOf(c('later'), new Map())).toThrow('no result before it');
    // A template as drawn, its ids made stable so recorded answers may name its refs.
    const uml = startOf(c('template:uml-class'), new Map());
    expect(uml.elements.map((el) => el.id).slice(0, 3)).toEqual([
      'uml-class-1',
      'uml-class-2',
      'uml-class-3',
    ]);
    expect(startOf(c('template:uml-class'), new Map())).toEqual(uml);
    expect(JSON.stringify(uml)).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-/);
    expect(() => startOf(c('template:nope'), new Map())).toThrow('no template nope');
  });
});

describe('runCase', () => {
  it('scores a refusal as not passed, the tab unchanged', async () => {
    const start: Tab = { id: 't', name: 'T', elements: [] };
    const { score: s, tab } = await runCase(
      {
        id: 'x',
        family: 'flowchart',
        kind: 'create',
        prompt: 'p',
        from: 'empty',
        answers: ['nope'],
      },
      start,
    );
    expect(s).toMatchObject({ passed: false, failure: 'ai_draw_failed' });
    expect(fingerprints(tab)).toEqual(new Map());
  });
});
