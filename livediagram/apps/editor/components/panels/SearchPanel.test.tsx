// @vitest-environment jsdom
import { describeSearchPanel } from '@liveworkspace/editor-suites/search-panel-suite';
import { vi } from 'vitest';
import { SearchPanel } from './SearchPanel';

const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/search-panel-suite'));
vi.mock('@/lib/telemetry', async (original) => (await suite()).telemetryMock(original));

describeSearchPanel({
  noun: 'document',
  SearchPanel,
  placeholder: {
    inItem: 'Search canvases, folders, teams, tabs, elements, help...',
    outside: 'Search canvases, folders, teams, help...',
  },
  searched: {
    inItem: 'canvases, tabs, elements, help or blog articles',
    outside: 'canvases, folders, help or blog articles',
  },
});
