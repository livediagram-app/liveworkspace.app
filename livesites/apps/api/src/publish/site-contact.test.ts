// A published Contact form's answers (docs/specs/040-publishing/hosting.md "Contact answers"): the live build names
// the form and where it sends, the owner's own email or one card in a plan, never anything the post says.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../types';

const site = vi.fn();
vi.mock('./site-registry', () => ({ siteRegistry: () => ({ site }) }));
const emailOf = vi.fn<(...a: unknown[]) => unknown>();
vi.mock('../accounts/people', () => ({ emailOf: (...a: unknown[]) => emailOf(...a) }));
const sendEmail = vi.fn(async () => ({ sent: true }));
vi.mock('../email/client', async (real) => ({
  ...(await real<typeof import('../email/client')>()),
  sendEmail: (...a: unknown[]) => sendEmail(...(a as [])),
}));

const { handleSiteContact, cardTitleOf, replyToOf } = await import('./site-contact');

const FIELDS = [
  { id: 'f_name', label: 'Your Name', kind: 'text' },
  { id: 'f_email', label: 'Email', kind: 'email' },
  { id: 'f_msg', label: 'Message', kind: 'textarea' },
];
let contactFile: object;
let planner: ReturnType<typeof vi.fn<(req: Request) => Promise<Response>>>;
let limited: boolean;

const env = () =>
  ({
    SITES_BUCKET: {
      get: async (key: string) =>
        key === 'sites/s1/b1/_host/contact.json'
          ? { body: new Response(JSON.stringify(contactFile)).body }
          : null,
    },
    LIVEPLANNER_API: { fetch: planner },
    LIVEPLANNER_KEY: 'k-live',
    CONTACT_RATE_LIMITER: { limit: async () => ({ success: !limited }) },
  }) as unknown as Env;

const post = (body: object) =>
  handleSiteContact(
    new Request('https://api.internal/api/site-contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
    env(),
    (p) => void p,
  );

const answers = {
  f_name: 'Ada  Lovelace',
  f_email: 'ada@example.com',
  f_msg: 'Two loaves',
  extra: 'x',
};

beforeEach(() => {
  site.mockReset().mockResolvedValue({
    siteId: 's1',
    owner: 'u1',
    state: 'live',
    buildId: 'b1',
    primary: 'bakery.livesites.app',
  });
  emailOf.mockReset().mockResolvedValue('owner@example.com');
  sendEmail.mockClear();
  planner = vi.fn(async () => new Response(JSON.stringify({ made: true }), { status: 201 }));
  limited = false;
  contactFile = {
    siteName: 'Bakery',
    contacts: { sec_1: { fields: FIELDS, sendTo: { kind: 'email' } } },
  };
});

describe('POST /api/site-contact', () => {
  it("emails the owner's account address, replying to the visitor, with only the build's fields", async () => {
    const res = await post({ siteId: 's1', sectionId: 'sec_1', answers });
    expect(res.status).toBe(201);
    expect(emailOf).toHaveBeenCalledWith(expect.anything(), 'u1');
    const msg = (sendEmail.mock.calls[0] as unknown[])[1] as Record<string, string>;
    expect(msg.to).toBe('owner@example.com');
    expect(msg.replyTo).toBe('ada@example.com');
    expect(msg.subject).toBe('New message from Bakery');
    expect(msg.html).toContain('Two loaves');
    expect(msg.html).not.toContain('extra');
    expect(planner).not.toHaveBeenCalled();
  });

  it('makes one card in the chosen plan with its key, never emailing', async () => {
    contactFile = {
      siteName: 'Bakery',
      contacts: {
        sec_1: {
          fields: FIELDS,
          sendTo: { kind: 'plan', planId: 'p1', cardTypeId: 'lead', status: 'new' },
        },
      },
    };
    const res = await post({ siteId: 's1', sectionId: 'sec_1', answers });
    expect(res.status).toBe(201);
    const req = planner.mock.calls[0]![0];
    expect(new URL(req.url).pathname).toBe('/api/internal/site-contact');
    expect(req.headers.get('Authorization')).toBe('Bearer k-live');
    expect(await req.json()).toEqual({
      owner: 'u1',
      planId: 'p1',
      typeId: 'lead',
      status: 'new',
      title: 'Ada Lovelace',
      description: 'Your Name: Ada  Lovelace\n\nEmail: ada@example.com\n\nMessage: Two loaves',
      replyTo: 'ada@example.com',
      answers: [
        { label: 'Your Name', value: 'Ada  Lovelace' },
        { label: 'Email', value: 'ada@example.com' },
        { label: 'Message', value: 'Two loaves' },
      ],
      siteId: 's1',
      siteName: 'Bakery',
    });
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("says a plan that refuses the card couldn't take it", async () => {
    contactFile = {
      contacts: {
        sec_1: {
          fields: FIELDS,
          sendTo: { kind: 'plan', planId: 'p1', cardTypeId: 'lead', status: 'new' },
        },
      },
    };
    planner.mockResolvedValueOnce(new Response(null, { status: 403 }));
    expect((await post({ siteId: 's1', sectionId: 'sec_1', answers })).status).toBe(409);
  });

  it('refuses a site not live, a section the build does not name, an empty form, and a busy network', async () => {
    expect((await post({ siteId: 's1', sectionId: 'sec_x', answers })).status).toBe(404);
    expect((await post({ siteId: 's1', sectionId: 'sec_1', answers: { extra: 'x' } })).status).toBe(
      400,
    );
    site.mockResolvedValueOnce({ siteId: 's1', owner: 'u1', state: 'taken_down', buildId: 'b1' });
    expect((await post({ siteId: 's1', sectionId: 'sec_1', answers })).status).toBe(404);
    limited = true;
    expect((await post({ siteId: 's1', sectionId: 'sec_1', answers })).status).toBe(429);
    expect(sendEmail).not.toHaveBeenCalled();
  });
});

describe('the limits', () => {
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
        { ...env(), CONTACT_RATE_LIMITER: limiter } as unknown as Env,
        (p) => void p,
      );
    const networks = keys.filter((k) => !k.startsWith('site:'));
    expect(new Set(networks)).toEqual(new Set(['203.0.113.0/24', '2001:0db8:0001:0000::/56']));
    expect(keys.filter((k) => k === 'site:s1')).toHaveLength(4);
  });
});

describe('the card and the reply', () => {
  it('titles a card by a name field, else the first answer, else the site', () => {
    expect(cardTitleOf([{ label: 'Message', value: 'Hi\nthere' }], 'Bakery')).toBe('Hi there');
    expect(cardTitleOf([], 'Bakery')).toBe('Message from Bakery');
  });
  it('replies only to an address that reads as one', () => {
    expect(replyToOf([{ kind: 'email', value: 'not an address' }])).toBeNull();
    expect(replyToOf([{ kind: 'email', value: 'a@b.co' }])).toBe('a@b.co');
  });
});
