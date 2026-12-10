// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppPageHeader } from './AppPageHeader';

// The bar's row (liveworkspace/docs/specs/004-index/one-explorer.md "The page's width"): the Explorer fills the window,
// so its header runs edge to edge with the logo over the sidebar (Work Tracker 1568); the Community keeps the site's
// centred 80rem column.

vi.mock('@/components/AccountControl', () => ({ AccountControl: () => null }));
vi.mock('@/components/explorer/AppAccountControl', () => ({ AppAccountControl: () => null }));

afterEach(cleanup);

const row = (container: HTMLElement) =>
  container.querySelector('header > div')!.className.split(' ');

describe('AppPageHeader', () => {
  it('runs edge to edge when wide (the Explorer)', () => {
    const { container } = render(<AppPageHeader app={null} marker="explorer" wide />);
    expect(row(container)).toContain('w-full');
    expect(row(container)).not.toContain('max-w-7xl');
    expect(row(container)).not.toContain('mx-auto');
  });

  it('keeps the site’s centred column otherwise (the Community)', () => {
    const { container } = render(<AppPageHeader app={null} marker="community" />);
    expect(row(container)).toEqual(expect.arrayContaining(['mx-auto', 'max-w-7xl']));
  });

  it('stands the menus first on the right and marks the search box compact (the Explorer in no app)', () => {
    const { container } = render(
      <AppPageHeader
        app={null}
        marker="explorer"
        wide
        center={<span data-search>search</span>}
        menus={<span data-menus>menus</span>}
      />,
    );
    const header = container.querySelector('header')!;
    expect(header.hasAttribute('data-compact-search')).toBe(true);
    const right = header.querySelector('header > div > div:last-child')!;
    expect(right.firstElementChild!.className).toBe('text-sm font-medium');
    expect(right.querySelector('[data-menus]')).toBeTruthy();
    expect(header.querySelector('[data-search]')!.parentElement!.className).toBe('w-full max-w-md');
    // Below 375px the empty search slot leaves with its gap, as the site's header has no middle.
    expect(header.querySelector('header > div > div:nth-child(2)')!.className).toContain(
      'max-[374px]:hidden',
    );
  });

  it('keeps today’s row without menus (an app’s Explorer, the Community)', () => {
    const { container } = render(<AppPageHeader app={null} marker="explorer" wide />);
    const header = container.querySelector('header')!;
    expect(header.hasAttribute('data-compact-search')).toBe(false);
    expect(row(container)).toContain('gap-3');
    expect(header.querySelector('header > div > div:nth-child(2)')!.className).not.toContain(
      'max-[374px]:hidden',
    );
  });
});
