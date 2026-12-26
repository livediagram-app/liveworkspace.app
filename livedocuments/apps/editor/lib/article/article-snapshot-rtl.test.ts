// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { snapshotWriting } from './article-snapshot';

// docs/specs/007-editor/article-pages.md "Everywhere a page goes": a word in a right-to-left paragraph stands where
// it does on screen. Each character here is 10 px wide, laid out from the right edge (100) leftwards.
const own = Range.prototype.getClientRects;
afterEach(() => {
  Range.prototype.getClientRects = own;
  document.body.replaceChildren();
});

describe('right-to-left writing, as an export draws it', () => {
  it('starts each word at its left edge, a full stop kept on its side', () => {
    Range.prototype.getClientRects = function (this: Range) {
      const right = 100 - this.startOffset * 10;
      return [{ left: right - 10, right, top: 0, bottom: 18, width: 10, height: 18 }] as never;
    };
    const root = document.body.appendChild(document.createElement('div'));
    root.innerHTML = '<p style="direction: rtl">שלום עולם.</p>';
    const ops = snapshotWriting(root, (x, y) => ({ x, y }), 1);
    expect(ops.flatMap((o) => (o.k === 'text' ? [[o.text, o.x]] : []))).toEqual([
      ['שלום', 60],
      ['\u200fעולם.\u200f', 0],
    ]);
  });
});
