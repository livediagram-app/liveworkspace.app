// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppPageHeader, COMPACT_RIGHT } from './AppPageHeader';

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
    // The slot is the `search` container the box measures itself against (SearchField's
    // `@max-[2.25rem]/search:hidden`), never a fixed width: those let the square lie over Product (Work Tracker 1786).
    const slot = header.querySelector('header > div > div:nth-child(2)')!.className.split(' ');
    expect(slot).toContain('@container/search');
    expect(slot.join(' ')).not.toMatch(/max-\[\d+px\]:hidden/);
    // The right gives way before the window's edge (no shrink-0), its controls compact on a phone.
    expect(right.className.split(' ')).not.toContain('shrink-0');
    expect(right.className).toContain(COMPACT_RIGHT);
    // The mark alone up to `md` beside the menus, so a 640px window has the room.
    const mark = header.querySelector('a[aria-label="liveworkspace home"]')!.innerHTML;
    expect(mark).toContain('max-md:[&amp;_[data-logotype]]:hidden');
  });

  it('drops every chevron on the right below 450px, keeping 4px either side, with the menus', () => {
    const tokens = COMPACT_RIGHT.split(' ');
    expect(tokens).toEqual(
      expect.arrayContaining([
        'max-[450px]:[&_[data-chevron]]:hidden',
        'max-[450px]:[&_:has(>[data-chevron])]:px-1',
        'max-lg:[&_[data-account-label]]:hidden',
      ]),
    );
  });

  it('keeps today’s row without menus (an app’s Explorer, the Community)', () => {
    const { container } = render(<AppPageHeader app={null} marker="explorer" wide />);
    const header = container.querySelector('header')!;
    expect(header.hasAttribute('data-compact-search')).toBe(false);
    expect(row(container)).toContain('gap-3');
    expect(header.querySelector('header > div > div:nth-child(2)')!.className).toContain(
      '@container/search',
    );
    const right = header.querySelector('header > div > div:last-child')!;
    expect(right.className).not.toContain(COMPACT_RIGHT);
    expect(right.className.split(' ')).toEqual(expect.arrayContaining(['gap-2', 'sm:gap-3']));
  });
});
