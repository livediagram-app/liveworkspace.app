// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import type { Item, App } from '@liveworkspace/index-client';
import {
  appOfUrl,
  arrival,
  arrivalNotice,
  helpHrefFor,
  platformHelpHref,
  itemHref,
  keepFrom,
  keptApp,
  lensTemplatesFor,
  newItemHref,
  LAST_APP_KEY,
  readLastApp,
  retiredTarget,
  settingsOpening,
  shareUrl,
  startHref,
} from './host';

const item = (over: Partial<Item>) =>
  ({ id: 'p1', app: 'liveplanner', ...over }) as Item & { app: App };

describe('which app the person came from', () => {
  it('reads ?from= first, then the referrer; from anywhere else (liveworkspace.app itself) it is in no app', () => {
    expect(arrival('?from=livedesign', 'https://www.livediagram.app/x')).toEqual({
      app: 'livedesign',
      via: 'from',
    });
    expect(arrival('', 'https://www.livediagram.app/document/1')).toEqual({
      app: 'livediagram',
      via: 'referrer',
    });
    // The account menu's Explorer on liveworkspace.app: every app's work, whatever app this browser used last.
    localStorage.setItem(LAST_APP_KEY, 'liveplanner');
    expect(arrival('?from=nope', 'https://liveworkspace.app/')).toEqual({ app: null, via: null });
    expect(arrival('', '')).toEqual({ app: null, via: null });
    expect(readLastApp()).toBe('liveplanner');
    localStorage.setItem(LAST_APP_KEY, 'nope');
    expect(readLastApp()).toBeNull();
    localStorage.removeItem(LAST_APP_KEY);
  });

  it('knows each app by its address, with or without www', () => {
    expect(appOfUrl('https://liveplanner.app/project/1')).toBe('liveplanner');
    expect(appOfUrl('https://www.livedocuments.app')).toBe('livedocuments');
    expect(appOfUrl('https://staging.livediagram.app/document/1')).toBe('livediagram');
    expect(appOfUrl('https://example.com')).toBeNull();
    expect(appOfUrl('not a url')).toBeNull();
  });
});

describe("every app's addresses", () => {
  it("opens an item in its own app, with its share code and the Inbox's pin", () => {
    expect(itemHref(item({ id: 'p 1' }))).toBe('https://www.liveplanner.app/project/p%201');
    expect(itemHref(item({ app: 'livediagram', id: 'd1', sharedVia: 'abc' }))).toBe(
      'https://www.livediagram.app/document/d1?s=abc',
    );
    expect(itemHref(item({}), { tabId: 't1', elementId: 'e1' })).toMatch(/#t=t1&el=e1$/);
    // An Inbox row's popover and a card ride in the same deep link.
    expect(itemHref(item({}), { tabId: 't1', elementId: 'e1', open: 'action' })).toMatch(
      /#t=t1&el=e1&open=action$/,
    );
    expect(itemHref(item({}), { cardId: 'c1' })).toMatch(/\/project\/p1#item=c1$/);
  });

  it("makes New, share links, Help and Offline the app's own", () => {
    expect(newItemHref('liveplanner', { folderId: 'f1', teamId: 't1' })).toBe(
      'https://www.liveplanner.app/new?folder=f1&team=t1',
    );
    expect(newItemHref('livedesign', null)).toBe('https://www.livedesign.app/new');
    expect(newItemHref('livehuddle', null, 'meeting')).toMatch(/\/new\?as=meeting$/);
    expect(startHref('livedesign', 'category=blank-pages')).toBe(
      'https://www.livedesign.app/new?category=blank-pages',
    );
    expect(shareUrl({ code: 'xyz' } as never, item({}))).toBe(
      'https://www.liveplanner.app/project/shared?s=xyz',
    );
    expect(helpHrefFor('liveplanner')({ kind: 'home' })).toBe(
      'https://www.liveplanner.app/help/explorer/home/',
    );
    expect(helpHrefFor('livediagram')({ kind: 'home' })).toBe(
      'https://www.livediagram.app/help/explorer/home/',
    );
  });
});

describe('platformHelpHref', () => {
  it("sends each view to liveworkspace.app's own Explorer article, a folder's and a team's to theirs", () => {
    expect(platformHelpHref({ kind: 'home' })).toBe('/help/explorer/home/');
    expect(platformHelpHref({ kind: 'all' })).toBe('/help/explorer/personal-space/');
    // The Archive tab's Help, and Archived's, open the article at its part on it (Work Tracker 2080).
    expect(platformHelpHref({ kind: 'archived', team: 't1' })).toBe(
      '/help/explorer/explorer-page/#archived',
    );
    expect(helpHrefFor('liveplanner')({ kind: 'archived', offline: true })).toBe(
      'https://www.liveplanner.app/help/explorer/explorer-page/#archived',
    );
    expect(platformHelpHref({ kind: 'trash' })).toBe('/help/account-and-data/trash/');
    expect(platformHelpHref({ kind: 'search', q: '' })).toBe('/help/explorer/filters/');
    expect(platformHelpHref({ kind: 'folder', id: 'f1' } as never)).toBe('/help/explorer/folders/');
    expect(platformHelpHref({ kind: 'team', id: 't1' } as never)).toBe(
      '/help/explorer/team-spaces/',
    );
    expect(platformHelpHref({ kind: 'organisation', id: 'org_1' } as never)).toBe(
      '/help/collaboration/teams/organisations/',
    );
  });

  it('has no article for a view without one', () => {
    expect(platformHelpHref({ kind: 'invites' } as never)).toBeUndefined();
  });
});

describe('addresses the Explorer used to have', () => {
  it('opens the Settings panel in place on the section `?settings=` names, notifications included', () => {
    expect(settingsOpening('notifications', 'liveplanner')).toEqual({
      app: 'liveplanner',
      scope: 'all',
      categoryId: 'account:notifications',
    });
    expect(settingsOpening('account', null)).toEqual({
      app: null,
      scope: 'all',
      categoryId: 'account:account',
    });
    expect(settingsOpening('profile', null)).toMatchObject({ categoryId: 'account:account' });
    expect(settingsOpening('tokens', null)).toMatchObject({ categoryId: 'account:tokens' });
    // Webhooks left Settings for each document's own: an old link opens Profile.
    expect(settingsOpening('webhooks', null)).toMatchObject({ categoryId: 'account:account' });
    expect(settingsOpening('data', null)).toMatchObject({ categoryId: 'account:data' });
    expect(settingsOpening('ai', null)).toMatchObject({ categoryId: 'account:ai' });
    expect(settingsOpening('accessibility', null)).toMatchObject({
      categoryId: 'account:accessibility',
    });
    expect(settingsOpening('all', 'livedesign')).toEqual({
      app: 'livedesign',
      scope: 'all',
      categoryId: null,
    });
    expect(settingsOpening('livediagram', 'liveplanner')).toEqual({
      app: 'livediagram',
      scope: 'app',
      categoryId: null,
    });
    // An editor's own category: the side of the app the person came from, or All from no app.
    expect(settingsOpening('editor', 'liveplanner')).toEqual({
      app: 'liveplanner',
      scope: 'app',
      categoryId: null,
    });
    expect(settingsOpening('editor', null)).toEqual({ app: null, scope: 'all', categoryId: null });
    expect(settingsOpening('teams', null)).toBe('teams');
    expect(settingsOpening(null, 'liveplanner')).toBeNull();
  });

  it('replaces retired views with their successors, keeping the app', () => {
    expect(retiredTarget('profile', '?from=liveplanner')).toBe(
      '/explorer?settings=notifications&from=liveplanner',
    );
    expect(retiredTarget('activity', '?from=liveplanner')).toBe('/explorer/inbox?from=liveplanner');
    expect(retiredTarget('generated', '')).toBe('/explorer/search?q=made-by%3Aai');
    expect(retiredTarget('unsorted', '?from=livedesign')).toBe('/explorer/all?from=livedesign');
    expect(retiredTarget('favourites', '?from=liveplanner')).toBe('/explorer/all?from=liveplanner');
    expect(retiredTarget('timeline', '?from=livediagram')).toBe('/explorer?from=livediagram');
  });

  it('keeps the app on every Explorer address the page moves to (Work Tracker 1681)', () => {
    expect(keepFrom('/explorer', 'liveplanner')).toBe('/explorer?from=liveplanner');
    expect(keepFrom('/explorer/folder?id=f1', 'livedesign')).toBe(
      '/explorer/folder?id=f1&from=livedesign',
    );
    expect(keepFrom('/explorer/all?q=x#list', 'liveplanner')).toBe(
      '/explorer/all?q=x&from=liveplanner#list',
    );
    // Already there, another app's, no app, or not the Explorer's.
    expect(keepFrom('/explorer/all?from=liveplanner', 'liveplanner')).toBe(
      '/explorer/all?from=liveplanner',
    );
    expect(keepFrom('/explorer/all?from=livedesign', 'liveplanner')).toBe(
      '/explorer/all?from=liveplanner',
    );
    expect(keepFrom('/explorer/all', null)).toBe('/explorer/all');
    expect(keepFrom('/plan/p1', 'liveplanner')).toBe('/plan/p1');
    expect(keepFrom('/explorers', 'liveplanner')).toBe('/explorers');
  });

  it('keeps the app the person came from', () => {
    expect(keptApp({ app: 'liveplanner', via: 'from' })).toBe('liveplanner');
    expect(keptApp({ app: 'livediagram', via: 'referrer' })).toBe('livediagram');
    expect(keptApp({ app: null, via: null })).toBeNull();
  });

  it("says why a revoked link sent the person here, in the app's words", () => {
    expect(arrivalNotice('?ended=revoked', 'liveplanner')).toBe(
      'The link you opened that plan with was revoked, so it is no longer open to you.',
    );
    expect(arrivalNotice('?ended=revoked', null)).toMatch(/that item/);
    expect(arrivalNotice('', 'liveplanner')).toBeNull();
  });

  // one-explorer.md "Archived from elsewhere while open": an editor whose file was archived under it.
  it("says the file open here was archived, in the app's words, and nothing for another word", () => {
    expect(arrivalNotice('?ended=archived', 'livediagram')).toBe(
      'That canvas was archived, so it is closed. If you’re in its space, it’s in the space’s Archive.',
    );
    expect(arrivalNotice('?ended=archived', null)).toMatch(/^That item was archived/);
    expect(arrivalNotice('?ended=other', 'liveplanner')).toBeNull();
  });
});

describe('lensTemplatesFor', () => {
  it("names every one of an app's template families as its own Explorer does, never in lowercase", () => {
    expect(lensTemplatesFor('liveplanner')).toEqual([
      { value: 'retrospective', label: 'Retrospective' },
      { value: 'kanban', label: 'Kanban' },
    ]);
    expect(lensTemplatesFor('livedocuments')).toBeUndefined();
  });
});
