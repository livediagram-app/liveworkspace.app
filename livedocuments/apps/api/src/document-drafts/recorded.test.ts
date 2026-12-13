import { describe, expect, it } from 'vitest';
import type { ModelRequest } from '@liveworkspace/ai';
import type { AiDraft } from '@liveworkspace/ask/server';
import { EVAL_CASES } from './eval/cases';
import { caseFor, recordedPageAi, recordedStepAi, replay, RECORDED_PROVIDER } from './recorded';

// docs/specs/007-editor/describe-a-document.md "Quality: the eval set": the recorded replies, handed back in order,
// answer a local Worker's requests and cost nothing.
const request: ModelRequest = {
  system: '',
  messages: [{ role: 'user', content: 'x' }],
  maxTokens: 10,
  effort: 'low',
};

// The reply an ask hands back, read as the JSON it holds.
const replyOf = async (ai: AiDraft): Promise<Record<string, unknown>> =>
  JSON.parse(((await ai.ask(request)) as { text: string }).text) as Record<string, unknown>;

describe('replay', () => {
  it('hands back the replies in order, then the last again', async () => {
    const ask = replay(['a', 'b'], 'm');
    const texts = [];
    for (let i = 0; i < 3; i += 1) texts.push(await ask(request));
    expect(texts).toEqual([
      { text: 'a', model: 'm' },
      { text: 'b', model: 'm' },
      { text: 'b', model: 'm' },
    ]);
    expect(await replay([], 'm')(request)).toEqual({ text: '', model: 'm' });
  });
});

describe('caseFor', () => {
  it('answers with the case of those very words, else the kind’s first', () => {
    const pasted = EVAL_CASES.find((c) => c.id === 'slide-pasted-report')!;
    expect(caseFor('slide', `  ${pasted.input.prompt} `)).toBe(pasted);
    expect(caseFor('slide', 'Anything').id).toBe('slide-all-hands-ten');
    expect(caseFor('article', null).id).toBe('article-four-day-week');
  });
});

describe('recordedStepAi', () => {
  it('answers each step from the case, spending nothing', async () => {
    const outline = recordedStepAi('slide', null, 'outline');
    expect(outline.provider).toBe(RECORDED_PROVIDER);
    expect(await outline.charge(1)).toBeNull();
    expect((await replyOf(outline))['rows']).toHaveLength(10);
    const page = await recordedStepAi('slide', null, 'page', 12).ask(request);
    expect((page as { text: string }).text).toBe(EVAL_CASES[0]!.replies.pages[2]![0]);
  });

  it('answers Regenerate from its recorded row, else the outline’s row of that place', async () => {
    const own = await replyOf(recordedStepAi('slide', null, 'row', 0));
    expect((own['points'] as string[])[0]).toBe('Quarterly all-hands, Q3 2026');
    const fallback = await replyOf(recordedStepAi('infographic', null, 'row', 1));
    expect(fallback['title']).toBe('By the numbers');
  });
});

describe('recordedPageAi', () => {
  it('lays a slide or an infographic page from the kind’s first case', async () => {
    // Its category first, then its layout (Work Tracker 1767).
    const ai = recordedPageAi('slide', 'Anything');
    expect(await replyOf(ai)).toEqual({ category: 'highlights' });
    expect(await replyOf(ai)).toEqual({ layout: 'slide-key-takeaway' });
  });

  it('writes an article from the article case’s sections, and a card from its first paragraph', async () => {
    const article = await replyOf(recordedPageAi('article', 'x'));
    expect(article['title']).toBe('Our Four-Day Week Trial');
    expect(String(article['markdown']).split('\n\n').length).toBeGreaterThan(5);
    const card = await replyOf(recordedPageAi('flashcard', 'x'));
    expect(card['markdown']).not.toContain('\n\n');
  });
});
