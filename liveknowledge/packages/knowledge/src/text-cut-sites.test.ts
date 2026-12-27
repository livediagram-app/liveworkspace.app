import { describe, expect, it } from 'vitest';
import { chooseAskPassages } from './ask-passages';
import { ASK_MAX_QUESTION_CHARS } from './ask-limits';
import { askRequest } from './ask-request';
import { parseConflictVerdicts } from './conflict-request';
import { cutMarkdown, markdownSection } from './page-markdown';
import { describe as describePage } from './publish/publish-writing';
import { PUBLISHED_DESCRIPTION_MAX } from './publish/publish-writing';

// Capped words are cut by the shared cutText (@liveworkspace/model-core/text-cut): a plain `slice` at the cap left half
// an emoji (a lone surrogate), drawn as a replacement box and stored as U+FFFD.
const LONE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
// Words whose emoji straddles `max`.
const over = (max: number) => `${'a'.repeat(max - 1)}😀 more`;

describe('words cut at their cap', () => {
  it.each<[string, () => string | undefined]>([
    ['a page’s Markdown, cut', () => cutMarkdown(over(50), 50).markdown],
    [
      'a published page’s description',
      () => describePage(over(PUBLISHED_DESCRIPTION_MAX - 1).replace(' ', 'x')),
    ],
  ])('never keep half an emoji: %s', (_what, made) => {
    const kept = made();
    expect(kept).toContain('aaaa');
    expect(kept).not.toMatch(LONE);
  });

  it('nor a question to the model, this turn’s or an earlier one’s', () => {
    const question = over(ASK_MAX_QUESTION_CHARS);
    const sent = askRequest({ question, passages: [], turns: [{ question, answer: 'Yes.' }] });
    for (const m of sent.messages) expect(m.content).not.toMatch(LONE);
  });

  it('nor a conflict’s question, which is stored', () => {
    const side = (id: string) => ({
      id,
      tab: id,
      textHash: id,
      title: id,
      headingPath: '',
      text: 'x',
    });
    const [found] = parseConflictVerdicts(
      `<pair number="1" verdict="conflict">${over(200)}</pair>`,
      [{ number: 1, changed: side('p1'), other: side('p2') }] as never,
    );
    expect(found!.question).toContain('aaaa');
    expect(found!.question).not.toMatch(LONE);
  });

  it('nor a passage cut to what is left of the budget', () => {
    const passage = { isTitle: false, text: over(300), trust: 'verified', rank: 1 };
    const [cut] = chooseAskPassages([passage] as never, 300);
    expect(cut!.passage.text).toHaveLength(299);
  });

  it('and a heading cut in a search answer’s path is found by it', () => {
    const long = over(120);
    const markdown = `# Top\n\n## ${long}\n\nHere.`;
    expect(markdownSection(markdown, `Top > ${'a'.repeat(119)}`)).toContain('Here.');
  });
});
