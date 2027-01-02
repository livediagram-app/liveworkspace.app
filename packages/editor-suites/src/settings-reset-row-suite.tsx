import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { SettingsRequest } from '@liveworkspace/workbench/lib/suite-parts-testing';
import type { ComponentType } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// Settings > Account > Danger Zone: Reset All Settings, directly above Delete Account
// (docs/specs/007-editor/user-preferences.md). Signed in, one DELETE resets the account's settings in every app and
// this editor's copy drops to its defaults; a guest's resets only this editor's copy, in this browser.

type Row = { key: string; kind: string; label: string; description: string; section?: string };

/** An editor's Reset row, signed in or not by the request it is handed. The caller mocks the sign-in it reads. */
export function describeResetSettingsRow<R extends Row, P extends object>(bindings: {
  SETTINGS_CATEGORIES: readonly { id: string; rows: readonly Row[] }[];
  SettingsResetSettingsRow: ComponentType<{
    row: R;
    settings: P;
    onChange: (next: P) => void;
    accountRequest: SettingsRequest | null;
  }>;
  /** A person's stored settings with some of this editor's own: every one goes but the usage-events choice, a consent. */
  stored: P;
}): void {
  const { SETTINGS_CATEGORIES, SettingsResetSettingsRow, stored: STORED } = bindings;
  const account = SETTINGS_CATEGORIES.find((c) => c.id === 'account')!;
  const ROW = account.rows.find((r) => r.kind === 'resetSettings') as R;

  // A reset that lands is told to the whole page (its row then says Settings Reset for a moment wherever it is drawn),
  // so the one that succeeds signed in runs last.
  afterEach(cleanup);

  function confirmReset() {
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    const popover = screen.getByRole('alertdialog', { name: 'Reset all your settings?' });
    fireEvent.click(within(popover).getByRole('button', { name: 'Reset' }));
  }

  describe('Reset All Settings', () => {
    it('sits in the Danger Zone directly above Delete Account', () => {
      const keys = account.rows.map((r) => r.key);
      expect(ROW.section).toBe('Danger Zone');
      expect(ROW.label).toBe('Reset All Settings');
      expect(keys.indexOf('resetSettings')).toBe(keys.indexOf('deleteAccount') - 1);
    });

    it('for a guest, drops this editor’s copy to its defaults in this browser, sending nothing', async () => {
      const onChange = vi.fn();
      render(
        <SettingsResetSettingsRow
          row={ROW}
          settings={STORED}
          onChange={onChange}
          accountRequest={null}
        />,
      );
      expect(screen.getByText(/in this browser/)).toBeTruthy();
      confirmReset();
      expect(await screen.findByText('Settings Reset')).toBeTruthy();
      // Every key goes but the usage-events choice, a consent.
      expect(onChange).toHaveBeenCalledWith({ telemetryEnabled: false });
    });

    it('signed in, keeps everything when the server refuses, and says so with Try Again', async () => {
      const request = vi.fn(async () => ({
        ok: false,
        status: 0,
        error: 'offline',
      })) as unknown as SettingsRequest;
      const onChange = vi.fn();
      render(
        <SettingsResetSettingsRow
          row={ROW}
          settings={STORED}
          onChange={onChange}
          accountRequest={request}
        />,
      );
      confirmReset();
      const note = await screen.findByRole('alert');
      expect(note.textContent).toMatch(/Your settings weren’t reset/);
      expect(within(note).getByRole('button', { name: 'Try Again' })).toBeTruthy();
      expect(onChange).not.toHaveBeenCalled();
    });

    it('signed in, resets the account’s settings in every app, then this editor’s copy', async () => {
      const order: string[] = [];
      const request = vi.fn(async (path: string, method?: string) => {
        order.push(`${method} ${path}`);
        return { ok: true, data: { all: { telemetryEnabled: false } } };
      }) as unknown as SettingsRequest;
      const onChange = vi.fn(() => order.push('local'));
      render(
        <SettingsResetSettingsRow
          row={ROW}
          settings={STORED}
          onChange={onChange}
          accountRequest={request}
        />,
      );
      expect(screen.getByText(/in every liveworkspace app/)).toBeTruthy();
      confirmReset();
      expect(await screen.findByText('Settings Reset')).toBeTruthy();
      expect(order).toEqual(['DELETE /settings', 'local']);
      expect(onChange).toHaveBeenCalledWith({ telemetryEnabled: false });
    });
  });
}
