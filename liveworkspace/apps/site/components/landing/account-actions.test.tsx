// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Session } from '@/lib/session';

// Work Tracker 997: signed in, the front door still asked the person to create an account below the hero. Now each
// account ask below it offers the way on instead, and signed out (or not yet known) nothing changes.

let session: Session = { state: 'checking' };
vi.mock('@/lib/session', () => ({ useSession: () => session }));

const { AccountTileLink, CLOSING_SIGNED_IN, CLOSING_SIGNED_OUT, ClosingActions } =
  await import('./AccountActions');

afterEach(cleanup);

function page() {
  const { container } = render(
    <>
      <AccountTileLink />
      <ClosingActions />
    </>,
  );
  const links = [...container.querySelectorAll('a')].map((a) => [
    a.textContent?.replace('→', '').trim(),
    a.getAttribute('href'),
  ]);
  // What a reader sees and hears: the closing line's unseen twin (kept for its room) is no part of it.
  const seen = container.cloneNode(true) as HTMLElement;
  for (const hidden of seen.querySelectorAll('[aria-hidden]')) hidden.remove();
  return { text: seen.textContent ?? '', links, container };
}

describe('the front door’s account asks', () => {
  for (const state of ['checking', 'out'] as const) {
    it(`asks for an account while ${state === 'out' ? 'signed out' : 'it checks'}`, () => {
      session = { state };
      const { text, links } = page();
      expect(links).toEqual([
        ['Create your account', '/sign-up?return=%2F'],
        ['Create Your Free Account', '/sign-up?return=%2F'],
        ['Pick an App', '#apps'],
      ]);
      expect(text).toContain('Or start your work as a guest without signing in at all.');
    });
  }

  it('signed in, offers the Explorer and the apps, and no sign-up anywhere', () => {
    session = { state: 'in', name: 'Ada', fullName: 'Ada L', colour: null, picture: null };
    const { text, links, container } = page();
    expect(links).toEqual([
      ['Open your Explorer', '/explorer'],
      ['Open Explorer', '/explorer'],
      ['Pick an App', '#apps'],
    ]);
    expect(text).not.toMatch(/sign[- ]?up|create your|without signing in/i);
    expect(links.some(([, href]) => href?.includes('/sign-up'))).toBe(false);
    expect(text).toContain('You’re signed in to every app.');
    expect(container.querySelector('[data-closing-actions="signed-in"]')).not.toBeNull();
  });

  it('keeps the same lines and buttons either way, so the swap moves nothing', () => {
    session = { state: 'out' };
    const out = page();
    const shape = (c: HTMLElement) =>
      [...c.querySelectorAll('[data-closing-actions] *')].map((el) => el.tagName).join(',');
    const outShape = shape(out.container);
    cleanup();
    session = { state: 'in', name: 'Ada', fullName: null, colour: null, picture: null };
    expect(shape(page().container)).toBe(outShape);
  });

  // Work Tracker 1964: the two closing lines differ in length, so on a phone one could wrap to more lines than the
  // other and the buttons under it moved for someone already scrolled there. Both now share one grid cell.
  const cases: [string, Session, string][] = [
    ['checking', { state: 'checking' }, CLOSING_SIGNED_OUT],
    ['signed out', { state: 'out' }, CLOSING_SIGNED_OUT],
    [
      'signed in',
      { state: 'in', name: 'Ada', fullName: null, colour: null, picture: null },
      CLOSING_SIGNED_IN,
    ],
  ];
  it.each(cases)('while %s, holds both closing lines in one cell', (_, s, shown) => {
    session = s;
    const { container } = page();
    const line = container.querySelector('[data-closing-line]');
    expect(line?.className).toMatch(/\bgrid\b/);
    expect(
      [...(line?.children ?? [])].map((el) => ({
        text: el.textContent,
        cell: el.classList.contains('col-start-1') && el.classList.contains('row-start-1'),
        unseen: el.classList.contains('invisible') && el.getAttribute('aria-hidden') === 'true',
      })),
    ).toEqual(
      [CLOSING_SIGNED_OUT, CLOSING_SIGNED_IN].map((text) => ({
        text,
        cell: true,
        unseen: text !== shown,
      })),
    );
  });
});
