import { describe, expect, it } from 'vitest';
import { replayAsker, replaysAiDraw } from './replay';

// Replay for local development (blueprint ai-drawing.md "Replay").

const request = { system: '', messages: [], maxTokens: 1, effort: 'low' as const };

describe('replaysAiDraw', () => {
  it('replays only with the var set on a localhost origin', () => {
    expect(replaysAiDraw({ AI_DRAW_REPLAY: '1', APP_BASE_URL: 'http://localhost:3100' })).toBe(
      true,
    );
    expect(replaysAiDraw({ AI_DRAW_REPLAY: '1', APP_BASE_URL: 'http://127.0.0.1:3720' })).toBe(
      true,
    );
    expect(replaysAiDraw({ AI_DRAW_REPLAY: '1', APP_BASE_URL: 'https://livediagram.app' })).toBe(
      false,
    );
    expect(replaysAiDraw({ AI_DRAW_REPLAY: '1', APP_BASE_URL: 'http://localhost.evil.com' })).toBe(
      false,
    );
    expect(replaysAiDraw({ AI_DRAW_REPLAY: '1' })).toBe(false);
    expect(replaysAiDraw({ APP_BASE_URL: 'http://localhost:3100' })).toBe(false);
  });
});

describe('replayAsker', () => {
  it("answers a known prompt with its case's recorded answers, in order, then fails", async () => {
    const ask = await replayAsker('  a LOGIN flow with error handling ');
    expect(JSON.parse((await ask(request))!)).toMatchObject({ summary: 'Draw sign-in flow' });
    expect(await ask(request)).toBeNull();
  });

  it('says which prompts it knows for any other', async () => {
    const ask = await replayAsker('draw a cat');
    expect((JSON.parse((await ask(request))!) as { reply: string }).reply).toContain(
      'Replay knows only',
    );
  });
});
