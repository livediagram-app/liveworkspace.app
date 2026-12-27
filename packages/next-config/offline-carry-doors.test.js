import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// liveworkspace/docs/specs/004-index/one-explorer.md "Offline comes along": an editor leaving for the Explorer by
// itself carries the app's Offline list, as a followed link does. Followed links are caught in one place
// (startOfflineCarry); a page's own move is not, so each one says so (carryToExplorer). It reads whole editors, so it
// lives with this package's other tree scans, which CI runs on every script's change (turbo.json).

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const EDITORS = [
  'livediagram/apps/editor',
  'livehuddle/apps/editor',
  'livedesign/apps/live',
  'livedocuments/apps/editor',
  'liveplanner/apps/editor',
  'liveknowledge/apps/editor',
];
const FOLDERS = [
  ...EDITORS.flatMap((e) => ['app', 'components', 'hooks', 'lib'].map((d) => join(e, d))),
  'packages/workbench/src',
];

/** @param {string} dir @returns {string[]} */
function sources(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : sources(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

// A page's own move, with the start of where it goes.
const MOVE = /(?:location\.(?:assign|replace)|AppLocation|window\.open)\(\s*([\s\S]{0,90})/g;
const TO_EXPLORER = /^[^;]*?(?:explorerHref\(|explorerPath\(|\/explorer[`'"/?])/;
// Offline's own view is on this address, where the list itself is.
const OFFLINE = /explorerHref\('offline'\)/;

/** The moves in `source` that go to the Explorer without the list. @param {string} source */
function barePlaces(source) {
  return [...source.matchAll(MOVE)]
    .map((m) => m[1])
    .filter(
      (to) => TO_EXPLORER.test(to) && !to.startsWith('carryToExplorer(') && !OFFLINE.test(to),
    );
}

describe('an editor leaving for the Explorer by itself', () => {
  it('carries Offline’s list, in every editor and the shared package', () => {
    const bare = FOLDERS.flatMap((folder) =>
      sources(join(ROOT, folder)).flatMap((file) =>
        barePlaces(readFileSync(file, 'utf8')).map((to) => `${relative(ROOT, file)}: ${to}`),
      ),
    );
    expect(bare).toEqual([]);
  });

  it('carries it when the open item is archived or deleted', () => {
    for (const file of ['archived.ts', 'open-item-delete-undo.ts']) {
      const source = readFileSync(join(ROOT, 'packages/workbench/src/lib', file), 'utf8');
      expect(source).toContain('window.location.assign(carryToExplorer(href))');
      expect(source).not.toContain('window.location.assign(href)');
    }
  });

  it('tells a bare move from one that carries', () => {
    expect(barePlaces("window.location.assign('/explorer?ended=revoked');")).toHaveLength(1);
    expect(barePlaces('assignAppLocation(\n  `${origin}${explorerPath(view)}`,\n);')).toHaveLength(
      1,
    );
    expect(barePlaces("window.location.assign(carryToExplorer('/explorer'));")).toEqual([]);
    expect(barePlaces("window.location.assign(explorerHref('offline'));")).toEqual([]);
    expect(barePlaces("window.location.assign('/new');")).toEqual([]);
  });
});
