import { describe, expect, it } from 'vitest';
import { localPaths, packagePath } from './local-paths.js';

const MAIN = '/Users/me/Code/liveworkspace';
const TREE = '/Users/me/Code/liveworkspace/.claude/worktrees/agent-ab12';

describe.each([MAIN, TREE])('packagePath in %s', (repo) => {
  const root = `${repo}/packages/settings-ui`;

  it('makes an absolute path under the package relative to it', () => {
    expect(packagePath(`${root}/src/A.tsx`, root, repo)).toBe('src/A.tsx');
  });

  it('makes a path from the repo root relative to the package', () => {
    expect(packagePath('packages/settings-ui/src/A.tsx', root, repo)).toBe('src/A.tsx');
    expect(packagePath('packages/settings-ui/src/**/*.ts', root, repo)).toBe('src/**/*.ts');
  });

  it('keeps a negation', () => {
    expect(packagePath(`!${root}/src/A.tsx`, root, repo)).toBe('!src/A.tsx');
    expect(packagePath('!packages/settings-ui/src/A.tsx', root, repo)).toBe('!src/A.tsx');
  });

  it('leaves a package-relative path, a glob and another package alone', () => {
    expect(packagePath('src/A.tsx', root, repo)).toBe('src/A.tsx');
    expect(packagePath('{src,lib}/**/*.ts', root, repo)).toBe('{src,lib}/**/*.ts');
    expect(packagePath(`${repo}/packages/other/src/A.tsx`, root, repo)).toBe(
      `${repo}/packages/other/src/A.tsx`,
    );
    expect(packagePath('packages/settings-uix/src/A.tsx', root, repo)).toBe(
      'packages/settings-uix/src/A.tsx',
    );
  });

  it('leaves everything alone at the repo root itself', () => {
    expect(packagePath('src/A.tsx', repo, repo)).toBe('src/A.tsx');
    expect(packagePath(`${repo}/src/A.tsx`, repo, repo)).toBe('src/A.tsx');
  });
});

describe('localPaths', () => {
  const run = (config, repoRoot) => {
    localPaths(repoRoot).config(config);
    return config;
  };

  it('rewrites coverage.include and related for the package at root', () => {
    const config = run(
      {
        root: `${TREE}/packages/settings-ui`,
        test: {
          coverage: {
            include: ['packages/settings-ui/src/A.tsx', `${TREE}/packages/settings-ui/src/B.tsx`],
          },
          related: ['packages/settings-ui/src/A.tsx'],
        },
      },
      TREE,
    );
    expect(config.test.coverage.include).toEqual(['src/A.tsx', 'src/B.tsx']);
    expect(config.test.related).toEqual(['src/A.tsx']);
  });

  it('uses the working folder when the config sets no root', () => {
    const config = run(
      { test: { coverage: { include: [`${process.cwd()}/src/A.tsx`] } } },
      process.cwd(),
    );
    expect(config.test.coverage.include).toEqual(['src/A.tsx']);
  });

  it('does nothing without a test section, without include, or with a string', () => {
    expect(run({}, MAIN)).toEqual({});
    expect(run({ test: {} }, MAIN)).toEqual({ test: {} });
    expect(run({ test: { coverage: { include: 'x' }, related: 'y' } }, MAIN)).toEqual({
      test: { coverage: { include: 'x' }, related: 'y' },
    });
  });

  it('defaults to this monorepo', () => {
    expect(localPaths().name).toBe('liveworkspace:local-paths');
  });
});
