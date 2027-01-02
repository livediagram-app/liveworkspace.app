import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { PLATFORM_SITE } from '@liveworkspace/workbench/lib/suite-parts-testing';
import type { ComponentType } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// Settings > Account > Danger Zone: Delete Account is one row, the button beside
// the label, what it does said in the description below the card.

const auth = { value: {} as Record<string, unknown> };
export const deferredAuthMock = (): object => ({ useDeferredAuth: () => auth.value });
// The dialog itself is the workbench's (its own tests): here, only what happens once it says the account is gone.
export const deleteAccountDialogMock = (): object => ({
  DeleteAccountDialog: ({ onDeleted }: { onDeleted: () => void }) => (
    <button type="button" onClick={() => void onDeleted()}>
      Finish Deleting
    </button>
  ),
});

type Row = { key: string; kind: string; label: string; description: string };

/** An editor's Delete Account row, its sign-in and dialog mocked by the caller from the mocks above. */
export function describeDeleteAccountRow<R extends Row>(bindings: {
  SETTINGS_CATEGORIES: readonly { rows: readonly Row[] }[];
  SettingsDeleteAccountRow: ComponentType<{ row: R }>;
  DELETE_ACCOUNT_GUEST: string;
  DELETE_ACCOUNT_SIGNED_IN: string;
}): void {
  const {
    SETTINGS_CATEGORIES,
    SettingsDeleteAccountRow,
    DELETE_ACCOUNT_GUEST,
    DELETE_ACCOUNT_SIGNED_IN,
  } = bindings;
  const ROW = SETTINGS_CATEGORIES.flatMap((c) => c.rows).find(
    (r) => r.kind === 'deleteAccount',
  ) as R;
  const description = () => document.getElementById(`${ROW.key}-description`)!.textContent ?? '';

  afterEach(cleanup);

  describe('SettingsDeleteAccountRow', () => {
    it('is one row with the button when signed in, the consequence below it', () => {
      auth.value = { authLoaded: true, isSignedIn: true, user: { id: 'u' }, signOut: vi.fn() };
      render(<SettingsDeleteAccountRow row={ROW} />);
      expect(screen.getByRole('button', { name: 'Delete Account' })).toBeTruthy();
      expect(description()).toContain(DELETE_ACCOUNT_SIGNED_IN);
    });

    it('offers a guest the way in beside the label, with no Delete button', () => {
      auth.value = { authLoaded: true, isSignedIn: false, user: null, signOut: vi.fn() };
      render(<SettingsDeleteAccountRow row={ROW} />);
      expect(screen.queryByRole('button', { name: 'Delete Account' })).toBeNull();
      expect(screen.getByRole('link', { name: 'Sign In' }).getAttribute('href')).toBe(
        '/sign-in/?redirect_url=%2Fexplorer',
      );
      expect(description()).toContain(DELETE_ACCOUNT_GUEST);
    });

    it('lands on liveworkspace.app’s Sorry to See You Go page once the account is deleted', async () => {
      const signOut = vi.fn(async () => {});
      auth.value = { authLoaded: true, isSignedIn: true, user: { id: 'u' }, signOut };
      render(<SettingsDeleteAccountRow row={ROW} />);
      fireEvent.click(screen.getByRole('button', { name: 'Delete Account' }));
      fireEvent.click(await screen.findByRole('button', { name: 'Finish Deleting' }));
      await waitFor(() =>
        expect(signOut).toHaveBeenCalledWith({
          redirectUrl: `${PLATFORM_SITE.url}/goodbye`,
          accountClosed: true,
        }),
      );
    });
  });
}
