// @vitest-environment jsdom
import { describeSearchPanel } from '@liveworkspace/editor-suites/search-panel-suite';
import { vi } from 'vitest';
import { SearchPanel } from './SearchPanel';

const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/search-panel-suite'));
vi.mock('@/lib/telemetry', async (original) => (await suite()).telemetryMock(original));

describeSearchPanel({
  noun: 'site',
  SearchPanel,
  placeholder: {
    inItem: 'Search sites, folders, teams, tabs, elements, help…',
    outside: 'Search sites, folders, teams, help…',
  },
  searched: {
    inItem: 'sites, tabs, elements, help or blog articles',
    outside: 'sites, folders, help or blog articles',
  },
});
