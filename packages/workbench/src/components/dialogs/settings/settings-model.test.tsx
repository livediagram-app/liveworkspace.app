// @vitest-environment jsdom
// An editor's catalogue as the shared Settings view's model (each product's docs/specs/007-editor/user-preferences.md
// "One Settings view for every app"): each kind of row goes to what draws it. Every editor runs its own dialog tests
// over its own binding.

import type { SettingsRow } from '@liveworkspace/settings-ui';
import { cleanup, render, screen } from '@testing-library/react';
import { SettingsUiKitProvider, type SettingsUiKit } from '@liveworkspace/settings-ui';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSettingsModel } from './settings-model';

type Prefs = { grid?: boolean };
const named = (name: string) => () => <p>{name}</p>;
const ResetSettings = vi.fn(named('reset'));
const setAppearance = vi.fn();
const track = vi.fn();

const config = {
  track,
  sharedAcrossApps: (key: string) => key === 'grid',
  shortcutSections: [] as never,
  categoryIcon: (id: never) => `icon of ${String(id)}`,
  useAppearance: () => ({ setting: 'dark' as const, set: setAppearance }),
  useShortcutsEnabled: () => ({ enabled: true, setEnabled: vi.fn() }),
  rows: {
    Tokens: named('tokens'),
    Identity: named('identity'),
    ResetSettings,
    DeleteAccount: named('delete'),
    DefaultFolders: named('folders'),
  },
};
const row = (kind: string) => ({ kind, key: kind, label: kind, description: '' });
const category = (...rows: object[]) => [{ id: 'c', label: 'C', rows }] as never;
const kit = { HelpLink: () => null } as unknown as SettingsUiKit;
const draw = (r: SettingsRow) =>
  render(
    <SettingsUiKitProvider kit={kit}>
      {(r as { render: () => ReactNode }).render()}
    </SettingsUiKitProvider>,
  );

describe('the settings model', () => {
  afterEach(cleanup);
  const model = createSettingsModel<Prefs>({ ...config, drawOwnRow: null });
  const rowsOf = (rows: object[], options?: object) =>
    model(category(...rows), {}, vi.fn(), options)[0]!.rows;

  it("draws each of the editors' own rows with the editor's part", () => {
    for (const [kind, words] of [
      ['tokens', 'tokens'],
      ['identity', 'identity'],
      ['resetSettings', 'reset'],
      ['deleteAccount', 'delete'],
      ['defaultFolders', 'folders'],
    ] as const) {
      draw(rowsOf([row(kind)])[0]!);
      expect(screen.getByText(words)).toBeTruthy();
      cleanup();
    }
  });

  it("draws the device's own switches and choice", () => {
    draw(rowsOf([row('appearance')])[0]!);
    screen.getByRole('radio', { name: 'Light' }).click();
    expect(setAppearance).toHaveBeenCalledWith('light');
    cleanup();
    draw(rowsOf([row('shortcuts')])[0]!);
    expect(screen.getByRole('switch').getAttribute('aria-checked')).toBe('true');
    cleanup();
    draw(rowsOf([row('hideCursors')])[0]!);
    expect(screen.getByRole('switch').getAttribute('aria-checked')).toBe('false');
    cleanup();
    expect(draw(rowsOf([row('cookieChoice')])[0]!).container.childElementCount).toBeGreaterThan(0);
    expect(rowsOf([row('shortcutList')])[0]).toMatchObject({ kind: 'shortcutList', sections: [] });
  });

  it('marks a reset as reaching every app only with the account behind it', () => {
    expect(rowsOf([row('resetSettings')])[0]).not.toHaveProperty('allApps');
    const accountRequest = vi.fn();
    expect(rowsOf([row('resetSettings')], { accountRequest })[0]).toHaveProperty('allApps', true);
    expect(rowsOf([row('deleteAccount')])[0]).toHaveProperty('allApps', true);
  });

  it('writes a standard row, told of first, and marks the ones every app shares', () => {
    const onChange = vi.fn();
    const toggle = {
      ...row('toggle'),
      key: 'grid',
      event: { category: 'UI', on: 'GridOn', off: 'GridOff' },
      read: (p: Prefs) => p.grid !== false,
      write: (p: Prefs, next: boolean) => ({ ...p, grid: next }),
    };
    const [bound] = model(category(toggle), {}, onChange)[0]!.rows;
    expect(bound).toMatchObject({ kind: 'toggle', value: true, allApps: true });
    (bound as { onChange: (next: boolean) => void }).onChange(false);
    expect(onChange).toHaveBeenCalledWith({ grid: false });
    expect(track.mock.invocationCallOrder[0]!).toBeLessThan(onChange.mock.invocationCallOrder[0]!);
  });

  it('hands a kind only one editor has to that editor, and draws nothing for it elsewhere', () => {
    const drawOwnRow = vi.fn(() => <p>mine</p>);
    const own = createSettingsModel<Prefs, ReturnType<typeof row>>({ ...config, drawOwnRow });
    draw(own(category(row('retiredParts')), { grid: true }, vi.fn())[0]!.rows[0]!);
    expect(screen.getByText('mine')).toBeTruthy();
    expect(drawOwnRow).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'retiredParts' }),
      expect.objectContaining({ settings: { grid: true } }),
    );
    cleanup();
    expect(draw(rowsOf([row('retiredParts')])[0]!).container.childElementCount).toBe(0);
  });

  it("keeps a category's place, notes and folds", () => {
    const extras = {
      parent: 'account',
      aliases: ['keys'],
      sectionNotes: { Email: 'note' },
      collapsedSections: ['More'],
    };
    const [full, bare] = model(
      [
        { id: 'tokens', label: 'Tokens', rows: [], ...extras },
        { id: 'c', label: 'C', rows: [] },
      ] as never,
      {},
      vi.fn(),
    );
    expect(full).toEqual({
      id: 'tokens',
      label: 'Tokens',
      icon: 'icon of tokens',
      rows: [],
      ...extras,
    });
    expect(bare).toEqual({ id: 'c', label: 'C', icon: 'icon of c', rows: [] });
  });
});
