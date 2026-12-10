// Re-records Describe a Document's eval set against a real model (docs/specs/007-editor/describe-a-document.md
// "Quality: the eval set"), for a person to run with their own key: never in CI, which scores the recorded replies
// without a model (src/document-drafts/eval/document-eval.test.ts). Each case is asked again step by step, through
// the route's own steps, its replies written back to its JSON file, and its score printed.
//
//   ANTHROPIC_API_KEY=sk-ant-... corepack pnpm --filter @livedocuments/api eval:record [case-id ...]
//   OPENAI_API_KEY=sk-... EVAL_MODEL=<model id> corepack pnpm --filter @livedocuments/api eval:record
//
// The key is read from the environment and sent only to its provider; it is never printed or written.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { callModel, type ModelRequest } from '@liveworkspace/ai';
import { EVAL_CASES, type EvalCase } from '../src/document-drafts/eval/cases';
import { scoreCase, scoreLine } from '../src/document-drafts/eval/score';
import type { DraftAsk } from '../src/page-drafts/page-draft-steps';
import { draftDocumentPage, draftOutline, draftRow } from '../src/document-drafts/steps';

const CASES_DIR = join(process.cwd(), 'src/document-drafts/eval/cases');

function caller() {
  const anthropic = process.env['ANTHROPIC_API_KEY'];
  const openai = process.env['OPENAI_API_KEY'];
  const model = process.env['EVAL_MODEL'];
  if (anthropic) return { provider: 'anthropic' as const, fetch, apiKey: anthropic, model };
  if (openai) return { provider: 'openai' as const, fetch, apiKey: openai, model };
  console.error(
    'Set ANTHROPIC_API_KEY or OPENAI_API_KEY (and EVAL_MODEL for another model) to record.',
  );
  process.exit(1);
}

/** A way of asking the real model that keeps every reply it gives, in order. */
function recording(): { ask: DraftAsk; replies: string[]; model: () => string } {
  const via = caller();
  const replies: string[] = [];
  let model = '';
  const ask: DraftAsk = async (request: ModelRequest) => {
    const reply = await callModel({ ...via, request });
    replies.push(reply.text);
    model = reply.model;
    return { text: reply.text, model: reply.model };
  };
  return { ask, replies, model: () => model };
}

async function record(c: EvalCase): Promise<EvalCase> {
  const outlineAsk = recording();
  const outlined = await draftOutline(outlineAsk.ask, c.kind, c.input);
  if (!('outline' in outlined)) throw new Error(`${c.id}: the outline came back unreadable`);
  const { outline } = outlined;
  const pages: string[][] = [];
  const used: string[] = [];
  for (let i = 0; i < outline.rows.length; i += 1) {
    const pageAsk = recording();
    const step = await draftDocumentPage(pageAsk.ask, c.kind, outline, i, used, c.input);
    if ('draft' in step && step.draft.kind === 'layout') used.push(step.draft.layout);
    pages.push(pageAsk.replies);
  }
  const rows: string[] = [];
  for (let i = 0; i < (c.replies.rows ?? []).length; i += 1) {
    const rowAsk = recording();
    await draftRow(rowAsk.ask, c.kind, c.input, outline, i);
    rows.push(...rowAsk.replies);
  }
  return {
    ...c,
    model: outlineAsk.model(),
    replies: { outline: outlineAsk.replies[0]!, ...(rows.length ? { rows } : {}), pages },
  };
}

const only = new Set(process.argv.slice(2));
for (const c of EVAL_CASES.filter((x) => only.size === 0 || only.has(x.id))) {
  const recorded = await record(c);
  writeFileSync(join(CASES_DIR, `${c.id}.json`), `${JSON.stringify(recorded, null, 2)}\n`);
  console.log(scoreLine(await scoreCase(recorded)));
}
