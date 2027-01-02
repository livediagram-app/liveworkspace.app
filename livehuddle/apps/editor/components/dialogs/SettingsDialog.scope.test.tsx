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
vi.mock('@/lib/avatar-tour', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  requestAvatarTourRelaunch: vi.fn(),
}));
const { SettingsDialog } = await import('./SettingsDialog');

describeSettingsScope({ SettingsDialog, opensInWorkbench: false });

// The Receptionist's welcome (docs/specs/008-canvas/receptionist.md): its row turned on from off has him welcome again.
describe('SettingsDialog tours on close', () => {
  it('asks the Receptionist again only when his row was turned on from off', async () => {
    const { requestAvatarTourRelaunch } = await import('@/lib/avatar-tour');
    const { relaunchTours } = await import('./SettingsDialog');
    relaunchTours({ avatarTourSeen: true }, { avatarTourSeen: true });
    expect(requestAvatarTourRelaunch).not.toHaveBeenCalled();
    relaunchTours({ avatarTourSeen: true }, {});
    expect(requestAvatarTourRelaunch).toHaveBeenCalledOnce();
  });
});
