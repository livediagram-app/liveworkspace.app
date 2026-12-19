import { describe, expect, it } from 'vitest';
import { newFlashcardPage, newSlidePage, type Tab } from '@livedocuments/document';
import { importFormatsFor, pdfKindFor } from './import-formats';

const tab = (pages: unknown[] | undefined, elements: unknown[] = []) =>
  ({ id: 't', name: 'T', elements, ...(pages ? { pages } : {}) }) as unknown as Tab;

describe('importFormatsFor: Import offers each format on its own kind of tab', () => {
  it('offers every format on an empty tab, which the import then gives its kind', () => {
    expect(importFormatsFor(tab(undefined))).toEqual([
      'json',
      'markdown',
      'word',
      'powerpoint',
      'pdf',
    ]);
    expect(importFormatsFor(tab([{ id: 'p', orientation: 'portrait' }]))).toEqual([
      'json',
      'markdown',
      'word',
      'powerpoint',
      'pdf',
    ]);
  });

  it('offers Markdown and Word on an article, PowerPoint on a slide deck', () => {
    expect(
      importFormatsFor(tab([{ id: 'a', orientation: 'portrait', kind: 'article', flow: 'f' }])),
    ).toEqual(['json', 'markdown', 'word', 'pdf']);
    expect(importFormatsFor(tab([newSlidePage('s')]))).toEqual(['json', 'powerpoint', 'pdf']);
  });

  it('offers JSON alone on an infographic or flashcards, and on an unchosen page with something on it', () => {
    expect(
      importFormatsFor(tab([{ id: 'i', orientation: 'portrait', kind: 'infographic' }])),
    ).toEqual(['json']);
    expect(importFormatsFor(tab([newFlashcardPage('c', 'f')]))).toEqual(['json']);
    expect(importFormatsFor(tab([{ id: 'p', orientation: 'portrait' }], [{ id: 'x' }]))).toEqual([
      'json',
    ]);
  });
});

// docs/specs/020-import-export/pdf-import.md "Slides or an article".
describe('pdfKindFor: what a PDF makes on this tab', () => {
  it('lets an empty tab choose', () => {
    expect(pdfKindFor(tab(undefined))).toBe('choose');
    expect(pdfKindFor(tab([{ id: 'p', orientation: 'portrait' }]))).toBe('choose');
  });

  it('keeps an article’s or a slide deck’s kind', () => {
    expect(
      pdfKindFor(tab([{ id: 'a', orientation: 'portrait', kind: 'article', flow: 'f' }])),
    ).toBe('article');
    expect(pdfKindFor(tab([newSlidePage('s')]))).toBe('slide');
  });

  it('makes nothing on a tab that takes no PDF', () => {
    expect(pdfKindFor(tab([{ id: 'i', orientation: 'portrait', kind: 'infographic' }]))).toBeNull();
    expect(pdfKindFor(tab([newFlashcardPage('c', 'f')]))).toBeNull();
  });
});
