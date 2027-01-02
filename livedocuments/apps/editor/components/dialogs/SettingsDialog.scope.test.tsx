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
vi.mock('@/lib/pages-tour', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  requestPagesTourRelaunch: vi.fn(),
}));
const { SettingsDialog } = await import('./SettingsDialog');

describeSettingsScope({ SettingsDialog, opensInWorkbench: true });

// The Pages tour (docs/specs/007-editor/pages-tour.md): a kind's row turned on from off reruns it on close.
describe('SettingsDialog tours on close', () => {
  it('reruns the Pages tour only when a kind is owed again', async () => {
    const { requestPagesTourRelaunch } = await import('@/lib/pages-tour');
    const { relaunchTours } = await import('./SettingsDialog');
    const all = { pagesTourKinds: ['slide', 'infographic', 'article', 'flashcard'] } as never;
    relaunchTours(all, all);
    expect(requestPagesTourRelaunch).not.toHaveBeenCalled();
    relaunchTours(all, { pagesTourKinds: ['slide'] } as never);
    expect(requestPagesTourRelaunch).toHaveBeenCalledOnce();
  });
});
