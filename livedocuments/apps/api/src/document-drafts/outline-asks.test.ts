import { describe, expect, it } from 'vitest';
import type { DocumentDraftInput, DraftOutline } from '@livedocuments/api-schema';
import {
  brief,
  outlineLines,
  outlineRequest,
  readOutline,
  readRow,
  rowRequest,
} from './outline-asks';

// docs/specs/007-editor/describe-a-document.md "Describe" and "Outline": the person's words and choices as the model
// reads them, and every reply read as data.
const input = (over: Partial<DocumentDraftInput> = {}): DocumentDraftInput => ({
  prompt: 'Our offsite',
  pages: null,
  ...over,
});

const OUTLINE: DraftOutline = {
  title: 'Offsite',
  summary: '',
  style: 'workshop',
  rows: [
    { title: 'Welcome', points: ['Two days'] },
    { title: 'Plan', points: [] },
  ],
};

describe('brief', () => {
  it('fences the words and says the length: chosen, or exact', () => {
    expect(brief('slide', input())).toContain('about 6');
    expect(brief('article', input({ pages: 4 }))).toContain('Length: exactly 4 sections.');
  });

  it('adds the audience and a tone other than Auto', () => {
    const text = brief('infographic', input({ audience: 'Parents', tone: 'friendly' }));
    expect(text).toContain('<audience>');
    expect(text).toContain('Tone: warm and friendly.');
    expect(brief('slide', input({ tone: 'auto' }))).not.toContain('Tone:');
  });
});

describe('outlineRequest', () => {
  it.each(['slide', 'article', 'infographic'] as const)(
    'asks for a %s outline in JSON, offering the styles',
    (kind) => {
      const request = outlineRequest(kind, input());
      expect(request.messages[0]!.content).toContain('<styles>');
      expect(request.system).toContain(
        kind === 'slide' ? 'title slide' : kind === 'article' ? 'sections' : 'one page',
      );
    },
  );
});

describe('readOutline', () => {
  const read = (reply: unknown, over: Partial<DocumentDraftInput> = {}) =>
    readOutline('slide', typeof reply === 'string' ? reply : JSON.stringify(reply), input(over));

  it('reads the title, summary, a recipe style and rows', () => {
    expect(
      read({ title: 'Offsite', summary: 'Away', style: 'workshop', rows: OUTLINE.rows }),
    ).toEqual({
      outline: { ...OUTLINE, summary: 'Away' },
    });
  });

  it('is off topic for a null title, unreadable for no JSON or no rows', () => {
    expect(read({ title: null })).toEqual({ offTopic: true });
    expect(read('nope')).toEqual({ unreadable: true });
    expect(read({ title: 'x', rows: [{ title: 'TBD' }, 'x'] })).toEqual({ unreadable: true });
  });

  it('keeps at most the pages asked, drops placeholder points, and falls back for title and style', () => {
    const got = read(
      {
        title: '[Insert title]',
        summary: 'TBD',
        style: 'nonsense',
        rows: [
          { title: 'One', points: ['Real', 'N/A', 4] },
          { title: 'Two' },
          { title: 'Three', points: [] },
        ],
      },
      { pages: 2 },
    );
    expect('outline' in got && got.outline).toMatchObject({
      title: 'One',
      summary: '',
      rows: [
        { title: 'One', points: ['Real'] },
        { title: 'Two', points: [] },
      ],
    });
    expect('outline' in got && got.outline.style).toBeTruthy();
  });
});

describe('a row again', () => {
  it('marks the row to write in the outline it shows', () => {
    expect(outlineLines(OUTLINE, 1)).toContain('2. Plan <- write this row again');
    expect(outlineLines(OUTLINE)).not.toContain('<-');
    expect(rowRequest('slide', input(), OUTLINE, 0).messages[0]!.content).toContain(
      '1. Welcome <- write this row again',
    );
  });

  it('reads the row, or unreadable', () => {
    expect(readRow('{"title":"New","points":["a"]}', 'x')).toEqual({
      row: { title: 'New', points: ['a'] },
    });
    expect(readRow('{"points":["a"]}', 'x')).toEqual({ unreadable: true });
  });
});
