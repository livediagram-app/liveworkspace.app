import { describeApiRename } from '@liveworkspace/api-core/testing/api-rename-suite';
import { vi } from 'vitest';
import { sqliteD1 } from '../test-sqlite-d1';
import { clearGrantCacheForTests, setGrantVerifierForTests } from '../index-service';
import { makeTestRouteContext } from './test-route-context';
import { handleProjects } from './projects';

// What reached the index's rename: each `updateItem` the worker sent.
const { index } = vi.hoisted(() => ({
  index: { renames: [] as { id: string; input: unknown }[] },
}));
vi.mock('../index-service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../index-service')>()),
  indexFor: () => ({
    updateItem: async (id: string, input: unknown) => {
      index.renames.push({ id, input });
      return { item: {} };
    },
  }),
}));

// A rename through the API reaches the index; the editor's own does not.
describeApiRename({
  item: 'project',
  store: 'plan',
  sqliteD1,
  clearGrantCacheForTests,
  setGrantVerifierForTests,
  makeTestRouteContext,
  handleItems: handleProjects,
  index,
});
