import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { callModel, DEFAULT_CLAUDE_MODEL } from '@liveworkspace/ai';
import type { Tab } from '@livediagram/document';
import { runCase, startOf, type EvalFile } from './score';

// Re-records the eval's model answers against a real model (docs/specs/024-agents/ai-drawing.md "The eval"): every case
// runs the api's own plan with a person's own Anthropic key, and each answer the model gave is written back into
// cases.json, in order, repairs included. Never run in CI (no key there): it runs only as
// `ANTHROPIC_API_KEY=… pnpm --filter @livediagram/api ai-draw:record`, for a person to review the new answers (and,
// with `AI_DRAW_EVAL_UPDATE=1` on the eval, the baseline) before committing them.

const recording = process.env.AI_DRAW_RECORD === '1' && !!process.env.ANTHROPIC_API_KEY;

describe.skipIf(!recording)('recording the eval against a real model', () => {
  it('asks the model each case, keeping its answers', { timeout: 30 * 60_000 }, async () => {
    const path = join(__dirname, 'cases.json');
    const file = JSON.parse(readFileSync(path, 'utf8')) as EvalFile;
    const model = process.env.AI_DRAW_RECORD_MODEL ?? DEFAULT_CLAUDE_MODEL;
    const results = new Map<string, Tab>();
    for (const c of file.cases) {
      const answers: string[] = [];
      const { tab, score } = await runCase(c, startOf(c, results), async (request) => {
        try {
          const reply = await callModel({
            provider: 'anthropic',
            fetch,
            apiKey: process.env.ANTHROPIC_API_KEY!,
            model,
            request,
          });
          answers.push(reply.text);
          return reply.text;
        } catch {
          return null;
        }
      });
      c.answers = answers;
      results.set(c.id, tab);
      // Said as it goes, so a long run shows where it is.
      process.stdout.write(
        `${c.id}: ${score.passed ? 'passed' : score.failure} in ${score.asks}\n`,
      );
    }
    file.recordedBy = `${model}, recorded with pnpm --filter @livediagram/api ai-draw:record`;
    file.recordedAt = new Date().toISOString().slice(0, 10);
    writeFileSync(path, `${JSON.stringify(file, null, 2)}\n`);
    expect(file.cases.every((c) => c.answers.length > 0)).toBe(true);
  });
});
