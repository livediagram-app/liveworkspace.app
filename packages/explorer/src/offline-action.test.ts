// The app's Offline action page's address and its checks (liveworkspace/docs/specs/004-index/one-explorer.md "Offline
// on liveworkspace.app"): one of five verbs on one item, back only to the Explorer on liveworkspace.app, and asked
// first unless liveworkspace.app sent the person.
import { describe, expect, it } from 'vitest';
import { PLATFORM_SITE } from '@liveworkspace/sites';
import {
  fromWorkspace,
  offlineActionHref,
  OFFLINE_ACTION_PATH,
  readOfflineAction,
  safeOfflineReturn,
  workspaceOriginsFor,
} from './offline-action';

describe('the action page’s address', () => {
  it('names the verb, the item and the way back, and reads them again', () => {
    const href = offlineActionHref(
      'https://www.livediagram.app',
      'delete',
      'd 1',
      'https://www.liveworkspace.app/explorer/offline?from=livediagram',
    );
    const url = new URL(href);
    expect(url.origin + url.pathname).toBe(`https://www.livediagram.app${OFFLINE_ACTION_PATH}`);
    expect(readOfflineAction(url.search)).toEqual({ action: 'delete', id: 'd 1' });
    expect(url.searchParams.get('return')).toBe(
      'https://www.liveworkspace.app/explorer/offline?from=livediagram',
    );
    expect(offlineActionHref('', 'move', 'x', '/explorer')).toBe(
      `${OFFLINE_ACTION_PATH}?do=move&id=x&return=%2Fexplorer`,
    );
  });

  it('refuses any other verb, no item and an id too long to be one', () => {
    for (const action of ['sync', 'delete', 'move', 'archive', 'unarchive'])
      expect(readOfflineAction(`?do=${action}&id=a`)).toEqual({ action, id: 'a' });
    expect(readOfflineAction('?do=rename&id=a')).toBeNull();
    expect(readOfflineAction('?id=a')).toBeNull();
    expect(readOfflineAction('?do=delete')).toBeNull();
    expect(readOfflineAction(`?do=delete&id=${'a'.repeat(201)}`)).toBeNull();
    expect(readOfflineAction(`?do=delete&id=${'a'.repeat(200)}`)).not.toBeNull();
  });
});

describe('liveworkspace.app’s origins, as an app knows them', () => {
  it('is staging’s from staging, the local site’s on a dev stack, production’s two elsewhere', () => {
    expect([...workspaceOriginsFor('staging.livediagram.app')]).toEqual([
      'https://staging.liveworkspace.app',
    ]);
    expect(workspaceOriginsFor('www.livediagram.app')).toEqual(
      new Set(['https://liveworkspace.app', 'https://www.liveworkspace.app']),
    );
    const local = workspaceOriginsFor('localhost:3100');
    expect(local.has('http://localhost:3000')).toBe(true);
    expect(local.has('http://127.0.0.1:3000')).toBe(true);
    expect(local.has(new URL(PLATFORM_SITE.url).origin)).toBe(true);
    expect(workspaceOriginsFor('127.0.0.1:3100').has('http://localhost:3000')).toBe(true);
  });
});

describe('the way back', () => {
  const offline = `${PLATFORM_SITE.url}/explorer/offline`;
  it('goes back to the Explorer on liveworkspace.app, as it was', () => {
    const back = 'https://www.liveworkspace.app/explorer/offline?from=livediagram#x';
    expect(safeOfflineReturn(back, 'www.livediagram.app')).toBe(back);
    expect(safeOfflineReturn('https://liveworkspace.app/explorer', 'livediagram.app')).toBe(
      'https://liveworkspace.app/explorer',
    );
    expect(
      safeOfflineReturn(
        'https://staging.liveworkspace.app/explorer/home',
        'staging.livediagram.app',
      ),
    ).toBe('https://staging.liveworkspace.app/explorer/home');
  });

  it('never anywhere else: another site, another page, staging from production, or nothing', () => {
    for (const raw of [
      null,
      '',
      'not a url',
      'javascript:alert(1)',
      'https://evil.example/explorer',
      'https://www.liveworkspace.app.evil.example/explorer',
      'https://www.liveworkspace.app/account',
      'https://www.liveworkspace.app/explorers',
      'https://staging.liveworkspace.app/explorer',
      '//evil.example/explorer',
    ])
      expect(safeOfflineReturn(raw, 'www.livediagram.app')).toBe(offline);
    expect(safeOfflineReturn('https://evil.example/explorer', 'staging.livediagram.app')).toBe(
      'https://staging.liveworkspace.app/explorer/offline',
    );
  });
});

describe('who sent the person', () => {
  it('is liveworkspace.app only when its origin referred them', () => {
    expect(fromWorkspace('https://www.liveworkspace.app/', 'www.livediagram.app')).toBe(true);
    expect(fromWorkspace('https://staging.liveworkspace.app/', 'staging.livediagram.app')).toBe(
      true,
    );
    expect(fromWorkspace('https://staging.liveworkspace.app/', 'www.livediagram.app')).toBe(false);
    expect(fromWorkspace('https://evil.example/', 'www.livediagram.app')).toBe(false);
    expect(fromWorkspace('', 'www.livediagram.app')).toBe(false);
  });
});
