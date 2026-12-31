// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

const identity = vi.hoisted(() => ({ now: null as null | Record<string, string> }));
vi.mock('../explorer/token', () => ({ workspaceIdentity: async () => identity.now }));

const { driveClient, explorerDrive, welcomeDrive } = await import('./client');

afterEach(() => {
  identity.now = null;
  vi.unstubAllGlobals();
});

describe('the site’s Drive client', () => {
  it('names the account’s My Work for the welcome, and none for a guest or nobody', async () => {
    expect(await welcomeDrive().myWork()).toBeNull();
    identity.now = { kind: 'guest', sub: 'guest_1', token: 'g' };
    expect(await welcomeDrive().myWork()).toBeNull();
    identity.now = { kind: 'account', sub: 'user_1', token: 't' };
    expect(await welcomeDrive().myWork()).toBe('my_user_1');
  });

  it('sends an account’s token, and asks nothing for a guest', async () => {
    const fetch = vi.fn(async (_url: string, _init: RequestInit) => Response.json({ spaces: [] }));
    vi.stubGlobal('fetch', fetch);
    identity.now = { kind: 'guest', sub: 'guest_1', token: 'g' };
    expect(await driveClient.marks()).toMatchObject({ ok: false, error: 'signed_out' });
    expect(fetch).not.toHaveBeenCalled();
    identity.now = { kind: 'account', sub: 'user_1', token: 't' };
    expect(await explorerDrive().client.marks()).toEqual({ ok: true, data: { spaces: [] } });
    expect(new Headers(fetch.mock.calls[0]![1].headers).get('authorization')).toBe('Bearer t');
  });
});
