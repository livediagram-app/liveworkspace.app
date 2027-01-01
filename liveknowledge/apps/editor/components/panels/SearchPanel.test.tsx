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
    inItem: 'Search this knowledgebase, then everything else...',
    outside: 'Search knowledgebases, folders, teams, help...',
  },
  searched: {
    inItem: 'knowledgebases, pages, elements, help or blog articles',
    outside: 'knowledgebases, folders, help or blog articles',
  },
});
