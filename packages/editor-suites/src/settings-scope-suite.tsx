import {
  __resetPreferencesKeptLocally,
  rememberPreferencesKeptLocally,
} from '@liveworkspace/workbench/lib/preferences-local-only';
import { act, cleanup, render } from '@testing-library/react';
import type { ComponentType } from 'react';
import { afterEach, describe, expect, it } from 'vitest';

// The header's This app / All switch (docs/specs/007-editor/user-preferences.md "This app or All"): one rule in every
// editor, from the shared Settings host. All only signed in, outside a workbench, and with preferences the account keeps.

const panel = { allowAll: null as boolean | null };
/** The shared panel, which says only whether it may offer All. */
export const settingsPanelMock = (): object => ({
  SettingsPanel: ({ allowAll }: { allowAll: boolean }) => {
    panel.allowAll = allowAll;
    return null;
  },
});
const who = { accountUserId: null as string | null, isSignedIn: false };
export const accountBootstrapMock = (): object => ({ useAccountBootstrap: () => who });
const session = { value: null as object | null };
export const workbenchSessionMock = (): object => ({ useWorkbenchSession: () => session.value });

/** An editor's Settings dialog over that panel. `opensInWorkbench`: false where the editor opens in none (livehuddle). */
export function describeSettingsScope<P extends object>(bindings: {
  SettingsDialog: ComponentType<{
    settings: P;
    onChange: (next: P) => void;
    onClose: () => void;
  }>;
  opensInWorkbench: boolean;
}): void {
  const { opensInWorkbench } = bindings;
  const SettingsDialog = bindings.SettingsDialog as unknown as ComponentType<{
    settings: object;
    onChange: () => void;
    onClose: () => void;
  }>;

  function open() {
    render(<SettingsDialog settings={{}} onChange={() => {}} onClose={() => {}} />);
    return panel.allowAll;
  }

  function signIn() {
    who.accountUserId = 'user_1';
    who.isSignedIn = true;
  }

  afterEach(() => {
    cleanup();
    panel.allowAll = null;
    who.accountUserId = null;
    who.isSignedIn = false;
    session.value = null;
    __resetPreferencesKeptLocally();
  });

  describe('SettingsDialog This app or All', () => {
    it('shows a guest this app alone', () => {
      expect(open()).toBe(false);
    });

    it('offers a signed-in account All', () => {
      signIn();
      expect(open()).toBe(true);
    });

    if (opensInWorkbench)
      it('shows a signed-in account inside a workbench this app alone', () => {
        signIn();
        session.value = { itemId: 'w1' };
        expect(open()).toBe(false);
      });
    else
      it('has no workbench to hide All in: signed in is enough', () => {
        signIn();
        expect(open()).toBe(true);
      });

    it('shows an account whose preferences stay in this browser this app alone', () => {
      signIn();
      rememberPreferencesKeptLocally('user_1');
      expect(open()).toBe(false);
    });

    it('drops All once the api says it keeps none, while Settings is open', () => {
      signIn();
      expect(open()).toBe(true);
      act(() => rememberPreferencesKeptLocally('user_1'));
      expect(panel.allowAll).toBe(false);
    });
  });
}
