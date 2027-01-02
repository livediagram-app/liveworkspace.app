// docs/specs/040-publishing/blueprints/enquiries.md "Doors": what each call asks, as whom, and how a refusal reads.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const fetched = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/core', () => ({
  API_BASE: '/api',
  apiFetch: fetched,
  apiHeaders: async (owner: string, opts: object) => ({ owner, ...opts }),
}));
const { ENQUIRIES_FAILED, EnquiriesError, enquiriesApi } = await import('./enquiries-client');

const WHO = { siteId: 'site 1', ownerId: 'u1', shareCode: 'code' };
const asked = () => {
  const [url, init] = fetched.mock.calls[0] as [string, { method: string; body?: string }];
  return [init.method, url, init.body ? (JSON.parse(init.body) as unknown) : undefined];
};
beforeEach(() => {
  fetched.mockReset().mockImplementation(async () => Response.json({}));
});

describe('each call', () => {
  const at = '/api/sites/site%201/enquiries';
  it.each([
    [
      'the list',
      () => enquiriesApi.list(WHO, { filter: 'all', form: '', q: ' ' }),
      'GET',
      '?filter=all',
    ],
    [
      'the list, narrowed',
      () => enquiriesApi.list(WHO, { filter: 'unsent', form: 's1', q: ' a&b ', before: '9_x' }),
      'GET',
      '?filter=unsent&form=s1&q=a%26b&before=9_x',
    ],
    ['one', () => enquiriesApi.one(WHO, 'e1'), 'GET', '/e1'],
    ['the forms', () => enquiriesApi.forms(WHO), 'GET', '/forms'],
    [
      'the forms, with one not saved yet',
      () => enquiriesApi.forms(WHO, 's1'),
      'GET',
      '/forms?form=s1',
    ],
    ['the download', () => enquiriesApi.csv(WHO), 'GET', '/csv'],
    ['a deletion', () => enquiriesApi.remove(WHO, 'e1'), 'DELETE', '/e1'],
  ])('asks for %s', async (_name, call, method, path) => {
    await call();
    expect(asked()).toEqual([method, `${at}${path}`, undefined]);
  });
  it.each([
    ['replied', () => enquiriesApi.replied(WHO, 'e1', true), 'PUT', '/e1', { replied: true }],
    ['sent on', () => enquiriesApi.sendOn(WHO, { ids: ['e1'] }), 'POST', '/send', { ids: ['e1'] }],
    [
      'the notice closed',
      () => enquiriesApi.seen(WHO, 's1'),
      'POST',
      '/forms/seen',
      { form: 's1' },
    ],
  ])('sends %s', async (_name, call, method, path, body) => {
    await call();
    expect(asked()).toEqual([method, `${at}${path}`, body]);
  });
});

describe('a refusal', () => {
  it('is in the server’s own words where it has any', async () => {
    fetched.mockResolvedValue(
      Response.json({ error: 'enquiries_invalid', message: 'Pick a place' }, { status: 400 }),
    );
    await expect(enquiriesApi.one(WHO, 'e1')).rejects.toMatchObject({
      code: 'enquiries_invalid',
      message: 'Pick a place',
    });
    fetched.mockResolvedValue(new Response('<html>', { status: 502 }));
    await expect(enquiriesApi.one(WHO, 'e1')).rejects.toMatchObject({
      code: 'failed',
      message: ENQUIRIES_FAILED,
    });
  });
  it('says the connection is to blame when nothing answered, and lets an abandoned ask go', async () => {
    fetched.mockRejectedValue(new TypeError('offline'));
    await expect(enquiriesApi.forms(WHO)).rejects.toBeInstanceOf(EnquiriesError);
    const ctl = new AbortController();
    ctl.abort();
    await expect(enquiriesApi.one(WHO, 'e1', ctl.signal)).rejects.toBeInstanceOf(TypeError);
  });
});
