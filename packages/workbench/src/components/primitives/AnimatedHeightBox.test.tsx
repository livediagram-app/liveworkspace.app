// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BackBar } from '@liveworkspace/ui';
import { AnimatedHeightBox } from './AnimatedHeightBox';

// docs/specs/004-interface-design/back-bar.md "Always in view": the Tab Style dialog's easing box clips without
// making a scroll box of its own, so the back bar inside it still sticks to the dialog's scroller.
afterEach(cleanup);

describe('AnimatedHeightBox around a BackBar', () => {
  it('is not trapped by an AnimatedHeightBox: uncapped, it clips without making a scroll box', () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    );
    render(
      <AnimatedHeightBox viewKey="colours">
        <BackBar label="Tab Style" current="Colours" onClick={() => {}} />
      </AnimatedHeightBox>,
    );
    const box = screen.getByRole('button', { name: /Tab Style/ }).closest('.overflow-clip');
    expect(box).not.toBeNull();
    expect(box!.className).not.toMatch(/overflow-hidden/);
    vi.unstubAllGlobals();
  });
});

// liveworkspace/docs/specs/004-index/footer-tools-menu.md "Opens at its final size" (Work Tracker 1959): the box
// measures before its first paint and draws each later change in the frame it is measured in, so a tool whose body
// fills in after it mounts never paints a frame at the old height.
describe('AnimatedHeightBox measuring', () => {
  it('sizes itself as it mounts and takes a measured change at once, not a task later', () => {
    let notify: () => void = () => {};
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: () => void) {
          notify = cb;
        }
        observe() {}
        disconnect() {}
      },
    );
    let content = 120;
    const scroll = vi
      .spyOn(HTMLElement.prototype, 'scrollHeight', 'get')
      .mockImplementation(() => content);
    render(
      <AnimatedHeightBox viewKey="layers" still>
        <p>Layers body</p>
      </AnimatedHeightBox>,
    );
    const box = screen.getByText('Layers body').closest<HTMLElement>('.overflow-clip')!;
    expect(box.style.height).toBe('120px');
    content = 343;
    // Outside React's act: the observer's own callback, as the browser calls it between layout and paint.
    notify();
    expect(box.style.height).toBe('343px');
    scroll.mockRestore();
    vi.unstubAllGlobals();
  });
});
