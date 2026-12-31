// @vitest-environment jsdom
import { describeWorkbenchMessages } from '@liveworkspace/editor-suites/workbench-messages-suite';
import { vi } from 'vitest';
import { WORKBENCH_SELECTION_SETTLE_MS } from '@livedocuments/api-schema';

// docs/specs/013-workspace/blueprints/workbench-embeds.md "Workbench messages".

const suite = vi.hoisted(
  () => () => import('@liveworkspace/editor-suites/workbench-messages-suite'),
);
vi.mock('@livedocuments/ui', async () => (await suite()).uiMock());

import { useWorkbenchMessages } from './useWorkbenchMessages';

describeWorkbenchMessages({
  noun: 'document',
  app: 'livedocuments',
  useWorkbenchMessages,
  WORKBENCH_SELECTION_SETTLE_MS,
  outlines: true,
});
