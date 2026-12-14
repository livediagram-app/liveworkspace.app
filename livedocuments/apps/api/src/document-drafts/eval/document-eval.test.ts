import { describe, expect, it } from 'vitest';
import { EVAL_CASES, type EvalCase } from './cases';
import { casePasses, draftCase, scoreCase, scoreLine } from './score';
import { draftCatalogue } from '../../page-drafts/page-draft-asks';

// docs/specs/007-editor/describe-a-document.md "Quality: the eval set": every case's recorded replies run through the
// outline, page, build and fit code, scored without a model. A change to any of them that leaves a page over its box,
// empty, repeated or missing fails here.
describe('the Describe a Document eval set', () => {
  it('holds at least 20 described requests and 5 pasted documents, of every kind', () => {
    expect(EVAL_CASES.filter((c) => c.source === 'described').length).toBeGreaterThanOrEqual(20);
    expect(EVAL_CASES.filter((c) => c.source === 'pasted').length).toBeGreaterThanOrEqual(5);
    expect(new Set(EVAL_CASES.map((c) => c.kind))).toEqual(
      new Set(['slide', 'infographic', 'article']),
    );
    expect(new Set(EVAL_CASES.map((c) => c.id)).size).toBe(EVAL_CASES.length);
  });

  it('leads each kind with the document a local Worker answers with', () => {
    const first = (kind: string) => EVAL_CASES.find((c) => c.kind === kind)!;
    expect(first('slide').replies.pages).toHaveLength(10);
    expect(first('article').replies.pages.length).toBeGreaterThanOrEqual(5);
  });

  it.each(EVAL_CASES.map((c) => [c.id, c] as const))(
    '%s builds every page on varied layouts, nothing over its box or empty',
    async (_id, c) => {
      const score = await scoreCase(c);
      expect(casePasses(score), scoreLine(score)).toBe(true);
    },
  );

  // Work Tracker 1767: a laid-out page's replies start with its category, and the layout it lands on is that category's.
  it.each(EVAL_CASES.filter((c) => c.kind !== 'article').map((c) => [c.id, c] as const))(
    '%s picks a category, then lands on a layout of it',
    async (_id, c) => {
      const drafted = await draftCase(c);
      if ('failure' in drafted) throw new Error(drafted.failure);
      const catalogue = draftCatalogue(c.kind as 'slide' | 'infographic');
      drafted.pages.forEach((p, i) => {
        const asked = JSON.parse(c.replies.pages[i]![0]!) as { category?: string };
        const layout = p.draft.kind === 'layout' ? p.draft.layout : null;
        expect(catalogue.find((l) => l.id === layout)?.categoryId, `row ${i + 1}`).toBe(
          asked.category,
        );
      });
    },
  );

  // The scorer itself: a case broken the ways a regression would break it is failed, each for its reason.
  const deck = EVAL_CASES.find((c) => c.id === 'slide-book-club')!;
  const broken = (replies: Partial<EvalCase['replies']>): EvalCase => ({
    ...deck,
    replies: { ...deck.replies, ...replies },
  });

  it('fails a case whose outline is unreadable', async () => {
    const score = await scoreCase(broken({ outline: 'not json' }));
    expect(score.failure).toBe('outline unreadable');
    expect(casePasses(score)).toBe(false);
    expect(scoreLine(score)).toContain('FAIL outline unreadable');
  });

  it('fails a case with a row it has no replies for', async () => {
    const score = await scoreCase(broken({ pages: deck.replies.pages.slice(0, 2) }));
    expect(score.failure).toBe('no replies for row 3');
  });

  it('fails a case whose page is not drafted', async () => {
    const pages = deck.replies.pages.map((p, i) => (i === 1 ? ['{"layout": null}'] : p));
    expect((await scoreCase(broken({ pages }))).failure).toBe('row 2 not drafted');
  });

  it('fails slides without speaker notes', async () => {
    const pages = deck.replies.pages.map(([category, layout, fill]) => {
      const { notes: _notes, ...rest } = JSON.parse(fill!) as Record<string, unknown>;
      return [category!, layout!, JSON.stringify(rest)];
    });
    const score = await scoreCase(broken({ pages }));
    expect(score.missingNotes).toBe(deck.replies.pages.length);
    expect(scoreLine(score)).toContain('slides without notes');
  });

  it('cuts words too long for their box rather than letting them run over', async () => {
    const long = Array.from({ length: 120 }, (_, i) => `word${i}`).join(' ');
    const pages = deck.replies.pages.map((p, i) =>
      i === 2
        ? [p[0]!, p[1]!, JSON.stringify({ title: long, subtitle: long, notes: 'Say it.' })]
        : p,
    );
    const score = await scoreCase(broken({ pages }));
    expect(score.findings).toEqual([]);
    expect(score.cut).toBeGreaterThan(0);
    expect(scoreLine(score)).toMatch(/pass \(4 pages, \d+ cut\)/);
  });
});
