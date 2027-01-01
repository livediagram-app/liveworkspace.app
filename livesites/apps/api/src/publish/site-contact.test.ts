// A published Contact form's answers (docs/specs/040-publishing/hosting.md "Contact answers"): the live build names
// the form and where it sends, the owner's own email or one card in a plan, never anything the post says.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Site } from '@livesites/design/site';
import type { Env } from '../types';
import { ContactSends, SEND_HOLD_MS, type SendBy, type SendEnd } from './contact-sends';
import { nodeRegistrySql } from './testing';

const site = vi.fn();
let sends: ContactSends;
vi.mock('./site-registry', () => ({
  siteRegistry: () => ({
    site,
    contactState: async (key: string) => sends.state(key),
    claimContact: async (key: string, by: SendBy) => sends.claim(key, by),
    contactToEmail: async (key: string) => sends.toEmail(key),
    settleContact: async (key: string, end: SendEnd) => sends.settle(key, end),
  }),
}));
const emailOf = vi.fn<(...a: unknown[]) => unknown>();
vi.mock('../accounts/people', () => ({ emailOf: (...a: unknown[]) => emailOf(...a) }));
const sendEmail = vi.fn(async () => ({ sent: true }));
vi.mock('../email/client', async (real) => ({
  ...(await real<typeof import('../email/client')>()),
  sendEmail: (...a: unknown[]) => sendEmail(...(a as [])),
}));

const { handleSiteContact, cardTitleOf, replyToOf, unreachablePlans } =
  await import('./site-contact');

const FIELDS = [
  { id: 'f_name', label: 'Your Name', kind: 'text' },
  { id: 'f_email', label: 'Email', kind: 'email' },
  { id: 'f_msg', label: 'Message', kind: 'textarea' },
];
let contactFile: object;
let planner: ReturnType<typeof vi.fn<(req: Request) => Promise<Response>>>;
const noteAnswer = vi.fn(async (..._a: unknown[]) => {});
let limited: boolean;
let secret: string | undefined;
let siteverify: ReturnType<typeof vi.fn<(url: string, init: RequestInit) => Promise<Response>>>;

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
    TURNSTILE_SECRET_KEY: secret,
    SITE_ROOM: { idFromName: (n: string) => n, get: () => ({ noteAnswer }) },
  }) as unknown as Env;

const post = (body: object) =>
  handleSiteContact(
    new Request('https://api.internal/api/site-contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ challenge: 'tok', ...body }),
    }),
    env(),
  );

const answers = {
  f_name: 'Ada  Lovelace',
  f_email: 'ada@example.com',
  f_msg: 'Two loaves',
  extra: 'x',
};

beforeEach(() => {
  sends = new ContactSends(nodeRegistrySql());
  site.mockReset().mockResolvedValue({
    siteId: 's1',
    owner: 'u1',
    state: 'live',
    buildId: 'b1',
    primary: 'bakery.livesites.app',
  });
  emailOf.mockReset().mockResolvedValue('owner@example.com');
  sendEmail.mockClear();
  noteAnswer.mockReset().mockResolvedValue(undefined);
  planner = vi.fn(async () => new Response(JSON.stringify({ made: true }), { status: 201 }));
  limited = false;
  secret = 'turnstile-secret';
  // Siteverify, bound to this site's Contact form on its free address.
  siteverify = vi.fn(async () =>
    Response.json({ success: true, action: 'contact', cdata: 's1', hostname: 'www.livesites.app' }),
  );
  vi.stubGlobal('fetch', siteverify);
  contactFile = {
    siteName: 'Bakery',
    contacts: { sec_1: { fields: FIELDS, sendTo: { kind: 'email' } } },
  };
});

afterEach(() => vi.unstubAllGlobals());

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

  it('counts an answer once it is sent on, by its form alone, and is never failed by the count', async () => {
    await post({ siteId: 's1', sectionId: 'sec_1', answers });
    expect(noteAnswer.mock.calls).toEqual([['s1', 'sec_1']]);
    sendEmail.mockResolvedValueOnce({ sent: false });
    expect((await post({ siteId: 's1', sectionId: 'sec_1', answers })).status).toBe(503);
    expect(noteAnswer).toHaveBeenCalledTimes(1);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    noteAnswer.mockRejectedValueOnce(new Error('busy'));
    expect((await post({ siteId: 's1', sectionId: 'sec_1', answers })).status).toBe(201);
    warn.mockRestore();
  });

  it('refuses a post without a person check, a token for elsewhere, and every post with no secret', async () => {
    expect((await post({ siteId: 's1', sectionId: 'sec_1', answers, challenge: '' })).status).toBe(
      403,
    );
    siteverify.mockResolvedValueOnce(
      Response.json({
        success: true,
        action: 'contact',
        cdata: 's2',
        hostname: 'www.livesites.app',
      }),
    );
    expect((await post({ siteId: 's1', sectionId: 'sec_1', answers })).status).toBe(403);
    siteverify.mockResolvedValueOnce(Response.json({ success: false }));
    expect((await post({ siteId: 's1', sectionId: 'sec_1', answers })).status).toBe(403);
    secret = undefined;
    expect((await post({ siteId: 's1', sectionId: 'sec_1', answers })).status).toBe(503);
    expect(sendEmail).not.toHaveBeenCalled();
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

  it("makes the card for the Editor who chose the plan, not the site's owner", async () => {
    contactFile = {
      siteName: 'Bakery',
      contacts: {
        sec_1: {
          fields: FIELDS,
          sendTo: { kind: 'plan', planId: 'p1', cardTypeId: 'lead', status: 'new', chosenBy: 'u2' },
        },
      },
    };
    expect((await post({ siteId: 's1', sectionId: 'sec_1', answers })).status).toBe(201);
    expect((await planner.mock.calls[0]![0].json<{ owner: string }>()).owner).toBe('u2');
  });

  it("emails the owner when the plan's chooser can no longer edit it, saying so", async () => {
    contactFile = {
      siteName: 'Bakery',
      contacts: {
        sec_1: {
          fields: FIELDS,
          sendTo: { kind: 'plan', planId: 'p1', cardTypeId: 'lead', status: 'new', chosenBy: 'u2' },
        },
      },
    };
    planner.mockResolvedValueOnce(new Response(null, { status: 403 }));
    expect((await post({ siteId: 's1', sectionId: 'sec_1', answers })).status).toBe(201);
    expect(emailOf).toHaveBeenCalledWith(expect.anything(), 'u1');
    const msg = (sendEmail.mock.calls[0] as unknown[])[1] as Record<string, string>;
    expect(msg.html).toContain('Two loaves');
    expect(msg.html).toMatch(/The plan this form sends to can.{1,6}t be reached/);
  });

  const planForm = () => ({
    siteName: 'Bakery',
    contacts: {
      sec_1: {
        fields: FIELDS,
        sendTo: { kind: 'plan', planId: 'p1', cardTypeId: 'lead', status: 'new' },
      },
    },
  });

  it('emails once when liveplanner made no card because it couldn’t tell, and on no other failure', async () => {
    contactFile = planForm();
    const logs = [vi.spyOn(console, 'info'), vi.spyOn(console, 'warn')];
    logs.forEach((log) => log.mockImplementation(() => {}));
    planner.mockResolvedValueOnce(Response.json({ error: 'not_checked' }, { status: 503 }));
    expect((await post({ siteId: 's1', sectionId: 'sec_1', answers })).status).toBe(201);
    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect(planner).toHaveBeenCalledTimes(1);
    const msg = (sendEmail.mock.calls[0] as unknown[])[1] as Record<string, string>;
    expect(msg.html).toContain('Two loaves');
    expect(msg.html).toMatch(/card couldn.{1,6}t be added to the form.{1,6}s plan just now/);
    expect(msg.html).not.toMatch(/can.{1,6}t be reached|Choose the plan again/);
    expect(JSON.stringify(logs.map((log) => log.mock.calls))).not.toMatch(/Two loaves|Lovelace|@/);
    // The card may have been written: a failure, and no email beside it.
    for (const unclear of [
      async () => Response.json({ error: 'unavailable' }, { status: 503 }),
      async () => new Response(null, { status: 503 }),
      async () => new Response(null, { status: 500 }),
      async () => {
        throw new Error('timed out');
      },
    ]) {
      planner.mockImplementationOnce(unclear);
      expect((await post({ siteId: 's1', sectionId: 'sec_1', answers })).status).toBeGreaterThan(
        499,
      );
    }
    expect(sendEmail).toHaveBeenCalledTimes(1);
    logs.forEach((log) => log.mockRestore());
  });

  it('says it couldn’t be sent when the email fails, whatever sent it to email', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    sendEmail.mockResolvedValue({ sent: false });
    expect((await post({ siteId: 's1', sectionId: 'sec_1', answers })).status).toBe(503);
    contactFile = planForm();
    for (const refusal of [
      new Response(null, { status: 403 }),
      Response.json({ error: 'not_checked' }, { status: 503 }),
    ]) {
      planner.mockResolvedValueOnce(refusal);
      expect((await post({ siteId: 's1', sectionId: 'sec_1', answers })).status).toBe(503);
    }
    expect(JSON.stringify(warn.mock.calls)).not.toMatch(/Two loaves|Lovelace|@/);
    sendEmail.mockResolvedValue({ sent: true });
    warn.mockRestore();
  });

  it("says a plan whose type or column is gone couldn't take it", async () => {
    contactFile = {
      contacts: {
        sec_1: {
          fields: FIELDS,
          sendTo: { kind: 'plan', planId: 'p1', cardTypeId: 'lead', status: 'new' },
        },
      },
    };
    planner.mockResolvedValueOnce(new Response(null, { status: 409 }));
    expect((await post({ siteId: 's1', sectionId: 'sec_1', answers })).status).toBe(409);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("names the forms whose plan its chooser can't edit, asking liveplanner's check and making no card", async () => {
    const field = { id: 'f', type: 'field', props: { text: 'Name' } };
    const form = (id: string, chosenBy?: string) => ({
      id,
      kind: 'contact',
      pageId: 'pg',
      root: { id: `${id}_r`, type: 'stack', props: {}, children: [field] },
      sendTo: {
        kind: 'plan',
        planId: `p_${id}`,
        cardTypeId: 'lead',
        status: 'new',
        ...(chosenBy ? { chosenBy } : {}),
      },
    });
    const theSite = {
      sections: [form('a', 'u2'), form('b'), { ...form('c'), sendTo: { kind: 'email' } }],
    } as unknown as Site;
    planner = vi.fn(async (req: Request) => {
      const body = await req.json<{ owner: string; check?: boolean }>();
      expect(body.check).toBe(true);
      return new Response(null, { status: body.owner === 'u2' ? 403 : 200 });
    });
    expect(await unreachablePlans(env(), theSite, 'u1', 's1')).toEqual(['a']);
    expect(planner).toHaveBeenCalledTimes(2);
    planner = vi.fn(async () => new Response(null, { status: 503 }));
    expect(await unreachablePlans(env(), theSite, 'u1', 's1')).toEqual([]);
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
        { ...env(), CONTACT_RATE_LIMITER: limiter },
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

describe('a message sent twice', () => {
  const ID = 'sendAAAAAAAAAAAAAAAAAA';
  const KEY = `s1:${ID}`;
  const plan = { kind: 'plan', planId: 'p1', cardTypeId: 'lead', status: 'new' };
  const toPlan = () =>
    void (contactFile = { contacts: { sec_1: { fields: FIELDS, sendTo: plan } } });
  const send = () => post({ siteId: 's1', sectionId: 'sec_1', answers, sendId: ID });
  const errorOf = async (res: Response) => (await res.json<{ error: string }>()).error;

  beforeEach(() => {
    for (const level of ['info', 'warn'] as const)
      vi.spyOn(console, level).mockImplementation(() => {});
  });

  it('is one email: the second is told it was sent, its used token never checked', async () => {
    expect((await send()).status).toBe(201);
    siteverify.mockClear();
    expect((await send()).status).toBe(201);
    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect(siteverify).not.toHaveBeenCalled();
    // Another message, or one without an id, is its own.
    await post({ siteId: 's1', sectionId: 'sec_1', answers, sendId: `${ID.slice(0, -1)}B` });
    await post({ siteId: 's1', sectionId: 'sec_1', answers });
    expect(sendEmail).toHaveBeenCalledTimes(3);
  });

  it('goes on the next try when the first was refused', async () => {
    sendEmail.mockResolvedValueOnce({ sent: false });
    expect((await send()).status).toBe(503);
    emailOf.mockRejectedValueOnce(new Error('accounts down'));
    expect((await send()).status).toBe(503);
    expect((await send()).status).toBe(201);
    expect(sendEmail).toHaveBeenCalledTimes(2);
  });

  it('pressed twice at once is one email, the other told it is being sent', async () => {
    const both = await Promise.all([send(), send()]);
    expect(both.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await errorOf(both.find((r) => r.status === 409)!)).toBe('sending');
    expect(sendEmail).toHaveBeenCalledTimes(1);
  });

  it('gives liveplanner the same id each try, which makes one card of them', async () => {
    toPlan();
    planner.mockRejectedValueOnce(new DOMException('timed out', 'TimeoutError'));
    expect((await send()).status).toBe(502);
    expect((await send()).status).toBe(201);
    const ids = await Promise.all(
      planner.mock.calls.map(async ([req]) => (await req.json<{ sendId: string }>()).sendId),
    );
    expect(ids).toEqual([ID, ID]);
    expect((await send()).status).toBe(201);
    expect(planner).toHaveBeenCalledTimes(2);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it('is never emailed beside a card an earlier try may have made', async () => {
    toPlan();
    planner.mockRejectedValueOnce(new Error('lost'));
    await send();
    for (const refusal of [
      Response.json({ error: 'not_checked' }, { status: 503 }),
      new Response(null, { status: 403 }),
    ]) {
      planner.mockResolvedValueOnce(refusal);
      expect((await send()).status).toBe(503);
    }
    expect(sendEmail).not.toHaveBeenCalled();
    expect((await send()).status).toBe(201);
  });

  it('is emailed once when its plan took nothing, and a plan that refused may be tried again', async () => {
    toPlan();
    planner.mockResolvedValueOnce(new Response(null, { status: 429 }));
    expect((await send()).status).toBe(429);
    planner.mockResolvedValueOnce(new Response(null, { status: 403 }));
    expect((await send()).status).toBe(201);
    expect((await send()).status).toBe(201);
    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect(planner).toHaveBeenCalledTimes(2);
  });

  describe('when the email service is slow to answer', () => {
    let finish: { resolve: () => void; reject: (err: unknown) => void };
    let pending: Promise<unknown>[];
    const slow = () =>
      handleSiteContact(
        new Request('https://api.internal/api/site-contact', {
          method: 'POST',
          body: JSON.stringify({
            siteId: 's1',
            sectionId: 'sec_1',
            answers,
            sendId: ID,
            challenge: 'tok',
          }),
        }),
        {
          ...env(),
          EMAIL: {
            send: () =>
              new Promise((resolve, reject) => {
                finish = { resolve: () => resolve({ messageId: 'm' }), reject };
              }),
          },
        } as unknown as Env,
        (p) => void pending.push(p),
      );
    beforeEach(() => {
      pending = [];
      // The real one gives up waiting after 10 seconds, its send still going.
      sendEmail.mockImplementationOnce((async (e: Env) => {
        void e.EMAIL!.send({} as never).then(
          () => {},
          () => {},
        );
        return { sent: false };
      }) as never);
    });

    it('waits, then says it was sent once the email has gone', async () => {
      const first = await slow();
      expect([first.status, await errorOf(first)]).toEqual([409, 'sending']);
      expect(await errorOf(await send())).toBe('sending');
      expect(noteAnswer).not.toHaveBeenCalled();
      finish.resolve();
      await Promise.all(pending);
      expect((await send()).status).toBe(201);
      expect(sendEmail).toHaveBeenCalledTimes(1);
      // Counted when it went, and not again for the second try.
      expect(noteAnswer.mock.calls).toEqual([['s1', 'sec_1']]);
    });

    it('sends again only when it was refused', async () => {
      await slow();
      finish.reject(Object.assign(new Error('no'), { code: 'E_RECIPIENT_SUPPRESSED' }));
      await Promise.all(pending);
      expect((await send()).status).toBe(201);
      expect(sendEmail).toHaveBeenCalledTimes(2);
    });

    it('never sends again when nobody can say', async () => {
      await slow();
      finish.reject(new Error('Network connection lost.'));
      await Promise.all(pending);
      expect(await errorOf(await send())).toBe('unsure');
      expect(sendEmail).toHaveBeenCalledTimes(1);
    });
  });

  it('whose end could not be written down is not sent again', async () => {
    const settle = vi.spyOn(sends, 'settle').mockImplementation(() => {
      throw new Error('registry down');
    });
    expect((await send()).status).toBe(201);
    settle.mockRestore();
    expect(await errorOf(await send())).toBe('sending');
    expect(sends.state(KEY)).toBe('busy');
    expect(SEND_HOLD_MS).toBeGreaterThan(35_000);
  });
});
