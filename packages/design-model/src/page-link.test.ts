import { describe, expect, it } from 'vitest';
import { createShape } from './shape-factory';
import type { Element } from './index';
import type { Page } from './testing/model';
import { isWellFormedLinkField, PAGE_LINK_ID_MAX } from './page-link';
import { elementValidationIssue, isValidTab } from './validate';

// docs/specs/007-editor/wireframe-pages.md "Clickable prototypes".
const pages: Page[] = [
  { id: 'page-1', orientation: 'portrait', kind: 'wireframe' },
  { id: 'page-2', orientation: 'portrait', kind: 'wireframe', name: '  Checkout  ' },
];

describe('the stored link field', () => {
  it('checks only the screen kinds, leaving the others as lenient as they were', () => {
    expect(isWellFormedLinkField({ kind: 'url', url: 42 })).toBe(true);
    expect(isWellFormedLinkField({ kind: 'diagram', diagramId: 'd' })).toBe(true);
    expect(isWellFormedLinkField('not a link')).toBe(true);
    expect(isWellFormedLinkField({ kind: 'page', pageId: 'page-1' })).toBe(true);
    expect(isWellFormedLinkField({ kind: 'page', pageId: 'page-1', transition: 'slide' })).toBe(
      true,
    );
    expect(isWellFormedLinkField({ kind: 'back' })).toBe(true);
    expect(isWellFormedLinkField({ kind: 'back', transition: 'dissolve' })).toBe(true);
    expect(isWellFormedLinkField({ kind: 'page' })).toBe(false);
    expect(isWellFormedLinkField({ kind: 'page', pageId: '' })).toBe(false);
    expect(isWellFormedLinkField({ kind: 'page', pageId: 7 })).toBe(false);
    expect(isWellFormedLinkField({ kind: 'page', pageId: 'p'.repeat(PAGE_LINK_ID_MAX) })).toBe(
      true,
    );
    expect(isWellFormedLinkField({ kind: 'page', pageId: 'p'.repeat(PAGE_LINK_ID_MAX + 1) })).toBe(
      false,
    );
    expect(isWellFormedLinkField({ kind: 'back', transition: 'wipe' })).toBe(false);
    expect(isWellFormedLinkField({ kind: 'page', pageId: 'p', transition: null })).toBe(false);
  });

  it('refuses a malformed screen link naming the field, on a box and on an arrow', () => {
    const box = { ...createShape('square', 0, 0), id: 'b' } as Element;
    expect(elementValidationIssue({ ...box, link: { kind: 'page', pageId: 'page-1' } })).toBe(null);
    expect(elementValidationIssue({ ...box, link: { kind: 'back', transition: 'x' } })).toEqual(
      expect.objectContaining({ field: 'link' }),
    );
    const arrow = {
      id: 'a',
      type: 'arrow',
      from: { kind: 'free', x: 0, y: 0 },
      to: { kind: 'free', x: 10, y: 0 },
      link: { kind: 'page' },
    };
    expect(elementValidationIssue(arrow)?.field).toBe('link');
  });

  it('keeps a tab whose link points at a deleted page valid: it reads as broken', () => {
    const box = { ...createShape('square', 0, 0), id: 'b' } as Element;
    const tab = {
      id: 't',
      name: 'Screens',
      pages,
      elements: [{ ...box, link: { kind: 'page', pageId: 'deleted' } }],
    };
    expect(isValidTab(tab)).toBe(true);
  });
});
