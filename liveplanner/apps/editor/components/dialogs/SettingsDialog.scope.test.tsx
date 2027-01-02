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
vi.mock('@/lib/plan-tour', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  requestPlanTourRelaunch: vi.fn(),
}));
vi.mock('@/lib/form-tour', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  requestFormTourRelaunch: vi.fn(),
}));
const { SettingsDialog } = await import('./SettingsDialog');

describeSettingsScope({ SettingsDialog, opensInWorkbench: true });

// The Plan and Forms tours (docs/specs/026-plan/plan-tour.md, docs/specs/030-forms/forms.md): a row turned on from
// off reruns its tour on close.
describe('SettingsDialog tours on close', () => {
  it('reruns each tour only when its row was turned on from off', async () => {
    const { requestPlanTourRelaunch, PLAN_TOUR_TRACKS } = await import('@/lib/plan-tour');
    const { requestFormTourRelaunch } = await import('@/lib/form-tour');
    const { relaunchTours } = await import('./SettingsDialog');
    const all = { planTourTracks: [...PLAN_TOUR_TRACKS], formTourSeen: true } as never;
    relaunchTours(all, all);
    expect(requestPlanTourRelaunch).not.toHaveBeenCalled();
    expect(requestFormTourRelaunch).not.toHaveBeenCalled();
    relaunchTours(all, { planTourTracks: [], formTourSeen: false });
    expect(requestPlanTourRelaunch).toHaveBeenCalledOnce();
    expect(requestFormTourRelaunch).toHaveBeenCalledOnce();
  });
});
