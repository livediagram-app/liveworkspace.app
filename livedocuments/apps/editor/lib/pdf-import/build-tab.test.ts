// docs/specs/020-import-export/pdf-import.md "Each page becomes a picture".
import { describe, expect, it } from 'vitest';
import {
  articlesOf,
  layOutPages,
  pageKindOf,
  pagesOf,
  savableElements,
  type ImageElement,
} from '@livedocuments/document';
import type { ImportImageOutcome } from '../import-images';
import { buildPdfTab, type PdfPagePicture } from './build-tab';

const stored = (id: string): ImportImageOutcome => ({
  ok: true,
  imageId: id,
  width: 2048,
  height: 1152,
  kind: 'uploaded',
});
const slidePage = (id: string, alt = ''): PdfPagePicture => ({
  widthPt: 960,
  heightPt: 540,
  alt,
  outcome: stored(id),
});
const a4Page = (id: string): PdfPagePicture => ({
  widthPt: 595,
  heightPt: 842,
  alt: '',
  outcome: stored(id),
});

const images = (tab: { elements: unknown[] }) => tab.elements as ImageElement[];

describe('buildPdfTab', () => {
  it('makes a 16:9 slide page per page, each picture filling its page', () => {
    const tab = buildPdfTab([slidePage('a', 'Title slide'), slidePage('b')], 'slide', ' Deck ');
    const pages = pagesOf(tab);
    expect(tab.name).toBe('Deck');
    expect(tab.templateChosen).toBe(true);
    expect(tab.articles).toEqual({});
    expect(pages.map((p) => [pageKindOf(p), p.size])).toEqual([
      ['slide', 'slide'],
      ['slide', 'slide'],
    ]);
    const laid = layOutPages(pages);
    images(tab).forEach((img, i) => {
      expect({ x: img.x, y: img.y, width: img.width, height: img.height }).toEqual(laid[i]!.rect);
    });
    expect(images(tab).map((i) => [i.imageId, i.alt])).toEqual([
      ['a', 'Title slide'],
      ['b', undefined],
    ]);
    expect(images(tab)[0]).toMatchObject({
      type: 'image',
      naturalWidth: 2048,
      naturalHeight: 1152,
      aspectLocked: true,
    });
    // Everything it makes is what the api saves.
    expect(savableElements(tab.elements).dropped).toBe(0);
  });

  it('makes A4 article pages of one article, its writing one empty paragraph', () => {
    const tab = buildPdfTab([a4Page('a'), a4Page('b'), a4Page('c')], 'article', '');
    const pages = pagesOf(tab);
    expect(tab.name).toBe('Imported');
    expect(pages).toHaveLength(3);
    expect(new Set(pages.map((p) => p.flow)).size).toBe(1);
    // A4 is a page's size when it names none.
    expect(pages.every((p) => pageKindOf(p) === 'article' && (p.size ?? 'a4') === 'a4')).toBe(true);
    expect(pages[0]!.orientation).toBe('portrait');
    const flow = articlesOf(tab)[pages[0]!.flow!]!;
    expect(flow.blocks).toEqual([expect.objectContaining({ type: 'paragraph', runs: [] })]);
    const laid = layOutPages(pages);
    images(tab).forEach((img, i) => {
      const r = laid[i]!.rect;
      // A4 at 595 x 842 pt is the page's own shape, to the pixel.
      expect(Math.abs(img.width - r.width)).toBeLessThanOrEqual(2);
      expect(img.height).toBe(r.height);
    });
    expect(savableElements(tab.elements).dropped).toBe(0);
  });

  it('turns an article landscape when its first page is, and centres a page of another shape', () => {
    const tab = buildPdfTab([slidePage('a'), a4Page('b')], 'article', 'Mixed');
    const pages = pagesOf(tab);
    expect(pages.every((p) => p.orientation === 'landscape')).toBe(true);
    const laid = layOutPages(pages);
    const second = images(tab)[1]!;
    expect(second.height).toBe(laid[1]!.rect.height);
    expect(second.width).toBeLessThan(laid[1]!.rect.width);
    expect(
      Math.abs(second.x + second.width / 2 - (laid[1]!.rect.x + laid[1]!.rect.width / 2)),
    ).toBeLessThanOrEqual(1);
  });

  it('leaves a page whose picture was not stored as an empty placeholder', () => {
    const tab = buildPdfTab(
      [{ ...slidePage('a'), outcome: { ok: false, failure: 'gallery-full' } }],
      'slide',
      'x',
    );
    expect(images(tab)[0]!.imageId).toBeNull();
    expect(images(tab)[0]!.naturalWidth).toBeUndefined();
  });
});
