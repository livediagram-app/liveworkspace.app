import { afterEach, describe, expect, it, vi } from 'vitest';

// docs/ci.md "Speed budgets": a test's time limit is raised under coverage, once for every workspace.
const configWith = async (...args) => {
  vi.resetModules();
  vi.spyOn(process, 'argv', 'get').mockReturnValue(['node', 'vitest', 'run', ...args]);
  return import('./index.js');
};

afterEach(() => vi.restoreAllMocks());

describe('the time a test may take', () => {
  it('is 30 seconds under coverage', async () => {
    const { defineProject } = await configWith('--coverage');
    expect(defineProject().test.testTimeout).toBe(30_000);
  });

  it('is Vitest’s own in a plain run', async () => {
    const { defineProject } = await configWith();
    expect(defineProject().test.testTimeout).toBeUndefined();
  });

  it('is the workspace’s where it sets one', async () => {
    const { defineProject } = await configWith('--coverage');
    expect(defineProject({ test: { testTimeout: 60_000 } }).test.testTimeout).toBe(60_000);
  });
});
