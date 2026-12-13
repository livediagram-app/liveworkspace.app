import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFakeIndex, makeItem } from '../test/fakeClient';
import { Explorer } from './Explorer';

// The header's room (liveworkspace/docs/specs/010-site/site.md "The Explorer", The header; Work Tracker 1786). On a
// phone the search square lay over liveworkspace.app's Product menu: fixed widths (360px, 375px) decided when it
// left the header, and the Which apps switch then joined the row. jsdom lays nothing out, so these hold the rules
// that make the overlap impossible: the bar measures its own slot (a `search` container) and is never wider than it,
// and the switch has a compact form a crowded host header turns on.

afterEach(() => window.history.replaceState(null, '', '/'));

function renderAt(search: string) {
  window.history.replaceState(null, '', `/${search}`);
  const index = createFakeIndex({ items: [makeItem(1)] });
  return render(
    <Explorer
      app="liveplanner"
      client={index.client}
      view={{ kind: 'all' }}
      onNavigate={vi.fn()}
      itemHref={(item) => `https://${item.app}.app/open/${item.id}`}
      onCreate={vi.fn()}
      onOpenSearch={vi.fn()}
    />,
  );
}

const whichApps = () => screen.getByRole('button', { name: /^Which apps:/ });
const counts = () =>
  [...whichApps().querySelectorAll('[data-more-count]')].map((el) => ({
    text: el.textContent,
    compact: el.className.split(' ').includes('hidden'),
  }));

describe('the Explorer header’s room', () => {
  it('lets the search bar leave a slot narrower than its square, at no fixed width', async () => {
    renderAt('');
    const wrap = await screen.findByRole('search', { name: 'Search your work' });
    const classes = wrap.className.split(' ');
    expect(classes).toContain('@max-[2.25rem]/search:hidden');
    expect(classes).toContain('max-w-full');
    expect(wrap.className).not.toMatch(/max-\[3[57][49]px\]:hidden/);
    // The slot it measures: the Explorer's own header's, as a host header's is.
    expect(wrap.closest('[class*="@container/search"]')).toBeTruthy();
  });

  it('marks the switch’s chevron, so a crowded host header can drop it', () => {
    renderAt('');
    expect(whichApps().querySelector('svg[data-chevron]')).toBeTruthy();
    expect(counts()).toEqual([]);
  });

  it('counts the rest past three logos wide, and past one in a crowded header', async () => {
    renderAt('?apps=livediagram,liveplanner,livedocuments,livedesign,livehuddle');
    await waitFor(() => expect(whichApps().getAttribute('aria-label')).toBe('Which apps: 5 Apps'));
    expect(counts()).toEqual([
      { text: '+2', compact: false },
      { text: '+4', compact: true },
    ]);
    const logos = [...whichApps().querySelectorAll('[aria-hidden] > span:not([data-more-count])')];
    expect(logos).toHaveLength(3);
    // The first logo shows in both forms; the second and third only wide.
    expect(logos[0]!.className.split(' ')).toContain('flex');
    for (const logo of logos.slice(1))
      expect(logo.className).toContain('[[data-compact-search]_&]:max-[450px]:hidden');
  });

  it('has no wide count for two apps, and one for the crowded form', async () => {
    renderAt('?apps=livediagram,liveplanner');
    await waitFor(() => expect(whichApps().getAttribute('aria-label')).toBe('Which apps: 2 Apps'));
    expect(counts()).toEqual([{ text: '+1', compact: true }]);
  });

  it('has no count for one app', async () => {
    renderAt('?apps=livediagram');
    await waitFor(() => expect(whichApps().getAttribute('aria-label')).toMatch(/livediagram$/));
    expect(counts()).toEqual([]);
  });
});
