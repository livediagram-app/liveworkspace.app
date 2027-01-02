import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readSettingsReply, type ExtensionReply } from '@liveworkspace/sites/extension';
import { resetChrome } from '../test/setup';
import { DEFAULT_SETTINGS, onSettings, readSettings, writeSettings } from '../shared/settings';
import {
  EXTERNAL_SETTINGS,
  serveExternal,
  settingsReply,
  trustedOrigins,
  type SettingsStore,
} from './external';

beforeEach(() => {
  resetChrome();
});

const SITE = { origin: 'https://www.liveworkspace.app' };

// What a page hears back: the listener's return (whether it holds the channel open) and the one reply, once the store
// has answered.
async function ask(
  message: unknown,
  sender: { origin?: string; url?: string } = SITE,
  store?: SettingsStore,
) {
  const respond = vi.fn<(reply: ExtensionReply) => void>();
  const held = serveExternal('2.4.0', trustedOrigins('production'), store)(
    message,
    sender,
    respond,
  );
  await vi.waitFor(() => expect(respond).toHaveBeenCalledTimes(1));
  return { held, reply: respond.mock.calls[0]![0] };
}

// Nothing comes back, now or once the store would have answered.
async function silent(message: unknown, sender: { origin?: string; url?: string }) {
  const respond = vi.fn();
  const held = serveExternal('2.4.0', trustedOrigins('production'))(message, sender, respond);
  await new Promise((resolve) => setTimeout(resolve, 10));
  expect(held).toBe(false);
  expect(respond).not.toHaveBeenCalled();
}

// Settings › Browser Extension's calls (extension.md "Talking to the sites"): answered for the sites' own origins only.
describe('serveExternal: hello', () => {
  const listen = () => serveExternal('2.4.0', trustedOrigins('production'));

  it('answers hello from a liveworkspace site with its version and what else it can be asked', () => {
    const respond = vi.fn();
    for (const origin of ['https://www.liveworkspace.app', 'https://www.livediagram.app']) {
      expect(listen()({ type: 'hello' }, { origin }, respond)).toBe(false);
    }
    expect(respond).toHaveBeenCalledTimes(2);
    expect(respond).toHaveBeenCalledWith({
      type: 'hello',
      version: '2.4.0',
      features: ['settings'],
    });
  });

  it('reads the origin from the URL when the browser gives no origin', () => {
    const respond = vi.fn();
    listen()({ type: 'hello' }, { url: 'https://www.liveplanner.app/p/1?x' }, respond);
    expect(respond).toHaveBeenCalledWith(expect.objectContaining({ version: '2.4.0' }));
  });

  it('says nothing to any other site, an unreadable sender or an unknown message', () => {
    const respond = vi.fn();
    const serve = listen();
    serve({ type: 'hello' }, { origin: 'https://evil.example' }, respond);
    serve({ type: 'hello' }, { origin: 'https://liveworkspace.app.evil.example' }, respond);
    serve({ type: 'hello' }, { url: 'not a url' }, respond);
    serve({ type: 'hello' }, {}, respond);
    serve({ type: 'settings' }, SITE, respond);
    serve(null, SITE, respond);
    serve('hello', SITE, respond);
    serve(['hello'], SITE, respond);
    expect(respond).not.toHaveBeenCalled();
  });

  it('trusts the local port blocks in a development build, and not the live sites', () => {
    const local = trustedOrigins('development');
    expect(local.has('http://localhost:3000')).toBe(true);
    expect(local.has('https://www.liveworkspace.app')).toBe(false);
    expect(trustedOrigins('production').size).toBe(9);
  });

  it('trusts this build’s sites by default', () => {
    const respond = vi.fn();
    serveExternal('1.0.0')({ type: 'hello' }, SITE, respond);
    expect(respond).toHaveBeenCalledWith(expect.objectContaining({ version: '1.0.0' }));
  });
});

describe('serveExternal: get-settings', () => {
  it('answers the schema and the values from the synced store, holding the channel open', async () => {
    await writeSettings({ newTab: true, appearance: 'dark' });
    const { held, reply } = await ask({ type: 'get-settings' });
    expect(held).toBe(true);
    expect(reply).toEqual({
      type: 'settings',
      schema: EXTERNAL_SETTINGS,
      values: {
        newTab: true,
        callNotifications: true,
        inboxNotifications: true,
        appearance: 'dark',
      },
    });
    // A page reads every setting it is sent.
    expect(readSettingsReply(reply)).toEqual(reply);
  });

  it('sends nothing sensitive: only the schema’s keys, never the space, places, layout or Live links', async () => {
    await writeSettings({
      liveLinks: true,
      team: 'team-secret',
      lastPlaces: { card: { itemId: 'plan-1', title: 'Acquisition plan' } },
    });
    await chrome.storage.session.set({ auth: { token: 'secret-token' } });
    const { reply } = await ask({ type: 'get-settings' });
    expect(Object.keys((reply as { values: object }).values).sort()).toEqual(
      ['appearance', 'callNotifications', 'inboxNotifications', 'newTab'].sort(),
    );
    const text = JSON.stringify(reply);
    for (const secret of [
      'team-secret',
      'plan-1',
      'Acquisition',
      'secret-token',
      'liveLinks',
      'lastPlaces',
      'newTabLayout',
    ])
      expect(text).not.toContain(secret);
  });

  it('lists only settings the extension has, each a toggle or a choice with options', () => {
    for (const setting of EXTERNAL_SETTINGS) {
      expect(setting.key in DEFAULT_SETTINGS).toBe(true);
      if (setting.kind === 'choice') expect(setting.options.length).toBeGreaterThan(1);
    }
    expect(EXTERNAL_SETTINGS.map((s) => s.key)).not.toContain('liveLinks');
  });

  it('says it failed when the store can’t be read', async () => {
    const store = { read: () => Promise.reject(new Error('quota')), write: vi.fn() };
    const { reply } = await ask({ type: 'get-settings' }, SITE, store);
    expect(reply).toEqual({ type: 'error', reason: 'failed' });
  });

  it('says nothing to another site, a look-alike origin or a sender with no origin', async () => {
    const spy = vi.spyOn(chrome.storage.sync, 'get');
    await silent({ type: 'get-settings' }, { origin: 'https://evil.example' });
    await silent(
      { type: 'get-settings' },
      { origin: 'https://www.liveworkspace.app.evil.example' },
    );
    await silent({ type: 'get-settings' }, { origin: 'http://www.liveworkspace.app' });
    await silent({ type: 'get-settings' }, { url: 'https://evil.example/www.liveworkspace.app' });
    await silent({ type: 'get-settings' }, {});
    expect(spy).not.toHaveBeenCalled();
  });
});

describe('serveExternal: set-settings', () => {
  it('writes an allowed change to the synced store at once and answers the settings as they now are', async () => {
    const heard = vi.fn();
    onSettings(heard);
    const { held, reply } = await ask({ type: 'set-settings', key: 'newTab', value: true });
    expect(held).toBe(true);
    expect((await readSettings()).newTab).toBe(true);
    // The extension's own pages (Options, the new tab) hear it through the store.
    expect(heard).toHaveBeenCalledWith(expect.objectContaining({ newTab: true }));
    expect(reply).toMatchObject({ type: 'settings', values: { newTab: true } });

    await ask({ type: 'set-settings', key: 'appearance', value: 'light' });
    await ask({ type: 'set-settings', key: 'callNotifications', value: false });
    expect(await readSettings()).toMatchObject({ appearance: 'light', callNotifications: false });
  });

  it('refuses a key outside the schema and writes nothing', async () => {
    const write = vi.spyOn(chrome.storage.sync, 'set');
    for (const key of [
      'liveLinks',
      'team',
      'lastPlaces',
      'newTabLayout',
      '__proto__',
      'constructor',
      'toString',
      '',
      'NEWTAB',
    ]) {
      const { held, reply } = await ask({ type: 'set-settings', key, value: true });
      expect(held).toBe(false);
      expect(reply).toEqual({ type: 'error', reason: 'unknown-setting' });
    }
    expect(write).not.toHaveBeenCalled();
    expect(await readSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('refuses a value the setting can’t take and writes nothing', async () => {
    const write = vi.spyOn(chrome.storage.sync, 'set');
    const bad: [string, unknown][] = [
      ['newTab', 'true'],
      ['newTab', 1],
      ['newTab', null],
      ['newTab', undefined],
      ['newTab', { on: true }],
      ['callNotifications', 0],
      ['appearance', 'purple'],
      ['appearance', true],
      ['appearance', 'System'],
      ['appearance', ['dark']],
      ['appearance', { toString: () => 'dark' }],
    ];
    for (const [key, value] of bad) {
      const { held, reply } = await ask({ type: 'set-settings', key, value });
      expect(held).toBe(false);
      expect(reply).toEqual({ type: 'error', reason: 'bad-value' });
    }
    expect(write).not.toHaveBeenCalled();
    expect(await readSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('ignores a set-settings with no key or no value at all', async () => {
    await silent({ type: 'set-settings', value: true }, SITE);
    await silent({ type: 'set-settings', key: 7, value: true }, SITE);
    await silent({ type: 'set-settings', key: 'newTab' }, SITE);
  });

  it('says nothing to another site and changes nothing, however well formed the call', async () => {
    const write = vi.spyOn(chrome.storage.sync, 'set');
    const change = { type: 'set-settings', key: 'newTab', value: true };
    await silent(change, { origin: 'https://evil.example' });
    await silent(change, { origin: 'https://liveworkspace.app.evil.example' });
    await silent(change, { url: 'https://evil.example/?https://www.liveworkspace.app' });
    await silent(change, { origin: 'null' });
    await silent(change, {});
    expect(write).not.toHaveBeenCalled();
    expect((await readSettings()).newTab).toBe(false);
  });

  it('says it failed when the store can’t be written', async () => {
    const store = { read: vi.fn(), write: () => Promise.reject(new Error('quota')) };
    const { reply } = await ask({ type: 'set-settings', key: 'newTab', value: true }, SITE, store);
    expect(reply).toEqual({ type: 'error', reason: 'failed' });
  });
});

describe('settingsReply', () => {
  it('picks the schema’s keys out of the settings', () => {
    expect(settingsReply({ ...DEFAULT_SETTINGS, inboxNotifications: false }).values).toEqual({
      newTab: false,
      callNotifications: true,
      inboxNotifications: false,
      appearance: 'system',
    });
  });
});

// Every page that signs the person out says so (extension.md "Talking to the sites").
describe('serveExternal: signed-out', () => {
  it('answers once everything kept for the person is cleared, for a site of ours alone', async () => {
    let cleared: () => void = () => undefined;
    const signedOut = vi.fn(() => new Promise<void>((done) => (cleared = done)));
    const listen = serveExternal('2.4.0', trustedOrigins('production'), undefined, signedOut);
    const respond = vi.fn();
    expect(listen({ type: 'signed-out' }, { origin: 'https://evil.example' }, respond)).toBe(false);
    expect(signedOut).not.toHaveBeenCalled();
    expect(listen({ type: 'signed-out' }, SITE, respond)).toBe(true);
    await Promise.resolve();
    expect(respond).not.toHaveBeenCalled();
    cleared();
    await vi.waitFor(() => expect(respond).toHaveBeenCalledWith({ type: 'signed-out' }));
  });

  it('says so when it could not clear them', async () => {
    const respond = vi.fn();
    serveExternal('2.4.0', trustedOrigins('production'), undefined, async () => {
      throw new Error('no');
    })({ type: 'signed-out' }, SITE, respond);
    await vi.waitFor(() =>
      expect(respond).toHaveBeenCalledWith({ type: 'error', reason: 'failed' }),
    );
  });
});
