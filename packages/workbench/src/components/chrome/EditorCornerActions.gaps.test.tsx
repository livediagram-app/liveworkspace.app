// @vitest-environment jsdom
// Work Tracker 1990: the top-right corner card stands Share and Sign In (or the account) at its own gap, signed in and
// signed out, with nothing hidden or empty taking a slot in its row (Thomas, 2026-12-19: "why is there a big empty gap
// between share and sign in?").
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  DEFERRED_AUTH_DEFAULT,
  DeferredAuthContext,
  type DeferredAuthState,
} from '../providers/deferred-auth';
import { emptyBarSlots } from './bar-gaps';
import { EditorCornerActions } from './EditorCornerActions';

afterEach(cleanup);

function renderCard(auth: Partial<DeferredAuthState>) {
  const state: DeferredAuthState = { ...DEFERRED_AUTH_DEFAULT, authLoaded: true, ...auth };
  return render(
    <DeferredAuthContext.Provider value={state}>
      <EditorCornerActions
        showShare
        shareable={false}
        onOpenShare={() => {}}
        onMakeCopy={() => {}}
        copyDescription="Copy it."
      />
    </DeferredAuthContext.Provider>,
  );
}

const SIGNED_IN: Partial<DeferredAuthState> = {
  isSignedIn: true,
  userId: 'user_1',
  user: { firstName: 'Ada' } as NonNullable<DeferredAuthState['user']>,
};

describe('the corner card’s row', () => {
  it.each([
    ['signed out', { isSignedIn: false }],
    ['signed in', SIGNED_IN],
    ['loading', { authLoaded: false }],
  ] as const)('has no empty slot %s, the account control straight after Share', (_, auth) => {
    const { container } = renderCard(auth);
    const card = container.querySelector('[data-corner-actions]')!;
    const row = container.querySelector('[data-corner-row]')!;
    for (const root of [card, row]) {
      expect(emptyBarSlots(root, 'wide').map((el) => el.outerHTML)).toEqual([]);
    }
    // The account control is the card's last item, with nothing kept beside it: no sizer, no reserve.
    const last = card.lastElementChild!;
    expect(
      last.matches('[data-account-control]') || !!last.querySelector('[data-account-control]'),
    ).toBe(true);
    expect(card.querySelector('[data-account-sizer], [data-account-reserve]')).toBeNull();
  });
});
