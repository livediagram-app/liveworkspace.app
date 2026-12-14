import { describe, expect, it } from 'vitest';
import { CONTINUOUS_PAGE_WIDTH, pagesOf, offersPageKindChoice } from '@liveknowledge/document';
import { blankPageTemplateOverrides } from './blank-page-templates';
import { buildTemplate } from './build-template';
import { templateCategory } from './template-categories';
import { isBlankTemplate } from './template-modes';
import { templateCanvasOverrides } from './template-canvas-overrides';
import { untitledNameForTemplate } from './templates';

// docs/specs/007-editor/start-diagramming.md "Groups".
describe('the blank knowledgebase', () => {
  it('opens on exactly one empty article page', () => {
    const o = templateCanvasOverrides('blank-article');
    expect(buildTemplate('blank-article', 0, 0)).toEqual([]);
    const pages = pagesOf(o);
    expect(pages).toHaveLength(1);
    expect(pages[0]!.kind).toBe('article');
    // Its kind is chosen, so it never asks What Is This Page For?.
    expect(offersPageKindChoice(pages, pages[0]!.id, 0)).toBe(false);
  });

  it('makes its page the way the kind choice makes it', () => {
    const article = blankPageTemplateOverrides('blank-article')!;
    // An article's page is the continuous page.
    expect(article.pages).toEqual([
      {
        id: 'page-1',
        orientation: 'portrait',
        size: 'fit',
        fit: { width: CONTINUOUS_PAGE_WIDTH, height: 240 },
        kind: 'article',
        flow: 'art-1',
      },
    ]);
    // Its writing: an empty Title and an empty paragraph.
    expect(article.articles?.['art-1']?.blocks).toEqual([
      expect.objectContaining({ type: 'paragraph', style: 'title', runs: [] }),
      expect.objectContaining({ type: 'paragraph', runs: [] }),
    ]);
  });

  it('is a blank: in no category, keeping the tab name rules of a blank', () => {
    expect(isBlankTemplate('blank-article')).toBe(true);
    expect(templateCategory('blank-article')).toBeNull();
    expect(untitledNameForTemplate('blank-article')).toBe('Untitled Knowledgebase');
  });

  it('answers nothing for a written template', () => {
    expect(blankPageTemplateOverrides('meeting-notes')).toBeUndefined();
  });
});
