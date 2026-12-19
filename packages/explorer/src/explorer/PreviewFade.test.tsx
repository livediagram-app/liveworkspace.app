// A host's picture fading in over its skeleton (one-explorer.md "Previews fade in, never pop", Work Tracker 1974):
// loaded, cached, failed and reduced motion, and the CSS that does the fade.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { PREVIEW_INSTANT, PREVIEW_SHOWN, PreviewFade } from './PreviewFade';

// jsdom has no HTMLImageElement.decode: a test that needs one gives it, as a browser would.
type Decode = () => Promise<void>;
const proto = HTMLImageElement.prototype as { decode?: Decode };
function giveDecode(impl: Decode) {
  const decode = vi.fn(impl);
  Object.defineProperty(proto, 'decode', { value: decode, configurable: true, writable: true });
  return decode;
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  delete proto.decode;
});

const img = () => document.querySelector<HTMLImageElement>('img');
const skeleton = () => document.querySelector('[data-preview-skeleton]');
const shown = () => img()?.hasAttribute(PREVIEW_SHOWN) ?? false;

describe('PreviewFade', () => {
  it('shows only the skeleton while the picture is on its way', () => {
    render(<PreviewFade src={null} />);
    expect(img()).toBeNull();
    // The soft pulsing wash, by default.
    expect(skeleton()?.querySelector('[data-preview-pulse]')).toBeTruthy();
  });

  it('draws the host’s own skeleton when given one', () => {
    render(<PreviewFade src={null} skeleton={<i data-testid="sketch" />} />);
    expect(skeleton()?.querySelector('[data-testid="sketch"]')).toBeTruthy();
    expect(skeleton()?.querySelector('[data-preview-pulse]')).toBeNull();
  });

  it('keeps the picture unshown over the skeleton until it has loaded and decoded, then shows it', async () => {
    let decoded!: () => void;
    const decode = giveDecode(() => new Promise<void>((resolve) => (decoded = resolve)));
    const { rerender } = render(<PreviewFade src={null} skeleton={<i data-testid="sketch" />} />);
    const sketch = skeleton();
    rerender(<PreviewFade src="blob:one" skeleton={<i data-testid="sketch" />} />);
    // Fetched, not yet loaded: invisible over the skeleton, which is the same element, never redrawn.
    expect(img()?.getAttribute('src')).toBe('blob:one');
    expect(shown()).toBe(false);
    expect(skeleton()).toBe(sketch);
    fireEvent.load(img()!);
    // Loaded but still decoding: never half drawn.
    expect(decode).toHaveBeenCalledTimes(1);
    expect(shown()).toBe(false);
    await act(async () => decoded());
    expect(shown()).toBe(true);
    // The skeleton stays under it to fade out (CSS), and the picture fades in, not instantly.
    expect(skeleton()).toBeTruthy();
    expect(img()?.hasAttribute(PREVIEW_INSTANT)).toBe(false);
    // A second load (the same picture again) does not decode twice.
    fireEvent.load(img()!);
    expect(decode).toHaveBeenCalledTimes(1);
  });

  it('shows a picture whose decode fails after it loaded, as it is', async () => {
    giveDecode(() => Promise.reject(new Error('EncodingError')));
    render(<PreviewFade src="blob:one" />);
    fireEvent.load(img()!);
    await act(async () => {});
    expect(shown()).toBe(true);
  });

  it('shows it on load where the browser cannot decode ahead', () => {
    expect(proto.decode).toBeUndefined();
    render(<PreviewFade src="blob:one" />);
    fireEvent.load(img()!);
    expect(shown()).toBe(true);
  });

  it('shows a picture the page already held at once, with no skeleton and no fade', () => {
    render(<PreviewFade src="blob:one" instant skeleton={<i data-testid="sketch" />} />);
    expect(shown()).toBe(true);
    expect(img()?.hasAttribute(PREVIEW_INSTANT)).toBe(true);
    expect(skeleton()).toBeNull();
  });

  it('shows at once a picture the browser already holds drawn when it mounts', () => {
    vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(true);
    vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(320);
    render(<PreviewFade src="blob:one" />);
    expect(shown()).toBe(true);
    expect(img()?.hasAttribute(PREVIEW_INSTANT)).toBe(true);
  });

  it('starts a new picture unshown, so it fades in again rather than showing half drawn', () => {
    giveDecode(() => new Promise<void>(() => {}));
    const { rerender } = render(<PreviewFade src="blob:one" instant />);
    expect(shown()).toBe(true);
    rerender(<PreviewFade src="blob:two" />);
    expect(img()?.getAttribute('src')).toBe('blob:two');
    expect(shown()).toBe(false);
    expect(skeleton()).toBeTruthy();
  });

  it('tells the host a picture the browser cannot draw, and never shows it', () => {
    const onBroken = vi.fn();
    render(<PreviewFade src="blob:bad" onBroken={onBroken} />);
    fireEvent.error(img()!);
    expect(onBroken).toHaveBeenCalledTimes(1);
    expect(shown()).toBe(false);
    // The skeleton holds until the host draws its no-picture state in its place, never a blank box.
    expect(skeleton()).toBeTruthy();
  });

  it('paints the picture’s own background, so a letterbox fades in with it', () => {
    render(<PreviewFade src="blob:one" backgroundColor="#0d121a" className="object-contain" />);
    expect(img()?.style.backgroundColor).toBe('rgb(13, 18, 26)');
    expect(img()?.className).toContain('object-contain');
    expect(img()?.className).toContain('lw-preview-img');
  });

  it('draws a grid of three hundred within budget, with no timer', () => {
    const timers = vi.spyOn(globalThis, 'setTimeout');
    const cpu = cpuMsOf(() => {
      render(
        <>
          {Array.from({ length: 300 }, (_, i) => (
            <span key={i} className="relative">
              <PreviewFade src={`blob:${i}`} />
            </span>
          ))}
        </>,
      );
      for (const el of document.querySelectorAll('img')) fireEvent.load(el);
    });
    expect(timers).not.toHaveBeenCalled();
    expect(cpu).toBeLessThan(cpuBudgetMs(400));
  });
});

describe('the fade in explorer.css', () => {
  const css = readFileSync(join(__dirname, '../../explorer.css'), 'utf8');
  const rule = (selector: string) => {
    const at = css.indexOf(`${selector} {`);
    expect(at).toBeGreaterThan(-1);
    return css.slice(at, css.indexOf('}', at));
  };

  it('fades the picture on opacity alone over the long motion token', () => {
    expect(rule('.lw-preview-img')).toMatch(/opacity: 0;/);
    expect(rule('.lw-preview-img')).toMatch(
      /transition: opacity var\(--transition-duration-long\) ease-out;/,
    );
    expect(rule('.lw-preview-img[data-preview-shown]')).toMatch(/opacity: 1;/);
    expect(rule('.lw-preview-img[data-preview-instant]')).toMatch(/transition: none;/);
  });

  it('fades the skeleton out beneath the picture, then hides it and pauses its animation', () => {
    expect(rule('.lw-preview-img')).toMatch(/z-index: 1;/);
    expect(rule('.lw-preview-skeleton')).toMatch(
      /visibility 0s linear var\(--transition-duration-long\)/,
    );
    expect(rule('.lw-preview-img[data-preview-shown] + .lw-preview-skeleton')).toMatch(
      /opacity: 0;\s*visibility: hidden;/,
    );
    expect(css).toMatch(
      /\.lw-preview-img\[data-preview-shown\] \+ \.lw-preview-skeleton \* \{\s*animation-play-state: paused;/,
    );
  });

  it('swaps at once under reduced motion, the system’s or the app’s', () => {
    expect(css).toMatch(
      /@media \(prefers-reduced-motion: reduce\) \{\s*\.lw-preview-img,\s*\.lw-preview-skeleton \{\s*transition: none;/,
    );
    expect(css).toMatch(
      /:root\.reduce-motion \.lw-preview-img,\s*:root\.reduce-motion \.lw-preview-skeleton \{\s*transition: none;/,
    );
  });

  it('fades a folder’s arriving papers in on opacity alone, and not under reduced motion', () => {
    expect(rule('.lw-prism-papers[data-prism-arrive] > .lw-prism-paper')).toMatch(
      /animation: lw-paper-in var\(--transition-duration-long\) ease-out both;/,
    );
    expect(css).toMatch(/@keyframes lw-paper-in \{\s*from \{\s*opacity: 0;\s*\}\s*\}/);
    expect(css).toMatch(
      /@media \(prefers-reduced-motion: reduce\) \{\s*\.lw-prism-papers\[data-prism-arrive\] > \.lw-prism-paper \{\s*animation: none;/,
    );
    expect(css).toMatch(
      /:root\.reduce-motion \.lw-prism-papers\[data-prism-arrive\] > \.lw-prism-paper \{\s*animation: none;/,
    );
  });
});
