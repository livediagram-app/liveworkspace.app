// @vitest-environment jsdom
import { describeSettingsDialog } from '@liveworkspace/editor-suites/settings-dialog-suite';
import { vi } from 'vitest';
import { SettingsDialog } from './SettingsDialog';
import { visibleCategories } from './settings/settings-catalogue';

const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/settings-dialog-suite'));
vi.mock('@/hooks/persistence/useAccountBootstrap', async () =>
  (await suite()).accountBootstrapMock(),
);

describeSettingsDialog({
  SettingsDialog,
  visibleCategories,
  viewKey: 'liveknowledge:settings-view:v1',
  sample: {
    categoryId: 'appearance',
    category: 'Appearance',
    label: 'Button Labels',
    flipped: { dockButtonNames: false },
  },
  kept: { stored: { dockButtonNames: false }, label: /Button Labels/ },
  panelSections: { shown: ['Collaborate'], gone: ['Quick Style', 'Layers'] },
  footnote: { label: 'Button Labels', says: /names the buttons/i },
});
