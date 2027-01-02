import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// liveworkspace.app's own Delete Account requests (liveworkspace/docs/specs/010-site/site.md "Settings", "Your
// Account"; Work Tracker 1758): the account API over the site's session, read as the apps' answers are.
const signOut = vi.hoisted(() => vi.fn(async () => true));
vi.mock('@/lib/session', () => ({ signOut: () => signOut() }));

const { deleteSiteAccount, endSiteSession, sendSiteDeletionCode } =
  await import('./SiteDeleteAccountDialog');

let fetchMock: ReturnType<typeof vi.fn<(url: string, init?: RequestInit) => Promise<Response>>>;
const answer = (status: number, body: unknown) =>
  fetchMock.mockImplementation(async () => new Response(JSON.stringify(body), { status }));

beforeEach(() => {
  fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>();
  vi.stubGlobal('fetch', fetchMock);
  signOut.mockClear();
});
afterEach(() => vi.unstubAllGlobals());

describe('sendSiteDeletionCode', () => {
  it('asks the account API on this origin, and reads its answer', async () => {
    answer(200, { sent: true });
    expect(await sendSiteDeletionCode()).toBe('sent');
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('/api/account/deletion-code');
    expect(init?.method).toBe('POST');
    // The session cookie, never a token.
    expect(new Headers(init?.headers).get('authorization')).toBeNull();
    answer(429, { error: 'rate_limited' });
    expect(await sendSiteDeletionCode()).toBe('rate_limited');
    answer(404, { error: 'unknown_account' });
    expect(await sendSiteDeletionCode()).toBe('failed');
    fetchMock.mockRejectedValue(new TypeError('offline'));
    expect(await sendSiteDeletionCode()).toBe('failed');
  });
});

describe('deleteSiteAccount', () => {
  it('sends the code to close the account, and reads every refusal as the apps’', async () => {
    answer(200, { deleted: true });
    expect(await deleteSiteAccount('123456')).toBe('deleted');
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('/api/account/close');
    expect(init?.method).toBe('POST');
    expect(init?.body).toBe(JSON.stringify({ code: '123456' }));
    answer(403, { error: 'invalid_code' });
    expect(await deleteSiteAccount('000000')).toBe('invalid_code');
    answer(403, { error: 'too_many_attempts' });
    expect(await deleteSiteAccount('000000')).toBe('too_many_attempts');
    answer(429, { error: 'rate_limited' });
    expect(await deleteSiteAccount('000000')).toBe('rate_limited');
    answer(401, { error: 'signed_out' });
    expect(await deleteSiteAccount('123456')).toBe('failed');
    answer(403, { error: 'cross_origin' });
    expect(await deleteSiteAccount('123456')).toBe('failed');
    fetchMock.mockRejectedValue(new TypeError('offline'));
    expect(await deleteSiteAccount('123456')).toBe('failed');
  });
});

describe('endSiteSession', () => {
  it('signs out, and never stops the dialog when the sign-out fails: the account is already closed', async () => {
    await endSiteSession();
    expect(signOut).toHaveBeenCalledTimes(1);
    signOut.mockResolvedValueOnce(false);
    await expect(endSiteSession()).resolves.toBeUndefined();
    signOut.mockRejectedValueOnce(new Error('offline'));
    await expect(endSiteSession()).resolves.toBeUndefined();
  });

  it('tells the browser extension itself when the sign-out did not go through', async () => {
    const sendMessage = vi.fn((_id: string, _m: unknown, reply: (r: unknown) => void) => reply({}));
    vi.stubGlobal('chrome', { runtime: { sendMessage } });
    await endSiteSession();
    expect(sendMessage).not.toHaveBeenCalled();
    signOut.mockResolvedValueOnce(false);
    await endSiteSession();
    expect(sendMessage.mock.calls[0]![1]).toEqual({ type: 'signed-out' });
  });
});
