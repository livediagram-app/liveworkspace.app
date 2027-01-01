// @vitest-environment jsdom
import { vi } from 'vitest';
import { describeTableAxisMenu } from '@liveworkspace/workbench/lib/testing/table-view-suite';
import { TableView } from './TableView';

// Touch keeps the ⋯ triggers on screen without a hover (TableAxisTriggers).
vi.mock('@liveworkspace/workbench/hooks/ui/useIsMobileViewport', async (load) => ({
  ...(await load<object>()),
  useIsMobileViewport: () => true,
}));

describeTableAxisMenu(TableView);
