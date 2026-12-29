import { describe, expect, it } from 'vitest';
import { pagesOf, offersPageKindChoice } from '@livesites/design';
import { BLANK_PAGE_TEMPLATE_KINDS, blankPageTemplateOverrides } from './blank-page-templates';
import { buildTemplate } from './build-template';
import { templateCategory } from './template-categories';
import { isBlankTemplate, templateEditorMode } from './template-modes';
import { templateCanvasOverrides } from './template-canvas-overrides';
import { untitledNameForTemplate } from './templates';

// docs/specs/007-editor/start-diagramming.md "Recommended and groups".
const KINDS = Object.keys(BLANK_PAGE_TEMPLATE_KINDS) as (keyof typeof BLANK_PAGE_TEMPLATE_KINDS)[];

describe('blanks of a device', () => {
  it.each(KINDS)('%s opens in Pages on exactly one empty page of its kind', (kind) => {
    const o = templateCanvasOverrides(kind);
    expect(o.opensIn).toBe('pages');
    expect(templateEditorMode(kind)).toBe('pages');
    expect(buildTemplate(kind, 0, 0)).toEqual([]);
    const pages = pagesOf(o);
    expect(pages).toHaveLength(1);
    expect(pages[0]!.kind).toBe(BLANK_PAGE_TEMPLATE_KINDS[kind]);
    // Its kind is chosen, so it never asks What Is This Page For?.
    expect(offersPageKindChoice(pages, pages[0]!.id, 0)).toBe(false);
  });

  it('makes each page the way the kind choice makes it', () => {
    expect(blankPageTemplateOverrides('blank-wireframe-browser')!.pages).toEqual([
      {
        id: 'page-1',
        orientation: 'portrait',
        size: 'device',
        kind: 'wireframe',
        device: 'browser',
      },
    ]);
  });

  it('are blanks: in no category, keeping the tab name rules of a blank', () => {
    for (const kind of KINDS) {
      expect(isBlankTemplate(kind)).toBe(true);
      expect(templateCategory(kind)).toBeNull();
    }
    expect(untitledNameForTemplate('blank-wireframe-browser')).toBe('Untitled Desktop Page');
  });

  it('answers nothing for any other template', () => {
    expect(blankPageTemplateOverrides('blank')).toBeUndefined();
    expect(blankPageTemplateOverrides('wireframe-portfolio')).toBeUndefined();
    expect(templateCanvasOverrides('blank').pages).toBeUndefined();
  });
});
