import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { EVAL_FAMILIES, regressions, runEval, type EvalFile, type EvalScore } from './score';

// Draw with AI's eval in CI (docs/specs/024-agents/ai-drawing.md "The eval"; blueprint ai-drawing.md "The eval"): every
// checked-in prompt runs through the api's own plan, repair, gate and write with its recorded model answers, and each
// result is scored against the committed baseline. A change to the layout, the repair, the gate or the apply that makes
// any case worse fails here. `AI_DRAW_EVAL_UPDATE=1` writes the baseline again, for a change that makes cases better.

const here = join(__dirname);
const file = JSON.parse(readFileSync(join(here, 'cases.json'), 'utf8')) as EvalFile;
const baselinePath = join(here, 'baseline.json');
const baseline = JSON.parse(readFileSync(baselinePath, 'utf8')) as Record<string, EvalScore>;

describe('the eval set', () => {
  it('holds at least 40 prompts, create and edit, in every family', () => {
    expect(file.cases.length).toBeGreaterThanOrEqual(40);
    for (const family of EVAL_FAMILIES) {
      const of = file.cases.filter((c) => c.family === family);
      expect(
        of.some((c) => c.kind === 'create'),
        `${family} create`,
      ).toBe(true);
      expect(
        of.some((c) => c.kind === 'edit'),
        `${family} edit`,
      ).toBe(true);
    }
    expect(new Set(file.cases.map((c) => c.id)).size).toBe(file.cases.length);
    expect(file.recordedBy).toBeTruthy();
  });
});

describe('the eval scores', () => {
  it('holds every case to its baseline', { timeout: 120_000 }, async () => {
    const scores = await runEval(file);
    if (process.env.AI_DRAW_EVAL_UPDATE === '1') {
      writeFileSync(baselinePath, `${JSON.stringify(Object.fromEntries(scores), null, 2)}\n`);
      return;
    }
    const worse = [...scores].flatMap(([id, score]) => regressions(id, score, baseline[id]));
    expect(worse).toEqual([]);
    // What the set shows, whatever the baseline: every case passes the gate, no result has a lint error, and an edit
    // keeps every element it did not remove under its own id.
    const failing = [...scores]
      .filter(([, s]) => !s.passed)
      .map(([id, s]) => `${id}: ${s.failure}`);
    expect(failing).toEqual([]);
    expect([...scores].filter(([, s]) => s.errors > 0).map(([id]) => id)).toEqual([]);
    expect([...scores].filter(([, s]) => s.lostIds > 0).map(([id]) => id)).toEqual([]);
    // And every result reads clean to the layout measure: no two lines cross, none runs along a frame's border,
    // through a frame or shape it does not join, or into another's path.
    const untidy = [...scores]
      .filter(
        ([, s]) =>
          s.lineCrossings + s.borderRuns + s.throughFrames + s.throughShapes + s.merges > 0,
      )
      .map(([id]) => id);
    expect(untidy).toEqual([]);
    // The 50-element diagram is edited.
    const big = file.cases.find(
      (c) => c.kind === 'create' && (scores.get(c.id)?.elements ?? 0) >= 50,
    );
    expect(big, 'a create of 50 elements or more').toBeDefined();
    expect(file.cases.some((c) => c.kind === 'edit' && c.from === big!.id)).toBe(true);
  });
});
