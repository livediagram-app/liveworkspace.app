// A published Contact form's answers at the public door (docs/specs/040-publishing/hosting.md "Contact answers",
// enquiries.md "How an answer travels" 1 to 3): checked, limited, kept, and only then thanked. What happens to one after
// is enquiries/enquiry-keeper.test.ts's.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../types';

const site = vi.fn();
vi.mock('./site-registry', () => ({ siteRegistry: () => ({ site }) }));

const { handleSiteContact } = await import('./site-contact');

const FIELDS = [
  { id: 'f_name', label: 'Your Name', kind: 'text' },
  { id: 'f_email', label: 'Email', kind: 'email' },
  { id: 'f_msg', label: 'Message', kind: 'textarea' },
];
const PLAN = { kind: 'plan', planId: 'p1', cardTypeId: 'lead', status: 'new', chosenBy: 'u2' };
let contactFile: object;
let limited: boolean;
let secret: string | undefined;
let siteverify: ReturnType<typeof vi.fn<(url: string, init: RequestInit) => Promise<Response>>>;
const kept = new Set<string>();
const takeEnquiry = vi.fn(async (_site: string, e: { id: string }): Promise<string> => {
  kept.add(e.id);
  return 'kept';
});
const enquiryKept = vi.fn(async (_site: string, id: string) => kept.has(id));

const env = () =>
  ({
    SITES_BUCKET: {
      get: async (key: string) =>
        key === 'sites/s1/b1/_host/contact.json'
          ? { body: new Response(JSON.stringify(contactFile)).body }
          : null,
    },
    CONTACT_RATE_LIMITER: { limit: async () => ({ success: !limited }) },
    TURNSTILE_SECRET_KEY: secret,
    SITE_ROOM: { idFromName: (n: string) => n, get: () => ({ takeEnquiry, enquiryKept }) },
  }) as unknown as Env;

const answers = { f_name: 'Ada', f_email: 'ada@example.com', f_msg: ' Two loaves ', extra: 'x' };
const post = (body: object = {}, over: Partial<Env> = {}) =>
  handleSiteContact(
    new Request('https://api.internal/api/site-contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        challenge: 'tok',
        siteId: 's1',
        sectionId: 'sec_1',
        answers,
        ...body,
      }),
    }),
    { ...env(), ...over },
  );
const said = async (res: Response) => [
  res.status,
  ((await res.json().catch(() => ({}))) as { error?: string }).error,
];

beforeEach(() => {
  kept.clear();
  takeEnquiry.mockClear();
  enquiryKept.mockClear();
  site.mockReset().mockResolvedValue({ siteId: 's1', owner: 'u1', state: 'live', buildId: 'b1' });
  limited = false;
  secret = 'turnstile-secret';
  // Siteverify, bound to this site's Contact form on the app's host.
  siteverify = vi.fn(async () =>
    Response.json({ success: true, action: 'contact', cdata: 's1', hostname: 'www.livesites.app' }),
  );
  vi.stubGlobal('fetch', siteverify);
  contactFile = { contacts: { sec_1: { fields: FIELDS, page: 'Order' } } };
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('POST /api/site-contact', () => {
  it("keeps only the build's fields, under their labels, with the page the form is on", async () => {
    expect((await post({ sendId: 'message-0000000001' })).status).toBe(201);
    expect(takeEnquiry.mock.calls).toEqual([
      [
        's1',
        {
          id: 'message-0000000001',
          section: 'sec_1',
          page: 'Order',
          answers: [
            { id: 'f_name', label: 'Your Name', kind: 'text', value: 'Ada' },
            { id: 'f_email', label: 'Email', kind: 'email', value: 'ada@example.com' },
            { id: 'f_msg', label: 'Message', kind: 'textarea', value: 'Two loaves' },
          ],
        },
      ],
    ]);
  });

  it('thanks nobody whose answer was not kept', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    takeEnquiry.mockRejectedValueOnce(new Error('storage'));
    expect(await said(await post())).toEqual([503, 'not_sent']);
    takeEnquiry.mockResolvedValueOnce('full');
    expect(await said(await post())).toEqual([503, 'not_sent']);
    takeEnquiry.mockResolvedValueOnce('large');
    expect(await said(await post())).toEqual([413, 'too_large']);
    takeEnquiry.mockResolvedValueOnce('gone');
    expect(await said(await post())).toEqual([404, 'gone']);
  });

  it('hands on the place a build made before places were rules names, for the form’s first rule', async () => {
    contactFile = {
      contacts: {
        sec_1: { fields: FIELDS, sendTo: PLAN },
        sec_2: { fields: FIELDS, sendTo: { kind: 'email' } },
      },
    };
    await post();
    await post({ sectionId: 'sec_2' });
    expect(takeEnquiry.mock.calls.map(([, e]) => (e as { old?: unknown }).old)).toEqual([
      PLAN,
      { kind: 'email' },
    ]);
  });

  it('keeps nothing, so uses no run, of a post the checks stop', async () => {
    expect((await post({ challenge: '' })).status).toBe(403);
    siteverify.mockResolvedValueOnce(
      Response.json({
        success: true,
        action: 'contact',
        cdata: 's2',
        hostname: 'www.livesites.app',
      }),
    );
    expect((await post()).status).toBe(403);
    siteverify.mockResolvedValueOnce(Response.json({ success: false }));
    expect((await post()).status).toBe(403);
    secret = undefined;
    expect((await post()).status).toBe(503);
    limited = true;
    expect((await post()).status).toBe(429);
    expect(takeEnquiry).not.toHaveBeenCalled();
  });

  it('refuses a site not live, a section the build does not name and an empty form', async () => {
    expect((await post({ sectionId: 'sec_x' })).status).toBe(404);
    expect((await post({ answers: { extra: 'x' } })).status).toBe(400);
    site.mockResolvedValueOnce({ siteId: 's1', owner: 'u1', state: 'taken_down', buildId: 'b1' });
    expect((await post()).status).toBe(404);
    expect(takeEnquiry).not.toHaveBeenCalled();
  });

  it('answers a message kept already as sent, its used token never checked', async () => {
    const sendId = 'message-0000000002';
    expect((await post({ sendId })).status).toBe(201);
    siteverify.mockClear().mockResolvedValue(Response.json({ success: false }));
    expect((await post({ sendId })).status).toBe(201);
    expect(siteverify).not.toHaveBeenCalled();
    expect(takeEnquiry).toHaveBeenCalledTimes(1);
    // A site that can't say is asked to check and keep it again, by the same id.
    enquiryKept.mockRejectedValueOnce(new Error('busy'));
    siteverify.mockResolvedValue(
      Response.json({
        success: true,
        action: 'contact',
        cdata: 's1',
        hostname: 'www.livesites.app',
      }),
    );
    expect((await post({ sendId })).status).toBe(201);
  });

  it("keys the network's limit on its /24 or /56, never one address, and the site's beside it", async () => {
    const keys: string[] = [];
    const limiter = {
      limit: async ({ key }: { key: string }) => (keys.push(key), { success: true }),
    };
    for (const ip of ['203.0.113.9', '203.0.113.200', '2001:db8:1:2a::1', '2001:db8:1:2b::9'])
      await handleSiteContact(
        new Request('https://api.internal/api/site-contact', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': ip },
          body: JSON.stringify({ siteId: 's1', sectionId: 'sec_1', answers }),
        }),
        { ...env(), CONTACT_RATE_LIMITER: limiter },
      );
    const networks = keys.filter((k) => !k.startsWith('site:'));
    expect(new Set(networks)).toEqual(new Set(['203.0.113.0/24', '2001:0db8:0001:0000::/56']));
    expect(keys.filter((k) => k === 'site:s1')).toHaveLength(4);
  });
});
