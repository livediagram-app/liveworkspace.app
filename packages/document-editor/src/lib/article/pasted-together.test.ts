import { createShape, isBoxed, type Element } from '@liveworkspace/document-model';
import { describe, expect, it } from 'vitest';
import {
  copiedFromTab,
  notePastedOnCanvas,
  pastedTogether,
  takePastedOnCanvas,
  titleEnd,
} from './pasted-together';

const box = (id: string, x: number, y: number, more: object = {}) =>
  ({ ...createShape('square', x, y), id, width: 40, height: 40, ...more }) as Element;
const ids = (...list: string[]) => new Set(list);

describe('what the canvas’s paste put down', () => {
  it('is told once, to the edit that added it', () => {
    const pasted = { ids: ids('a', 'b'), fromHere: false };
    notePastedOnCanvas(pasted);
    expect(takePastedOnCanvas(['b'])).toBe(pasted);
    expect(takePastedOnCanvas(['b'])).toBeNull();
    notePastedOnCanvas(pasted);
    expect(takePastedOnCanvas(['c'])).toBeNull();
    expect(takePastedOnCanvas(['a'])).toBeNull();
  });
});

describe('copiedFromTab', () => {
  const tab = { id: 't', elements: [box('a', 0, 0)] };

  it('is so while what was copied stands on the tab, or when this window copied it there', () => {
    expect(copiedFromTab([box('a', 9, 9), box('z', 0, 0)], tab, null)).toBe(true);
    const cut = [box('gone', 0, 0)];
    expect(copiedFromTab(cut, tab, { tabId: 't', ids: ids('gone', 'more') })).toBe(true);
  });

  it('is not for another tab’s copy, nor for one this window did not make', () => {
    const copied = [box('x', 0, 0)];
    expect(copiedFromTab(copied, tab, null)).toBe(false);
    expect(copiedFromTab(copied, tab, { tabId: 'other', ids: ids('x') })).toBe(false);
    expect(copiedFromTab(copied, tab, { tabId: 't', ids: ids('y') })).toBe(false);
  });
});

describe('pastedTogether', () => {
  const members = (els: readonly Element[], r: { y: number; height: number }) =>
    new Set(els.filter((e) => isBoxed(e) && e.y >= r.y && e.y < r.y + r.height).map((e) => e.id));
  const at = (y: number, flow?: string) => ({
    ...(flow ? { flow } : {}),
    rect: { x: 0, y, width: 400, height: 500 },
  });
  const docs = { f: { blocks: [] }, g: { blocks: [] } };
  const pages = [at(0, 'f'), at(600, 'g'), at(1_200), at(1_800, 'missing')];
  const pasted = { ids: ids('a', 'b', 'note'), fromHere: false };
  const take = (els: Element[], note: Parameters<typeof pastedTogether>[0] = pasted) =>
    pastedTogether(note, els, pages, docs, members);

  it('is all of it, in the article its middle is on, a comment’s marker and the rest left out', () => {
    const marker = { ...box('note', 0, 100), type: 'article-note' } as unknown as Element;
    expect(take([box('a', 0, 620), box('b', 300, 700), marker, box('c', 0, 0)])).toEqual({
      flow: 'g',
      ids: ['a', 'b'],
    });
  });

  it('is in the first article any of it is on when its middle is on none', () => {
    expect(take([box('a', 2_000, 300), box('b', 3_000, 900)])).toEqual({
      flow: 'f',
      ids: ['a', 'b'],
    });
    expect(take([box('a', 2_000, 620)])).toEqual({ flow: 'g', ids: ['a'] });
  });

  it('is nothing off every article, for this tab’s own copies, and with nothing pasted', () => {
    expect(take([box('a', 2_000, 5_000)])).toBeNull();
    expect(take([box('a', 100, 1_300)])).toBeNull();
    expect(take([box('a', 100, 1_900)])).toBeNull();
    expect(take([box('c', 0, 0)])).toBeNull();
    expect(take([box('a', 0, 0)], { ...pasted, fromHere: true })).toBeNull();
    expect(take([box('a', 0, 0)], null)).toBeNull();
  });
});

describe('titleEnd', () => {
  const end = (...styles: (string | undefined)[]) =>
    titleEnd({
      forEach: (f) => styles.forEach((style, i) => f({ nodeSize: 10, attrs: { style } }, i * 10)),
    });

  it('is after the title and subtitle, or the heading an article starts with', () => {
    expect(end('title', 'subtitle', 'h1', 'body')).toBe(20);
    expect(end('title', 'body', 'subtitle')).toBe(10);
    expect(end('h1', 'h2', 'body')).toBe(10);
  });

  it('is the start for writing that opens with anything else', () => {
    expect(end('body', 'title')).toBe(0);
    expect(end(undefined, 'h1')).toBe(0);
    expect(end()).toBe(0);
  });
});
