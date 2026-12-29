// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { DockedSidebar } from './DockedSidebar';

// The docked sidebar every editor shares (Contents, livesites's Pages and right panel): flush to its side, its inner
// top corner rounded, joined to the corner card above it by a band of that card's height.
afterEach(cleanup);

describe('DockedSidebar', () => {
  it('docks at the left below the strip, and rises to the top with a join band when joined', () => {
    const { container, rerender } = render(
      <DockedSidebar side="left" label="Pages" top={68} width={248} scale={1}>
        <p>rows</p>
      </DockedSidebar>,
    );
    const aside = container.querySelector<HTMLElement>('aside')!;
    expect(aside.getAttribute('aria-label')).toBe('Pages');
    expect(aside.style.left).toBe('0px');
    expect(aside.style.top).toBe('68px');
    expect(aside.className).toContain('rounded-tr-2xl');
    expect(aside.querySelector('[data-menu-join-band]')).toBeNull();
    rerender(
      <DockedSidebar side="left" label="Pages" top={68} width={248} scale={1} joined>
        <p>rows</p>
      </DockedSidebar>,
    );
    expect(aside.style.top).toBe('0px');
    expect(aside.querySelector('[data-menu-join-band]')).not.toBeNull();
  });

  it('mirrors for the right', () => {
    const { container } = render(
      <DockedSidebar
        side="right"
        label="Design"
        top={68}
        width={300}
        scale={1}
        joined
        data={{ 'data-x': '' }}
      >
        <p>settings</p>
      </DockedSidebar>,
    );
    const aside = container.querySelector<HTMLElement>('aside')!;
    expect(aside.style.right).toBe('0px');
    expect(aside.className).toContain('rounded-tl-2xl');
    expect(aside.hasAttribute('data-x')).toBe(true);
    expect(aside.getAttribute('data-docked-sidebar')).toBe('right');
  });
});
