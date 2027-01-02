// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fitToWords } from './fit-to-words';

const rect = (left: number, right: number, height = 47) =>
  ({ left, right, width: right - left, height }) as DOMRect;

/** A card 256px wide whose longest line ends at `textRight`, with 10px padding and a 1px border. */
function card(textRight: number, html = 'Tell us what you like') {
  const surface = document.createElement('div');
  surface.style.paddingRight = '10px';
  surface.style.borderRight = '1px solid';
  surface.innerHTML = html;
  document.body.append(surface);
  surface.getBoundingClientRect = () => rect(100, 356);
  const range = document.createRange();
  range.getClientRects = () => [rect(111, textRight - 20), rect(111, textRight)] as never;
  vi.spyOn(document, 'createRange').mockReturnValue(range);
  return surface;
}

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe('fitToWords', () => {
  it('takes a wrapped card in to its longest line and its padding', () => {
    const surface = card(320.4);
    fitToWords(surface);
    expect(surface.style.width).toBe('232px');
  });

  it('measures the card while it waits off screen, where every edge is negative', () => {
    const surface = card(-9780);
    surface.getBoundingClientRect = () => rect(-9999, -9743);
    fitToWords(surface);
    expect(surface.style.width).toBe('230px');
  });

  it('leaves a card that already fits to CSS', () => {
    const surface = card(345);
    surface.style.width = '200px';
    fitToWords(surface);
    expect(surface.style.width).toBe('');
  });

  it('keeps room for a control that reaches past the words', () => {
    const surface = card(200, 'Offline <button type="button">Sync Knowledgebase</button>');
    surface.querySelector('button')!.getBoundingClientRect = () => rect(111, 300);
    fitToWords(surface);
    expect(surface.style.width).toBe('211px');
  });

  it('keeps the padding of a badge at the end of the line', () => {
    const surface = card(300, '<span style="padding-right: 6px">Agent</span>');
    fitToWords(surface);
    expect(surface.style.width).toBe('217px');
  });

  it('leaves the card to CSS where narrowing would break a line that had not', () => {
    const surface = card(300);
    surface.getBoundingClientRect = () => rect(100, 356, surface.style.width ? 63 : 47);
    fitToWords(surface);
    expect(surface.style.width).toBe('');
  });
});
