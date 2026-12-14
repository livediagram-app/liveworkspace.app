// The package.json of every workspace in a product folder (its apps/ and packages/), for the help editions'
// repo-wide guards, such as each edition's one-TypeScript check.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WORKSPACE_DIRS = ['apps', 'packages'];

/** One workspace's package.json, as read. */
export interface WorkspaceManifest {
  name?: string;
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
}

/** The package.json of every workspace under a product folder (`root`, a path or a file URL). */
export function workspaceManifests(root: string | URL): WorkspaceManifest[] {
  const dir = root instanceof URL ? fileURLToPath(root) : root;
  return WORKSPACE_DIRS.flatMap((sub) => {
    const parent = path.join(dir, sub);
    if (!existsSync(parent)) return [];
    return readdirSync(parent)
      .map((name) => path.join(parent, name, 'package.json'))
      .filter((file) => existsSync(file))
      .map((file) => JSON.parse(readFileSync(file, 'utf8')) as WorkspaceManifest);
  });
}
