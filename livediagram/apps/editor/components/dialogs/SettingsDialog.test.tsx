// @vitest-environment jsdom
import { describeSettingsDialog } from '@liveworkspace/editor-suites/settings-dialog-suite';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { WATCH_RELAUNCH_EVENT } from '@/lib/watch-relaunch';
import { SettingsDialog } from './SettingsDialog';
import { visibleCategories } from './settings/settings-catalogue';

const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/settings-dialog-suite'));
vi.mock('@/hooks/persistence/useAccountBootstrap', async () =>
  (await suite()).accountBootstrapMock(),
);

describeSettingsDialog({
  SettingsDialog,
  visibleCategories,
  viewKey: 'livediagram:settings-view:v1',
  sample: {
    categoryId: 'editor',
    category: 'Editor',
    label: 'Quick-Add on Hover',
    flipped: { quickAddOnHover: true },
  },
  kept: { stored: { alignmentGuides: false }, label: /Alignment Guides/ },
  panelSections: { shown: ['Layers'], gone: [] },
  footnote: { label: 'Alignment Guides', says: /snap lines/i },
});

it('leaves the Diagram tour be when its row was on already', () => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  const relaunch = vi.fn();
  window.addEventListener(WATCH_RELAUNCH_EVENT, relaunch);
  render(<SettingsDialog settings={{}} onChange={() => {}} onClose={() => {}} />);
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  // Left on, not turned on from off: nothing reruns.
  expect(relaunch).not.toHaveBeenCalled();
  window.removeEventListener(WATCH_RELAUNCH_EVENT, relaunch);
});
