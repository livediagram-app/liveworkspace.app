import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFakeIndex, makeItem } from '../test/fakeClient';
import { Explorer } from './Explorer';
import { LOGO_BOX } from '../ui/classes';

// The header's room (liveworkspace/docs/specs/010-site/site.md "The Explorer", The header; Work Tracker 1786). On a
// phone the search square lay over liveworkspace.app's Product menu: fixed widths (360px, 375px) decided when it
// left the header, and the Which apps switch then joined the row. jsdom lays nothing out, so these hold the rules
// that make the overlap impossible: the bar measures its own slot (a `search` container) and is never wider than it,
// and the switch has a compact form a crowded host header turns on.

afterEach(() => window.history.replaceState(null, '', '/'));

// A host's mark as the site's is: an SVG with a viewBox and no size of its own (BrandMark).
const mark = () => <svg viewBox="0 0 24 24" data-host-mark="" />;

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
      renderAppLogo={mark}
    />,
  );
}

const whichApps = () => screen.getByRole('button', { name: /^Which apps:/ });
// The stack's discs: the logos, then the count past three.
const discs = () => [...whichApps().querySelectorAll('[aria-hidden] > span')];
const WIDE_ONLY = '[[data-compact-search]_&]:max-[450px]:hidden';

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
    expect(discs()).toHaveLength(1);
  });

  it('keeps the first logo alone in a crowded header, the rest and the count only wide', async () => {
    renderAt('?apps=livediagram,liveplanner,livedocuments,livedesign,livehuddle');
    await waitFor(() => expect(whichApps().getAttribute('aria-label')).toBe('Which apps: 5 Apps'));
    const [first, ...rest] = discs();
    expect(rest.map((d) => d.textContent)).toEqual(['', '', '+2']);
    expect(first!.className.split(' ')).toContain('flex');
    expect(first!.className).not.toContain(WIDE_ONLY);
    for (const disc of rest) expect(disc.className).toContain(WIDE_ONLY);
  });

  // Work Tracker 1832: Safari lays an unsized SVG out at 300px, so on an iPhone the switch's logo stood over the
  // header, the hero's Help and its close. Every box a host's logo lands in sizes it to the box.
  it('sizes the host’s logo to its disc, in the switch and in its panel', async () => {
    renderAt('?apps=livediagram,liveplanner');
    await waitFor(() => expect(whichApps().getAttribute('aria-label')).toBe('Which apps: 2 Apps'));
    const sized = (svg: Element) =>
      expect(svg.parentElement!.className.split(' ')).toEqual(
        expect.arrayContaining(LOGO_BOX.split(' ')),
      );
    const inSwitch = [...whichApps().querySelectorAll('svg[data-host-mark]')];
    expect(inSwitch).toHaveLength(2);
    inSwitch.forEach(sized);
    fireEvent.click(whichApps());
    const allApps = await screen.findByRole('checkbox', { name: /All Apps/ });
    const rows = [
      ...allApps
        .closest('[role="dialog"], [data-popover]')!
        .querySelectorAll('svg[data-host-mark]'),
    ];
    expect(rows.length).toBeGreaterThan(1);
    rows.forEach(sized);
  });

  it('has no count up to three apps', async () => {
    renderAt('?apps=livediagram,liveplanner');
    await waitFor(() => expect(whichApps().getAttribute('aria-label')).toBe('Which apps: 2 Apps'));
    expect(discs().map((d) => d.textContent)).toEqual(['', '']);
  });
});
