// @vitest-environment jsdom
import { describeSettingsScope } from '@liveworkspace/editor-suites/settings-scope-suite';
import { vi, describe, expect, it } from 'vitest';

// The header's This app / All switch (docs/specs/007-editor/user-preferences.md "This app or All"), in this editor.
const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/settings-scope-suite'));
vi.mock('@liveworkspace/settings-ui', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...(await suite()).settingsPanelMock(),
}));
vi.mock('@/hooks/persistence/useAccountBootstrap', async () =>
  (await suite()).accountBootstrapMock(),
);
vi.mock('@/components/providers/workbench-session-context', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...(await suite()).workbenchSessionMock(),
}));
vi.mock('@/lib/watch-relaunch', () => ({ requestWatchRelaunch: vi.fn() }));
vi.mock('@/lib/watch-topics', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  // A mode is owed while its flag is up, for these tests.
  topicsOwed: (prefs: Record<string, unknown>, mode: string) => (prefs[mode] ? ['topic'] : []),
}));
const { SettingsDialog } = await import('./SettingsDialog');

describeSettingsScope({ SettingsDialog, opensInWorkbench: true });

// Watch It Built (docs/specs/007-editor/watch-it-built.md "Settings"): a mode owed again as Settings closes, and not
// when it opened, opens its start panel.
describe('SettingsDialog tours on close', () => {
  it('reopens only the modes turned back on', async () => {
    const { requestWatchRelaunch } = await import('@/lib/watch-relaunch');
    const { relaunchTours } = await import('./SettingsDialog');
    relaunchTours({ draw: true } as never, { diagram: true, draw: true } as never);
    expect(vi.mocked(requestWatchRelaunch).mock.calls).toEqual([['diagram']]);
  });
});
