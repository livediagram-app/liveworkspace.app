// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cssContentText, pageLinkWords, titleLines } from './article-page-link-words';
import { snapshotWriting } from './article-snapshot';
import { cssString } from '../knowledge/page-link-titles';

// docs/specs/030-knowledgebase/links-and-embeds.md "Page links": an export draws the title on screen, broken over
// its lines the same way, never the words stored with the link.

const ten = (words: string) => words.length * 10;
const rect = (left: number, top: number, width: number) =>
  ({ left, top, width, height: 18, right: left + width, bottom: top + 18 }) as DOMRect;

function drawnLink(title: string, boxes: DOMRect[], before = title): HTMLElement {
  const root = document.body.appendChild(document.createElement('div'));
  root.innerHTML =
    '<p><a class="article-page-link" data-page="p"><span class="article-page-link-text">Old <b>Name</b></span></a></p>';
  const link = root.querySelector('a')!;
  link.getClientRects = () => boxes as unknown as DOMRectList;
  const real = window.getComputedStyle.bind(window);
  window.getComputedStyle = ((el: Element, pseudo?: string | null) =>
    el === link && pseudo === '::before'
      ? ({ content: cssString(before) } as CSSStyleDeclaration)
      : real(el)) as typeof window.getComputedStyle;
  return link;
}
const real = window.getComputedStyle;
afterEach(() => {
  window.getComputedStyle = real;
  document.body.replaceChildren();
});

describe("a page link's words in an export", () => {
  it('reads the title back from the rule that wrote it', () => {
    for (const title of ['Plain', 'Say "hi" \\ there', 'Größe 100% 🚀'])
      expect(cssContentText(cssString(title))).toBe(title);
    expect(cssContentText('none')).toBe('');
  });

  it('breaks the title where the browser did', () => {
    expect(titleLines('How we work', [70, 40], ten)).toEqual(['How we', 'work']);
    // A justified line is wider than its words, never by a whole word more.
    expect(titleLines('How we work', [100, 40], ten)).toEqual(['How we', 'work']);
    expect(titleLines('Supercalifragilistic', [120, 80], ten)).toEqual([
      'Supercalifra',
      'gilistic',
    ]);
    expect(titleLines('会社の手引き', [30, 30], ten)).toEqual(['会社の', '手引き']);
  });

  it('places each word along its line, a right-to-left line whole', () => {
    const link = drawnLink('How we work', [rect(50, 0, 60), rect(0, 20, 40)]);
    expect(pageLinkWords(link, ten)).toEqual([
      { text: 'How', left: 50, top: 0 },
      { text: 'we', left: 90, top: 0 },
      { text: 'work', left: 0, top: 20 },
    ]);
    const rtl = drawnLink('שלום עולם', [rect(50, 0, 90)]);
    expect(pageLinkWords(rtl, ten)).toEqual([{ text: 'שלום עולם', left: 50, top: 0 }]);
  });

  it('is drawn in place of the stored words', () => {
    const link = drawnLink('Handbook', [rect(10, 0, 80)]);
    const ops = snapshotWriting(link.closest('div')!, (x, y) => ({ x, y }), 1);
    expect(ops.flatMap((o) => (o.k === 'text' ? [[o.text, o.x]] : []))).toEqual([['Handbook', 10]]);
  });
});
