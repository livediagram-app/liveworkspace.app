// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  explorerHrefHere,
  explorerItemHrefHere,
  explorerLandingHrefHere,
} from '@liveworkspace/account-menu/explorer-item';
import { guestTokenStorageKey } from '@liveworkspace/auth-client/guest-renewal';
import { APP_ITEMS, siteOfApp, type AppName } from '@liveworkspace/sites';
import { explorerRedirect } from '@liveworkspace/sites/workspace-proxy';
import { explorerHref, explorerItemHref } from '@liveworkspace/workbench/lib/explorer-href';
import { arrival } from './host';
import { APP_GUEST_PATH, ASK_KEY, ASK_MS, askAppGuest, explorerOpening } from './ask-app-guest';
import { resetWorkspaceIdentity, workspaceIdentity } from './token';

// accounts.md "Opening the Explorer without the cookie": the Explorer's side.

const APPS = Object.keys(APP_ITEMS) as AppName[];
const at = (path: string) => window.history.replaceState(null, '', path);
const leave = vi.fn<(href: string) => void>();

beforeEach(() => {
  sessionStorage.clear();
  leave.mockReset();
  at('/');
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  at('/');
});

describe('every way into the Explorer from an app', () => {
  it.each(APPS)('names %s, so its guest can be asked for', (app) => {
    const origin = siteOfApp(app).url;
    const here = { origin, host: new URL(origin).host };
    const redirected = (href: string) =>
      explorerRedirect(new URL(href, origin), app).headers.get('Location')!;
    const ways = {
      // The header's Explorer button and the guest account menu (AuthControls, AccountMenu).
      header: explorerHrefHere(here),
      // The phone's Explorer tile (AppsDrawer) and an editor panel's Open Explorer.
      phone: explorerItemHrefHere('item_1', here),
      // The app's own pages' account menu (AppAccountMenu).
      landing: explorerLandingHrefHere(here),
      // The editor's logo, through the app's own /explorer.
      logo: redirected(explorerItemHref(null)),
      item: redirected(explorerHref('recent', '?item=1')),
    };
    for (const href of Object.values(ways)) {
      const url = new URL(href);
      expect(url.pathname).toMatch(/^\/explorer/);
      expect(arrival(url.search, '').app).toBe(app);
      // A link gives nothing of its guest away.
      expect(href).not.toMatch(/guest/);
    }
  });

  it.each(APPS)('reads %s’s guest token where its editor keeps it', (app) => {
    const root = resolve(import.meta.dirname, '../../../../..', app, 'apps');
    const read = (dir: string) => {
      try {
        return readFileSync(resolve(root, dir, 'lib/guest-token-key.ts'), 'utf8');
      } catch {
        return '';
      }
    };
    expect(read('editor') + read('live')).toContain(`'${guestTokenStorageKey(app)}'`);
    // livemanage's sign-in sits beside its other platform routes.
    const routes = app === 'livemanage' ? 'workspace.ts' : 'auth.ts';
    const api = readFileSync(resolve(root, 'api/src/routes', routes), 'utf8');
    expect(api).toContain(`app: '${app}'`);
  });
});

describe('asking the app', () => {
  it('goes to its fixed page, keeps the address here, and comes back to it once', () => {
    at('/explorer/invites?from=livediagram&invite=secret');
    expect(explorerOpening(leave)).toEqual({ leaving: false, ask: 'livediagram' });
    expect(askAppGuest('livediagram', leave)).toBe(true);
    const asked = leave.mock.calls[0]![0];
    expect(new URL(asked).pathname).toBe(APP_GUEST_PATH);
    expect(new URL(asked).search).toBe('');
    expect(asked).not.toContain('secret');

    at('/explorer?from=livediagram');
    expect(explorerOpening(leave)).toEqual({ leaving: true });
    expect(leave).toHaveBeenLastCalledWith('/explorer/invites?from=livediagram&invite=secret');

    at('/explorer/invites?from=livediagram&invite=secret');
    expect(explorerOpening(leave)).toEqual({ leaving: false, ask: null });
    // Opened again later, it may ask again.
    expect(explorerOpening(leave)).toEqual({ leaving: false, ask: 'livediagram' });
  });

  it('puts back a part after # without leaving, which would load nothing', () => {
    at('/explorer?from=liveplanner#main');
    askAppGuest('liveplanner', leave);
    leave.mockReset();
    at('/explorer?from=liveplanner');
    expect(explorerOpening(leave)).toEqual({ leaving: false, ask: null });
    expect(leave).not.toHaveBeenCalled();
    expect(location.hash).toBe('#main');
    expect(sessionStorage.getItem(ASK_KEY)).toBeNull();
  });

  it('asks nobody after coming straight back to the same address', () => {
    at('/explorer?from=liveplanner');
    askAppGuest('liveplanner', leave);
    expect(explorerOpening(leave)).toEqual({ leaving: false, ask: null });
    expect(sessionStorage.getItem(ASK_KEY)).toBeNull();
  });

  it('asks nobody with no app, off the Explorer, in a frame, or with storage blocked', () => {
    at('/explorer');
    expect(explorerOpening(leave)).toEqual({ leaving: false, ask: null });
    at('/explorers?from=liveplanner');
    expect(explorerOpening(leave)).toEqual({ leaving: false, ask: null });
    at('/explorer?from=liveplanner');
    vi.stubGlobal('top', {});
    expect(explorerOpening(leave)).toEqual({ leaving: false, ask: null });
    vi.unstubAllGlobals();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(askAppGuest('liveplanner', leave)).toBe(false);
    expect(leave).not.toHaveBeenCalled();
  });

  it('forgets a note that is old, broken or names an address off the Explorer', () => {
    at('/explorer?from=liveplanner');
    for (const note of [
      JSON.stringify({ at: Date.now() - ASK_MS - 1, to: '/explorer/recent' }),
      JSON.stringify({ at: Date.now(), to: 'https://evil.example/explorer' }),
      JSON.stringify({ at: Date.now(), to: '//evil.example/explorer' }),
      JSON.stringify({ at: Date.now(), to: '/welcome' }),
      '{',
    ]) {
      sessionStorage.setItem(ASK_KEY, note);
      expect(explorerOpening(leave)).toEqual({ leaving: false, ask: 'liveplanner' });
    }
    expect(leave).not.toHaveBeenCalled();
  });
});

describe('who the Explorer asks as', () => {
  const GUEST = { token: 'a.b.c', kind: 'guest', sub: 'guest_1', expiresAt: Date.now() + 900_000 };
  let asked: string[];
  const answers = (...bodies: unknown[]) => {
    asked = [];
    vi.stubGlobal('fetch', async (url: string) => {
      asked.push(url);
      return Response.json(bodies.shift());
    });
  };
  const PLAIN = '/api/auth/workspace-token';

  beforeEach(() => resetWorkspaceIdentity({ page: true }));

  it('is someone known from the one request', async () => {
    at('/explorer?from=liveplanner');
    answers(GUEST);
    expect((await workspaceIdentity())?.sub).toBe('guest_1');
    expect(asked).toEqual([`${PLAIN}?known=1`]);
  });

  it('is asked of the app when nobody is known, and made only once the app has answered', async () => {
    at('/explorer?from=liveplanner');
    answers({ guest: null });
    void workspaceIdentity();
    await vi.waitFor(() => expect(sessionStorage.getItem(ASK_KEY)).not.toBeNull());
    expect(asked).toEqual([`${PLAIN}?known=1`]);

    // The load it comes back to.
    resetWorkspaceIdentity({ page: true });
    answers(GUEST);
    expect((await workspaceIdentity())?.sub).toBe('guest_1');
    expect(asked).toEqual([PLAIN]);

    // A renewal while the page is open never leaves it.
    resetWorkspaceIdentity();
    answers(GUEST);
    await workspaceIdentity();
    expect(asked).toEqual([PLAIN]);
  });

  it('is made as ever with no app, and when the app cannot be asked', async () => {
    at('/explorer');
    answers(GUEST);
    await workspaceIdentity();
    expect(asked).toEqual([PLAIN]);

    resetWorkspaceIdentity({ page: true });
    at('/explorer?from=liveplanner');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    answers({ guest: null }, GUEST);
    expect((await workspaceIdentity())?.sub).toBe('guest_1');
    expect(asked).toEqual([`${PLAIN}?known=1`, PLAIN]);
  });
});
