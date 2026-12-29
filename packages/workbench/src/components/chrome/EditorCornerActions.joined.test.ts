// @vitest-environment jsdom
// A joined corner card (livesites's, over its right panel) keeps its names only while they fit in the panel's width:
// livesites's Publish, Share and Sign In in a 300 px panel squeezed Share's glyph. joinedCrowded measures the card at its
// content's own width and puts its width back.
import { describe, expect, it } from 'vitest';
import { joinedCrowded } from './EditorCornerActions';

function card(contentWidth: number, styleWidth = '240px'): HTMLElement {
  const el = document.createElement('div');
  el.style.width = styleWidth;
  el.getBoundingClientRect = () =>
    ({ width: el.style.width === 'max-content' ? contentWidth : 240 }) as DOMRect;
  return el;
}

describe('joinedCrowded', () => {
  it('is crowded when the names need more than the room', () => {
    expect(joinedCrowded(card(306), 243)).toBe(true);
  });

  it('is not crowded when they fit', () => {
    expect(joinedCrowded(card(220), 243)).toBe(false);
  });

  it('puts the card’s own width back', () => {
    const el = card(306, '243.5px');
    joinedCrowded(el, 243);
    expect(el.style.width).toBe('243.5px');
  });
});
