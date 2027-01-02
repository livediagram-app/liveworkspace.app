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
  viewKey: 'livedocuments:settings-view:v1',
  sample: {
    categoryId: 'editor',
    category: 'Editor',
    label: 'Quick-Add on Hover',
    flipped: { quickAddOnHover: true },
  },
  kept: { stored: { alignmentGuides: false }, label: /Alignment Guides/ },
  panelSections: { shown: ['Quick Style', 'Map', 'Collaborate'], gone: ['Layers'] },
  footnote: { label: 'Alignment Guides', says: /snap lines/i },
});
