import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ComponentType } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';

// The API Tokens category (docs/specs/015-api/public-api-and-tokens.md):
// a guest gets the reason plus a Sign In link; a signed-in user is sent to liveworkspace.app, where
// the account's tokens are run (liveworkspace/docs/specs/003-accounts/accounts.md "API tokens").

const auth = { signedIn: true };
const apiListWorkbenchPairings: Mock = vi.fn();
const apiUnpairWorkbench: Mock = vi.fn();
export const accountBootstrapMock = (): object => ({
  useAccountBootstrap: () => ({
    authLoaded: true,
    isSignedIn: auth.signedIn,
    accountUserId: auth.signedIn ? 'user_1' : null,
  }),
});
export const apiClientMock = (): object => ({ apiListWorkbenchPairings, apiUnpairWorkbench });

/** An editor's API Tokens row, its account and api mocked by the caller from the mocks above. */
export function describeTokensRow<R extends { key: string }>(bindings: {
  SETTINGS_CATEGORIES: readonly { id: string; rows: readonly { key: string }[] }[];
  SettingsTokensRow: ComponentType<{ row: R }>;
  /** What a workbench paired here opens (`document`) and the editor's words for it, or null where the editor pairs none
   *  (livehuddle). */
  paired: { scope: string; reach: string; stops: string } | null;
}): void {
  const { SETTINGS_CATEGORIES, SettingsTokensRow, paired } = bindings;
  const ROW = SETTINGS_CATEGORIES.find((c) => c.id === 'tokens')!.rows[0] as R;

  beforeEach(() => {
    apiListWorkbenchPairings.mockResolvedValue([]);
  });

  afterEach(() => {
    cleanup();
    auth.signedIn = true;
    vi.clearAllMocks();
  });

  describe('SettingsTokensRow', () => {
    it('sends a signed-in person to liveworkspace.app to manage their tokens', () => {
      render(<SettingsTokensRow row={ROW} />);
      expect(screen.getByRole('link', { name: 'Manage API Tokens' }).getAttribute('href')).toBe(
        'https://liveworkspace.app/account/tokens',
      );
    });

    it('gives a guest the reason and a way to sign in, and no link out', () => {
      auth.signedIn = false;
      render(<SettingsTokensRow row={ROW} />);
      expect(screen.getByText(/Sign in to create API tokens/)).toBeTruthy();
      expect(screen.queryByRole('link', { name: 'Manage API Tokens' })).toBeNull();
      if (paired !== null) expect(apiListWorkbenchPairings).not.toHaveBeenCalled();
    });

    if (paired === null) return;
    it('lists the paired workbenches, which stay this app’s, and unpairs one after confirming', async () => {
      apiListWorkbenchPairings.mockResolvedValue([
        {
          id: 'p1',
          tokenId: 'tok1',
          origin: 'https://127.0.0.1:5175',
          name: 'Acme Editor',
          scope: paired.scope,
          pairedAt: Date.now(),
        },
      ]);
      apiUnpairWorkbench.mockResolvedValue(undefined);
      render(<SettingsTokensRow row={ROW} />);
      await screen.findByRole('list', { name: 'Paired workbenches' });
      expect(screen.getByText(paired.reach)).toBeTruthy();
      fireEvent.click(
        screen.getByRole('button', { name: 'Unpair Acme Editor at https://127.0.0.1:5175' }),
      );
      const confirm = await screen.findByRole('button', { name: 'Unpair' });
      expect(screen.getByText(new RegExp(`Its open ${paired.stops} stop editing`))).toBeTruthy();
      fireEvent.click(confirm);
      await waitFor(() => expect(apiUnpairWorkbench).toHaveBeenCalledWith('user_1', 'p1'));
    });
  });
}
