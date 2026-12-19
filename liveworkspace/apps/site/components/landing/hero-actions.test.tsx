// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Session } from '@/lib/session';

// Work Tracker 1802: signed in, the hero's two buttons were hidden. Now they read Open Explorer and Our Apps, in the
// same boxes as the signed-out pair.

let session: Session = { state: 'checking' };
vi.mock('@/lib/session', () => ({ useSession: () => session }));

const { HeroActions } = await import('./HeroActions');

afterEach(cleanup);

function buttons() {
  const { container } = render(<HeroActions />);
  return [...container.querySelectorAll('a')].map((a) => ({
    text: a.textContent,
    href: a.getAttribute('href'),
    cls: a.className,
  }));
}

describe('the hero actions', () => {
  for (const state of ['checking', 'out'] as const) {
    it(`asks for an account while ${state === 'out' ? 'signed out' : 'it checks'}`, () => {
      session = { state };
      expect(buttons().map(({ text, href }) => [text, href])).toEqual([
        ['Create Your Free Account', '/sign-up?return=%2F'],
        ['Explore the Apps', '#apps'],
      ]);
    });
  }

  it('signed in, offers Open Explorer and Our Apps', () => {
    session = { state: 'in', name: 'Ada', fullName: null, colour: null, picture: null };
    expect(buttons().map(({ text, href }) => [text, href])).toEqual([
      ['Open Explorer', '/explorer'],
      ['Our Apps', '#apps'],
    ]);
  });

  it('keeps the same box sizes either way, so nothing shifts', () => {
    session = { state: 'out' };
    const out = buttons().map((b) => b.cls);
    cleanup();
    session = { state: 'in', name: 'Ada', fullName: null, colour: null, picture: null };
    expect(buttons().map((b) => b.cls)).toEqual(out);
    expect(out[0]).toContain('sm:w-60');
    expect(out[0]).not.toContain('sm:w-auto');
    expect(out[1]).toContain('sm:w-44');
  });

  // Work Tracker 1964: while the session loads, the buttons already hold the boxes the signed-in pair takes.
  it('holds the signed-in boxes while it checks', () => {
    session = { state: 'checking' };
    const checking = buttons().map((b) => b.cls);
    cleanup();
    session = { state: 'in', name: 'Ada', fullName: null, colour: null, picture: null };
    expect(buttons().map((b) => b.cls)).toEqual(checking);
    expect(checking[0]).toContain('sm:w-60');
    expect(checking[1]).toContain('sm:w-44');
  });
});
