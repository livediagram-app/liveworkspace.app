import { afterEach, describe, expect, it, vi } from 'vitest';
import type { App } from '@liveworkspace/index-client';
import { viewList } from './data/viewLists';
import type { ShownItem } from './data/overlay';
import { createFakeIndex, makeItem } from './test/fakeClient';
import type { ExplorerView } from './views';

// livesites in the Explorer as every other app is (liveworkspace/docs/specs/002-architecture/integrating-an-app.md
// "Hidden in some places"), in a build for each environment, since a local stack hides nothing.
describe('livesites in the Explorer’s lists', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it.each(['production', 'staging', undefined])(
    'built for %s, is an Opens In choice and a tile in What you can make',
    async (environment) => {
      vi.stubEnv('NEXT_PUBLIC_DEPLOY_ENV', environment);
      vi.resetModules();
      const { OPENS_IN_VALUES } = await import('./lens/dimensions');
      expect(OPENS_IN_VALUES).toContain('site');
      const { workTiles } = await import('./hero/work-kinds');
      expect(workTiles(null).map((t) => t.app)).toContain('livesites');
      const own = workTiles(['livesites']).filter((t) => !t.extra);
      expect(own.length).toBeGreaterThan(0);
      expect(own.every((t) => t.app === 'livesites')).toBe(true);
    },
  );

  const item = (app: App, over: Partial<ShownItem> = {}) =>
    ({ ...makeItem(1), app, folderId: null, teamId: null, ...over }) as ShownItem;
  const LISTS: [string, ExplorerView, Partial<ShownItem>][] = [
    ['My Work', { kind: 'all' }, {}],
    ['Recent', { kind: 'recent' }, {}],
    ['Shared', { kind: 'shared' }, {}],
    ['Trash', { kind: 'trash' }, { trashedAt: 1 }],
    ['Archive', { kind: 'archived' }, { archivedAt: 1 }],
    ['Search', { kind: 'search', q: 'home' }, {}],
  ];

  it.each(LISTS)('%s holds only sites once livesites is picked', (_name, view, over) => {
    const list = viewList(createFakeIndex().client, view, undefined, null, 'livesites')!;
    expect(list.belongs(item('livesites', over))).toBe(true);
    expect(list.belongs(item('livedesign', over))).toBe(false);
  });
});
