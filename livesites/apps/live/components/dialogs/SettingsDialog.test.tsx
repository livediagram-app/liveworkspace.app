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
  viewKey: 'livesites:settings-view:v1',
  sample: {
    categoryId: 'editor',
    category: 'Editor',
    label: 'Middle-Mouse Pan',
    flipped: { middleMousePan: false },
  },
  kept: { stored: { middleMousePan: false }, label: /Middle-Mouse Pan/ },
  panelSections: { shown: ['Collaborate'], gone: ['Quick Style', 'Map', 'Layers'] },
  footnote: { label: 'Middle-Mouse Pan', says: /middle button/i },
});
