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
vi.mock('@/lib/knowledge-tours', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  requestKnowledgeToursRelaunch: vi.fn(),
}));
const { SettingsDialog } = await import('./SettingsDialog');

describeSettingsScope({ SettingsDialog, opensInWorkbench: true });

// The Learn tours (docs/specs/007-editor/knowledge-tours.md "Settings"): rows turned on from off rerun on close.
describe('SettingsDialog tours on close', () => {
  it('reruns only the tours newly offered again', async () => {
    const { requestKnowledgeToursRelaunch } = await import('@/lib/knowledge-tours');
    const { relaunchTours } = await import('./SettingsDialog');
    const all = { knowledgeToursSeen: true } as never;
    relaunchTours(all, all);
    expect(requestKnowledgeToursRelaunch).toHaveBeenLastCalledWith([]);
    relaunchTours(all, {
      knowledgeTours: ['first-page', 'organise', 'ask', 'connect', 'share'],
    } as never);
    expect(requestKnowledgeToursRelaunch).toHaveBeenLastCalledWith(['trust']);
    relaunchTours(all, {});
    expect(requestKnowledgeToursRelaunch).toHaveBeenLastCalledWith([
      'first-page',
      'organise',
      'trust',
      'ask',
      'connect',
      'share',
    ]);
  });
});
