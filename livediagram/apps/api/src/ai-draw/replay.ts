// Draw with AI with no model, for local development (docs/specs/024-agents/ai-drawing.md "Trying it locally"; blueprint
// ai-drawing.md "Replay"): with AI_DRAW_REPLAY=1 on a localhost api, a prompt is answered from the eval's recorded
// answers (the case whose prompt it is), so the whole editor flow (preview, Accept, the changeset, Undo, a second
// person watching) can be tried without a key, built-in AI or credits. The fixture is read only when replay is on.
import type { AiDrawAsker } from './plan';

/** Whether this api replays: the var set, on a localhost origin only. */
export function replaysAiDraw(env: { AI_DRAW_REPLAY?: string; APP_BASE_URL?: string }): boolean {
  return (
    env.AI_DRAW_REPLAY === '1' &&
    /^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(env.APP_BASE_URL ?? '')
  );
}

const norm = (text: string) => text.toLowerCase().replace(/\s+/g, ' ').trim();

/** The asker for a prompt: the recorded answers of the case with that prompt (case and spacing aside); with none, an
 *  answer that says which prompts it knows. */
export async function replayAsker(prompt: string): Promise<AiDrawAsker> {
  const { default: file } = (await import('./eval/cases.json')) as {
    default: { cases: { prompt: string; answers: string[] }[] };
  };
  const found = file.cases.find((c) => norm(c.prompt) === norm(prompt));
  const answers = found?.answers ?? [
    JSON.stringify({
      reply: `Replay knows only the eval's prompts, such as "${file.cases[0]!.prompt}".`,
      summary: '',
    }),
  ];
  let n = 0;
  return async () => answers[n++] ?? null;
}
