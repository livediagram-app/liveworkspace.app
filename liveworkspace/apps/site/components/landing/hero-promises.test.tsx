// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Session } from '@/lib/session';

// Work Tracker 1964: signed in, the sign-up promise reads "Free to start", narrower than "No sign-up needed", so the
// row it shares with the tour link rewrapped when the session resolved and the hero's text moved (CLS 0.066). It now
// holds both wordings in one grid cell in every state, the other unseen, and sits last so its spare room ends the row.

let session: Session = { state: 'checking' };
vi.mock('@/lib/session', () => ({ useSession: () => session }));

const { HeroPromises } = await import('./HeroPromises');

afterEach(cleanup);

const IN: Session = { state: 'in', name: 'Ada', fullName: null, colour: null, picture: null };

function promises(s: Session) {
  session = s;
  const { container } = render(<HeroPromises />);
  const items = [...container.querySelectorAll('li')];
  const last = items.at(-1);
  return {
    seen: items.map((li) =>
      [...li.childNodes]
        .filter((n) => !(n instanceof Element && n.getAttribute('aria-hidden') === 'true'))
        .map((n) => n.textContent)
        .join(''),
    ),
    cell: last?.className ?? '',
    wordings: [...(last?.children ?? [])].map((el) => ({
      text: el.textContent,
      mark: el.getAttribute('data-promise-wording'),
      unseen: el.classList.contains('invisible') && el.getAttribute('aria-hidden') === 'true',
      cell: el.classList.contains('col-start-1') && el.classList.contains('row-start-1'),
      ticked: !!el.querySelector('svg'),
    })),
  };
}

describe('the hero promises', () => {
  const cases: [string, Session, string][] = [
    ['checking', { state: 'checking' }, 'No sign-up needed'],
    ['signed out', { state: 'out' }, 'No sign-up needed'],
    ['signed in', IN, 'Free to start'],
  ];
  it.each(cases)('while %s, holds both wordings in the last item’s one cell', (_, s, shown) => {
    const { seen, cell, wordings } = promises(s);
    expect(seen).toEqual(['Open source', 'No trackers or ads', shown]);
    expect(cell).toMatch(/^grid\b/);
    expect(wordings).toEqual(
      ['No sign-up needed', 'Free to start'].map((text) => ({
        text,
        mark: text === shown ? 'shown' : 'reserve',
        unseen: text !== shown,
        cell: true,
        ticked: true,
      })),
    );
  });

  it('keeps the same items and boxes signed in as while it checks', () => {
    const shape = (s: Session) => {
      session = s;
      const { container } = render(<HeroPromises />);
      const out = [...container.querySelectorAll('li')].map((li) => li.className);
      cleanup();
      return out;
    };
    expect(shape(IN)).toEqual(shape({ state: 'checking' }));
  });
});
