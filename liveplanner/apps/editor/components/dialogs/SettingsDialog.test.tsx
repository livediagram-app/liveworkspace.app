// @vitest-environment jsdom
import { describeSettingsDialog } from '@liveworkspace/editor-suites/settings-dialog-suite';
import { expect, it, vi } from 'vitest';
import { SettingsDialog } from './SettingsDialog';
import { visibleCategories } from './settings/settings-catalogue';

const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/settings-dialog-suite'));
vi.mock('@/hooks/persistence/useAccountBootstrap', async () =>
  (await suite()).accountBootstrapMock(),
);

describeSettingsDialog({
  SettingsDialog,
  visibleCategories,
  viewKey: 'liveplanner:settings-view:v1',
  sample: {
    categoryId: 'tours',
    category: 'Getting Started',
    label: /Forms Tour/,
    flipped: { formTourSeen: true },
  },
  kept: { stored: { formTourSeen: true }, label: /Forms Tour/ },
  panelSections: { shown: ['Collaborate'], gone: [] },
  footnote: { label: /Forms Tour/, says: /On a Form tab/ },
});

// docs/specs/007-editor/power-user-mode.md "What happens to stored preferences": the Editor category held only the
// mode's rows, so it goes with them.
it('has no Editor category', () => {
  expect(
    visibleCategories({ emailEnabled: true, signedIn: false }).map((c) => c.label),
  ).not.toContain('Editor');
});
