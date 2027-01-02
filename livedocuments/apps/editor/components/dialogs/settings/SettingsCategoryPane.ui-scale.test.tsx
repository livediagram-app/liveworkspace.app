// @vitest-environment jsdom
import { describeUiScaleRows } from '@liveworkspace/editor-suites/settings-ui-scale-suite';
import { vi } from 'vitest';

// docs/specs/007-editor/ui-scale.md "In Settings", over this editor's own catalogue.
const suite = vi.hoisted(
  () => () => import('@liveworkspace/editor-suites/settings-ui-scale-suite'),
);
vi.mock('@liveworkspace/workbench/hooks/ui/useIsMobileViewport', async () =>
  (await suite()).mobileViewportMock(),
);
vi.mock('@/lib/telemetry', async () => (await suite()).telemetryMock());

import { SETTINGS_CATEGORIES } from './settings-catalogue';
import { SettingsCategoryPane } from './test-pane';

describeUiScaleRows({ SETTINGS_CATEGORIES, SettingsCategoryPane });
