import { describe, expect, it } from 'vitest';
import type { DraftOutline } from '@livedocuments/api-schema';
import type { DraftAsk } from '../page-drafts/page-draft-steps';
import { replay } from './recorded';
import {
  draftDocumentPage,
  draftOutline,
  draftRow,
  layoutOffer,
  rowPrompt,
  sectionRequest,
} from './steps';

// docs/specs/007-editor/describe-a-document.md "The pages": each row made on a layout the document does not hold,
// a third of them bullet lists at most, a slide with its notes, an article's section under its own heading.
const OUTLINE: DraftOutline = {
  title: 'Offsite',
  summary: 'Two days away',
  style: 'workshop',
  rows: [
    { title: 'Welcome', points: ['Two days'] },
    { title: 'Plan', points: [] },
    { title: 'Thanks', points: [] },
  ],
};

const refused: DraftAsk = async () => ({ refused: new Response(null, { status: 503 }) });

describe('rowPrompt', () => {
  it('places the row in the whole: the opening, the body and the close', () => {
    expect(rowPrompt('slide', OUTLINE, 0)).toContain('the opening slide');
    expect(rowPrompt('slide', OUTLINE, 0)).toContain('Two days away');
    expect(rowPrompt('slide', OUTLINE, 1)).toContain('a slide in the body of the deck');
    expect(rowPrompt('slide', OUTLINE, 2)).toContain('the closing slide');
    expect(rowPrompt('infographic', OUTLINE, 0)).toContain('the first page');
    expect(rowPrompt('infographic', OUTLINE, 1)).toContain('a page in the body');
    expect(rowPrompt('infographic', OUTLINE, 2)).toContain('the last page');
    expect(rowPrompt('article', OUTLINE, 1)).toContain('a section');
    expect(rowPrompt('article', OUTLINE, 1)).not.toContain('Key points');
  });
});

describe('layoutOffer', () => {
  it('leaves out layouts used, and bullet lists once a third of the pages are lists', () => {
    expect(layoutOffer('slide', [], 6)).toMatchObject({ last: null, pictures: false });
    expect(layoutOffer('slide', ['slide-key-points'], 6).lists).toBeUndefined();
    expect(layoutOffer('slide', ['slide-key-points', 'slide-questions-answers'], 6).lists).toBe(
      false,
    );
    expect(layoutOffer('slide', ['slide-key-points'], 2).lists).toBe(false);
    expect([...layoutOffer('slide', ['agenda'], 6).exclude!]).toEqual(['agenda']);
  });
});

describe('sectionRequest', () => {
  it('marks the section, with the audience and a tone other than Auto', () => {
    const request = sectionRequest(OUTLINE, 1, { audience: 'New starters', tone: 'formal' });
    expect(request.messages[0]!.content).toContain('2. Plan <- write this section');
    expect(request.messages[0]!.content).toContain('<audience>');
    expect(request.system).toContain('Write formally and precisely.');
    expect(sectionRequest(OUTLINE, 0, { tone: 'auto' }).system).not.toContain('Write ');
  });
});

describe('the steps', () => {
  it('passes a refusal on for the outline, a row and a page', async () => {
    expect(await draftOutline(refused, 'slide', { prompt: 'x', pages: null })).toHaveProperty(
      'refused',
    );
    expect(
      await draftRow(refused, 'slide', { prompt: 'x', pages: null }, OUTLINE, 0),
    ).toHaveProperty('refused');
    expect(await draftDocumentPage(refused, 'article', OUTLINE, 0, [])).toHaveProperty('refused');
  });

  it('makes a slide with notes, told the audience and tone', async () => {
    const asks: string[] = [];
    let n = 0;
    const replies = [
      '{"category":"highlights"}',
      '{"layout":"slide-key-takeaway"}',
      '{"title":"Hi","subtitle":"There","notes":"Say hello."}',
    ];
    const step = await draftDocumentPage(
      async (r) => {
        asks.push(JSON.stringify(r.messages[0]!.content));
        return { text: replies[n++]!, model: 'm' };
      },
      'slide',
      OUTLINE,
      1,
      ['slide-cover'],
      { audience: 'Everyone', tone: 'bold' },
    );
    expect(step).toMatchObject({ draft: { layout: 'slide-key-takeaway' }, notes: 'Say hello.' });
    // Both the category's ask and the layout's carry the audience and tone.
    for (const ask of asks.slice(0, 2)) {
      expect(ask).toContain('For: Everyone');
      expect(ask).toContain('Write boldly and with confidence.');
    }
    expect(asks).toHaveLength(3);
  });

  it('makes an infographic page without notes', async () => {
    const step = await draftDocumentPage(
      replay(
        [
          '{"category":"highlights"}',
          '{"layout":"did-you-know"}',
          '{"cards":[{"figure":"3,000","caption":"years honey keeps in a sealed jar.","detail":"Honey keeps."}],"notes":"x"}',
        ],
        'm',
      ),
      'infographic',
      OUTLINE,
      0,
      [],
    );
    expect(step).toMatchObject({ draft: { layout: 'did-you-know' } });
    expect(step).not.toHaveProperty('notes');
  });
});
