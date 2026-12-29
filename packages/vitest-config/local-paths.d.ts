import type { Plugin } from 'vite';

/** `path` as the package at `root` reads it (absolute or from the repo root → package-relative); see local-paths.js. */
export declare function packagePath(path: string, root: string, repoRoot: string): string;

/** Rewrites `--coverage.include` and `vitest related` paths to the package's own; see local-paths.js. */
export declare function localPaths(repoRoot?: string): Plugin;
