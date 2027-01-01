import { describe, expect, it } from 'vitest';
import { APPS } from '@liveworkspace/index-client';
import {
  explorerPath,
  retiredAddressOf,
  sameView,
  teamFilesView,
  viewFromLocation,
  withoutOwnSpace,
  type ExplorerView,
} from './views';
import { FILE_WORDS, kindWords, siteOf } from './words';

describe('a team’s tabs', () => {
  it('writes every tab but the Dashboard into the address, before the lens', () => {
    expect(explorerPath({ kind: 'team', id: 'T1' })).toBe('/explorer/team?id=T1');
    expect(explorerPath({ kind: 'team', id: 'T1', tab: 'dashboard' })).toBe('/explorer/team?id=T1');
    expect(explorerPath({ kind: 'team', id: 'T1', tab: 'files', q: 'opens-in:plan' })).toBe(
      '/explorer/team?id=T1&tab=files&q=opens-in%3Aplan',
    );
    expect(explorerPath(teamFilesView('T1'))).toBe('/explorer/team?id=T1&tab=files');
    expect(explorerPath({ kind: 'team', id: 'T1', tab: 'people' })).toBe(
      '/explorer/team?id=T1&tab=people',
    );
    // People opened at a member (the Dashboard's People); `at` rides People alone.
    expect(explorerPath({ kind: 'team', id: 'T1', tab: 'people', at: 'm 1' })).toBe(
      '/explorer/team?id=T1&tab=people&at=m%201',
    );
    expect(explorerPath({ kind: 'team', id: 'T1', tab: 'usage', at: 'm1' })).toBe(
      '/explorer/team?id=T1&tab=usage',
    );
  });

  it('reads no tab, an unknown tab or an older link’s Library tab as the Dashboard', () => {
    for (const search of ['id=T1', 'id=T1&tab=nope', 'id=T1&tab=library']) {
      expect(viewFromLocation('/explorer/team', search)).toEqual({ kind: 'team', id: 'T1' });
    }
    expect(viewFromLocation('/explorer/team', 'id=T1&tab=files')).toEqual({
      kind: 'team',
      id: 'T1',
      tab: 'files',
    });
    // A lens is the Files list's: an older link with one and no tab is Files.
    expect(viewFromLocation('/explorer/team', 'id=T1&q=x')).toEqual({
      kind: 'team',
      id: 'T1',
      tab: 'files',
      q: 'x',
    });
    expect(viewFromLocation('/explorer/team', 'id=T1&tab=people&at=m1')).toEqual({
      kind: 'team',
      id: 'T1',
      tab: 'people',
      at: 'm1',
    });

    expect(viewFromLocation('/explorer/team', 'id=T1&tab=people')).toEqual({
      kind: 'team',
      id: 'T1',
      tab: 'people',
    });
    expect(viewFromLocation('/explorer/team', 'id=T1&tab=audit')).toEqual({
      kind: 'team',
      id: 'T1',
      tab: 'audit',
    });
  });

  it('is one place whatever the tab, so the sidebar keeps the team lit', () => {
    expect(sameView({ kind: 'team', id: 'T1' }, { kind: 'team', id: 'T1', tab: 'audit' })).toBe(
      true,
    );
    expect(sameView({ kind: 'team', id: 'T1' }, { kind: 'team', id: 'T2', tab: 'audit' })).toBe(
      false,
    );
  });
});

describe('views and their addresses', () => {
  const views: ExplorerView[] = [
    { kind: 'home' },
    { kind: 'all' },
    { kind: 'recent' },
    { kind: 'shared' },
    { kind: 'trash' },
    { kind: 'inbox' },
    { kind: 'search', q: 'q3 & plans' },
    { kind: 'folder', id: 'f1' },
    { kind: 'team', id: 'team-1' },
    { kind: 'team', id: 'team-1', folderId: 'f2' },
    { kind: 'team', id: 'team-1', tab: 'people' },
    { kind: 'team', id: 'team-1', tab: 'audit' },
    { kind: 'invites' },
    { kind: 'gallery' },
    { kind: 'shape-libraries' },
    { kind: 'offline' },
    { kind: 'offline', q: 'edited:7d road' },
  ];
  it.each(views)('round-trips %o', (view) => {
    const path = explorerPath(view, '/explorer');
    const [pathname, search = ''] = path.split('?');
    expect(viewFromLocation(pathname!, search)).toEqual(view);
  });

  it('falls back to Home for an unknown address or a folder without an id', () => {
    expect(viewFromLocation('/explorer/activity-feed')).toEqual({ kind: 'home' });
    // Tags are gone; an old link lands on Home.
    expect(viewFromLocation('/explorer/tags', 'id=t1')).toEqual({ kind: 'home' });
    // The Timeline is gone too (livediagram/docs/specs/013-workspace/history.md); its old link lands on Home.
    expect(viewFromLocation('/explorer/timeline')).toEqual({ kind: 'home' });
    expect(viewFromLocation('/explorer/folder')).toEqual({ kind: 'home' });
    expect(viewFromLocation('/explorer')).toEqual({ kind: 'home' });
  });

  it('carries a list’s lens as q, and none on a view with no list', () => {
    const view = { kind: 'team', id: 'T1', folderId: 'f1', q: 'made-by:ai road' } as const;
    expect(explorerPath(view)).toBe('/explorer/team?id=T1&folder=f1&q=made-by%3Aai%20road');
    expect(viewFromLocation('/explorer/team', 'id=T1&folder=f1&q=made-by%3Aai%20road')).toEqual(
      view,
    );
    expect(viewFromLocation('/explorer/recent', 'q=%20%20')).toEqual({ kind: 'recent' });
    expect(viewFromLocation('/explorer/inbox', 'q=road')).toEqual({ kind: 'inbox' });
    // The old Generated view is Search results, made by AI.
    expect(viewFromLocation('/explorer/generated')).toEqual({ kind: 'search', q: 'made-by:ai' });
    // Unsorted is gone: its address is My Work, whose root lists what is in no folder.
    expect(viewFromLocation('/explorer/unsorted')).toEqual({ kind: 'all' });
    expect(viewFromLocation('/explorer/unsorted', 'q=road')).toEqual({ kind: 'all', q: 'road' });
    // Favourites were removed: an old address lands on My Work, its lens kept.
    expect(viewFromLocation('/explorer/favourites')).toEqual({ kind: 'all' });
    expect(viewFromLocation('/explorer/favourites', 'q=road')).toEqual({ kind: 'all', q: 'road' });
    // The sidebar's highlight is the place, whatever the lens.
    expect(sameView({ kind: 'recent', q: 'edited:7d' }, { kind: 'recent' })).toBe(true);
  });

  it('keeps livediagram’s gallery address', () => {
    expect(explorerPath({ kind: 'gallery' })).toBe('/explorer/images');
    expect(viewFromLocation('/explorer/images')).toEqual({ kind: 'gallery' });
  });

  it('honours a host base path', () => {
    expect(explorerPath({ kind: 'trash' }, '/app/explorer/')).toBe('/app/explorer/trash');
    expect(viewFromLocation('/app/explorer/trash', '', '/app/explorer')).toEqual({ kind: 'trash' });
  });
});

describe('a space’s Assets tab addressed with a kind (Work Tracker 1717)', () => {
  const read = (path: string) => {
    const [pathname, search = ''] = path.split('?');
    return viewFromLocation(pathname!, search);
  };

  it('opens a team’s Images, Shapes and Walkthroughs from tab=assets&kind=', () => {
    expect(read('/explorer/team?id=t1&tab=assets&kind=images')).toEqual({
      kind: 'gallery',
      team: 't1',
    });
    expect(read('/explorer/team?id=t1&tab=assets&kind=shapes')).toEqual({
      kind: 'shape-libraries',
      team: 't1',
    });
    expect(read('/explorer/team?id=t1&tab=assets&kind=walkthroughs')).toEqual({
      kind: 'walkthroughs',
      team: 't1',
    });
  });

  it('opens My Work’s kinds from its Dashboard’s or Files’ address', () => {
    expect(read('/explorer/dashboard?tab=assets&kind=images')).toEqual({ kind: 'gallery' });
    expect(read('/explorer/dashboard?tab=assets&kind=shapes')).toEqual({ kind: 'shape-libraries' });
    expect(read('/explorer/all?tab=assets&kind=walkthroughs')).toEqual({ kind: 'walkthroughs' });
  });

  it('falls back to Images for no kind or an unknown one, and lands on the kind’s own address', () => {
    expect(read('/explorer/team?id=t1&tab=assets')).toEqual({ kind: 'gallery', team: 't1' });
    expect(read('/explorer/dashboard?tab=assets&kind=videos')).toEqual({ kind: 'gallery' });
    expect(explorerPath(read('/explorer/team?id=t1&tab=assets&kind=shapes'))).toBe(
      '/explorer/shape-libraries?team=t1',
    );
  });

  // Work Tracker 1720: a team's Brand is a kind of its Assets folder, drawn by the team's page.
  it('opens a team’s Brand from tab=assets&kind=brand, and the older tab=brand lands there too', () => {
    const brand = { kind: 'team', id: 't1', tab: 'brand' };
    expect(read('/explorer/team?id=t1&tab=assets&kind=brand')).toEqual(brand);
    expect(read('/explorer/team?id=t1&tab=brand')).toEqual(brand);
    expect(explorerPath(read('/explorer/team?id=t1&tab=brand'))).toBe(
      '/explorer/team?id=t1&tab=assets&kind=brand',
    );
    // My Work keeps no Brand: its Images stand in, as for any kind it doesn't know.
    expect(read('/explorer/dashboard?tab=assets&kind=brand')).toEqual({ kind: 'gallery' });
    // A Brand link without a team is no team's.
    expect(read('/explorer/team?tab=assets&kind=brand')).toEqual({ kind: 'home' });
  });

  it('names the address an older tab=brand link is replaced with, and leaves every other address alone', () => {
    expect(retiredAddressOf('/explorer/team', 'id=t1&tab=brand')).toBe(
      '/explorer/team?id=t1&tab=assets&kind=brand',
    );
    expect(retiredAddressOf('/explorer/team/', new URLSearchParams('id=t1&tab=brand'))).toBe(
      '/explorer/team?id=t1&tab=assets&kind=brand',
    );
    expect(retiredAddressOf('/app/explorer/team', 'id=t1&tab=brand', '/app/explorer')).toBe(
      '/app/explorer/team?id=t1&tab=assets&kind=brand',
    );
    expect(retiredAddressOf('/explorer/team', 'id=t1&tab=assets&kind=brand')).toBeNull();
    expect(retiredAddressOf('/explorer/team', 'id=t1&tab=people')).toBeNull();
    expect(retiredAddressOf('/explorer/team', 'tab=brand')).toBeNull();
    expect(retiredAddressOf('/explorer/dashboard', 'tab=brand')).toBeNull();
    expect(retiredAddressOf('/explorer/team')).toBeNull();
  });
});

describe('words', () => {
  it('names each app’s kind, and its lists say files', () => {
    expect(APPS.map((a) => kindWords(a).one)).toEqual([
      'Canvas',
      'Plan',
      'Document',
      'Design',
      'Space',
      'Knowledgebase',
      'Site',
      'Person',
    ]);
    expect(kindWords('livediagram').many).toBe('Canvases');
    expect(FILE_WORDS.lowerMany).toBe('files');
  });

  it('has a site, with an accent, for every app', () => {
    for (const app of APPS) expect(siteOf(app).id).toBe(`${app}.app`);
  });
});

describe('a space’s Dashboard', () => {
  it('is My Work’s own address, read back as itself', () => {
    expect(explorerPath({ kind: 'dashboard' })).toBe('/explorer/dashboard');
    expect(viewFromLocation('/explorer/dashboard')).toEqual({ kind: 'dashboard' });
  });

  it('opens Assets › Images at a picture, a team’s with its team, and keeps the place without it', () => {
    expect(explorerPath({ kind: 'gallery', at: 'img 1' })).toBe('/explorer/images?at=img%201');
    expect(explorerPath({ kind: 'gallery', team: 'T1', at: 'img1' })).toBe(
      '/explorer/images?team=T1&at=img1',
    );
    expect(viewFromLocation('/explorer/images', 'team=T1&at=img1')).toEqual({
      kind: 'gallery',
      team: 'T1',
      at: 'img1',
    });
    expect(viewFromLocation('/explorer/images', '')).toEqual({ kind: 'gallery' });
    expect(sameView({ kind: 'gallery', at: 'img1' }, { kind: 'gallery' })).toBe(true);
    expect(
      sameView({ kind: 'team', id: 'T1', tab: 'people', at: 'm1' }, { kind: 'team', id: 'T1' }),
    ).toBe(true);
  });
});

// ending-a-space.md: somebody with no space of their own.
describe('the own space’s addresses with none', () => {
  it('open the space new files go to instead', () => {
    const to = (view: ExplorerView) => withoutOwnSpace(view, 'T1');
    for (const kind of ['all', 'dashboard', 'people', 'usage', 'brand'] as const)
      expect(to({ kind })).toEqual(teamFilesView('T1'));
    for (const kind of [
      'gallery',
      'shape-libraries',
      'walkthroughs',
      'trash',
      'archived',
    ] as const) {
      expect(to({ kind })).toEqual({ kind, team: 'T1' });
      const other = { kind, team: 'T2' } as ExplorerView;
      expect(to(other)).toBe(other);
    }
    // What is only on this device is in no space.
    const offline = { kind: 'trash', offline: true } as ExplorerView;
    expect(to(offline)).toBe(offline);
    const home: ExplorerView = { kind: 'home' };
    expect(to(home)).toBe(home);
    // Before their spaces are known there is nowhere to send them.
    const all: ExplorerView = { kind: 'all' };
    expect(withoutOwnSpace(all, null)).toBe(all);
  });
});
