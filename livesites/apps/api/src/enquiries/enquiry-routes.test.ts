// Who may read what visitors wrote (docs/specs/040-publishing/enquiries.md "Who can read them"): every caller at every
// door, in the site's real room; and what each door answers the people who may.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EnquiriesAnswer, Enquiry, FormsAnswer } from '@livesites/api-schema/enquiries';
import { ANA, BEN, DOC, type Who } from '../site-room/automations/test-automation-world';
import { enquiryWorld, held, newId, sendTo, toPlan, type EnquiryWorld } from './testing';

vi.mock('../accounts/people', async (real) => ({
  ...(await real<typeof import('../accounts/people')>()),
  emailOf: async (_env: unknown, id: string) => held.addresses.get(id) ?? null,
}));
vi.mock('../publish/site-registry', () => ({ siteRegistry: () => ({ site: async () => null }) }));

beforeEach(() => {
  held.live = null;
  held.addresses.clear();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const BASE = `/api/sites/${DOC}/enquiries`;
const DOORS = (id: string): [string, string, unknown?][] => [
  ['GET', BASE],
  ['GET', `${BASE}/forms`],
  ['POST', `${BASE}/forms/seen`, { form: 'sec_1' }],
  ['GET', `${BASE}/csv`],
  ['POST', `${BASE}/send`, {}],
  ['GET', `${BASE}/${id}`],
  ['PUT', `${BASE}/${id}`, { replied: true }],
  ['DELETE', `${BASE}/${id}`],
];
const get = async <T>(w: EnquiryWorld, path = BASE, who?: Who) =>
  (await w.send('GET', path, undefined, who)).json<T>();

describe('who may read them', () => {
  const refused: [string, Who][] = [
    ['a Viewer', { id: BEN, level: 'view' }],
    ['a Participant, who may only comment and answer', { id: BEN, level: 'participate' }],
    ['an Editor through a link to one tab', { id: BEN, level: 'edit', tab: 't1' }],
    ['a guest with an Editor’s link', { id: 'guest_1', guest: true, level: 'edit' }],
    ['a visitor with no identity', { id: null, level: 'edit' }],
    ['somebody with no grant at all', { id: BEN, stranger: true }],
    ['the owner’s own API token', { token: { name: 'Robot' } }],
    ['a read-only API token', { token: { readOnly: true } }],
  ];

  it.each(refused)('refuses %s at every door, and tells them nothing', async (_who, who) => {
    const w = await enquiryWorld();
    const id = await w.visit('sec_1');
    const before = JSON.stringify(w.rows('SELECT * FROM enquiries'));
    for (const [method, path, body] of DOORS(id)) {
      const res = await w.send(method, path, body, who);
      const said = await res.text();
      expect([403, 404], `${method} ${path}`).toContain(res.status);
      expect(said, path).not.toMatch(/loaves|ada@|Lovelace|counts/);
    }
    expect(JSON.stringify(w.rows('SELECT * FROM enquiries'))).toBe(before);
    expect(w.mail).toHaveLength(0);
  });

  it.each([
    ['the owner', {}],
    ['an Editor of the whole site', { id: BEN, level: 'edit' as const }],
  ])('lets %s through every door', async (_who, who) => {
    const w = await enquiryWorld();
    const id = await w.visit('sec_1');
    for (const [method, path, body] of DOORS(id))
      expect((await w.send(method, path, body, who)).status, `${method} ${path}`).toBeLessThan(300);
    expect(w.rows('SELECT id FROM enquiries')).toHaveLength(0);
  });

  it('gives the owner’s address to the owner alone', async () => {
    const w = await enquiryWorld();
    expect((await get<FormsAnswer>(w, `${BASE}/forms`)).ownerEmail).toBe('ana@example.com');
    expect(
      (await get<FormsAnswer>(w, `${BASE}/forms`, { id: BEN, level: 'edit' })).ownerEmail,
    ).toBeNull();
  });
});

describe('the doors', () => {
  it('list them newest first, a page at a time, filtered, by form and by what was written', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: Date.parse('2027-01-04T12:00:00Z') });
    const w = await enquiryWorld({ sec_1: {}, sec_2: { page: 'Weddings' } });
    for (let i = 0; i < 60; i += 1) {
      vi.setSystemTime(Date.now() + 1000);
      await w.visit(i % 3 ? 'sec_1' : 'sec_2', newId(), {
        msg: `Loaf ${i} at 100% off`,
        name: `N${i}`,
      });
    }
    const first = await get<EnquiriesAnswer>(w);
    expect(first.rows).toHaveLength(50);
    expect(first.rows[0]).toMatchObject({ who: 'N59', start: 'Loaf 59 at 100% off', state: 'new' });
    expect(first.counts).toEqual({ all: 60, unsent: 60, unreplied: 60 });
    expect(first.forms.map((f) => f.section).sort()).toEqual(['sec_1', 'sec_2']);
    const rest = await get<EnquiriesAnswer>(w, `${BASE}?before=${first.next}`);
    expect(rest.rows).toHaveLength(10);
    expect(rest.next).toBeNull();
    expect(new Set([...first.rows, ...rest.rows].map((r) => r.id)).size).toBe(60);
    expect((await get<EnquiriesAnswer>(w, `${BASE}?form=sec_2`)).counts.all).toBe(20);
    const found = async (q: string) =>
      (await get<EnquiriesAnswer>(w, `${BASE}?q=${encodeURIComponent(q)}`)).rows.length;
    expect([
      await found('loaf 42'),
      await found('100%'),
      await found('%'),
      await found('_'),
    ]).toEqual([1, 50, 50, 0]);
    // A question's own words are nothing anybody wrote.
    expect(await found('Your Name')).toBe(0);
    expect((await w.send('GET', `${BASE}?filter=everything`)).status).toBe(400);
  });

  it('answer one whole, mark it replied and back, and delete it once', async () => {
    const w = await enquiryWorld();
    const id = await w.visit('sec_1');
    const one = await get<Enquiry>(w, `${BASE}/${id}`);
    expect(one.answers.map((a) => a.label)).toEqual(['Your Name', 'Email', 'Message']);
    expect(one).toMatchObject({ email: 'ada@example.com', repliedAt: null });
    await w.send('PUT', `${BASE}/${id}`, { replied: true });
    expect(w.rows('SELECT replied_by FROM enquiries')[0]).toEqual({ replied_by: ANA });
    expect((await get<EnquiriesAnswer>(w, `${BASE}?filter=unreplied`)).rows).toHaveLength(0);
    await w.send('PUT', `${BASE}/${id}`, { replied: false });
    expect((await get<Enquiry>(w, `${BASE}/${id}`)).repliedAt).toBeNull();
    expect((await w.send('PUT', `${BASE}/${id}`, { replied: 'yes' })).status).toBe(400);
    expect((await w.send('DELETE', `${BASE}/${id}`)).status).toBe(204);
    expect((await w.send('DELETE', `${BASE}/${id}`)).status).toBe(204);
    expect((await w.send('GET', `${BASE}/${id}`)).status).toBe(404);
  });

  it('never show one past its day, whether or not its row has gone', async () => {
    const w = await enquiryWorld();
    const id = await w.visit('sec_1');
    w.db.exec('UPDATE enquiries SET delete_after = 1');
    expect((await get<EnquiriesAnswer>(w)).rows).toHaveLength(0);
    expect((await w.send('GET', `${BASE}/${id}`)).status).toBe(404);
    expect(await (await w.send('GET', `${BASE}/csv`)).text()).not.toContain('loaves');
  });

  it('say where each form sends, close the moved notice once, and name a plan its author lost', async () => {
    const w = await enquiryWorld({ sec_1: { sendTo: { kind: 'email' } } });
    const form = async () => (await get<FormsAnswer>(w, `${BASE}/forms`)).forms[0]!;
    expect(await form()).toMatchObject({
      section: 'sec_1',
      page: 'Order',
      moved: true,
      places: [{ key: 'email:owner', label: 'The Owner’s Email', kind: 'email' }],
      sends: true,
      unsent: 0,
    });
    await w.send('POST', `${BASE}/forms/seen`, { form: 'sec_1' });
    expect((await form()).moved).toBe(false);
    await sendTo(w, [toPlan()]);
    w.planner.status = 403;
    expect((await form()).unreached).toEqual(['plan_1']);
    w.planner.status = 503;
    expect(await form()).not.toHaveProperty('unreached');
    // One not saved yet has its rule before its first save.
    const asked = await get<FormsAnswer>(w, `${BASE}/forms?form=sec_new`);
    expect(asked.forms.find((f) => f.section === 'sec_new')!.places[0]!.key).toBe('email:owner');
  });

  it('send on all that wait, 25 at a time, and refuse a request they can’t read', async () => {
    const w = await enquiryWorld();
    await w.send('DELETE', `/api/sites/${DOC}/automations/${w.enquiryRules()[0]!.id}`);
    for (let i = 0; i < 30; i += 1) await w.visit('sec_1');
    const send = async () => (await w.send('POST', `${BASE}/send`, { form: 'sec_1' })).json();
    expect(await send()).toEqual({ sent: 25, failed: [], left: 5 });
    expect(await send()).toEqual({ sent: 5, failed: [], left: 0 });
    for (const body of [{ ids: [] }, { ids: 'x' }, { places: [] }, { ids: ['bad id'] }])
      expect((await w.send('POST', `${BASE}/send`, body)).status).toBe(400);
  });

  it('answer 405 and 404 for what they are not', async () => {
    const w = await enquiryWorld();
    expect((await w.send('POST', BASE, {})).status).toBe(405);
    expect((await w.send('GET', `${BASE}/send`)).status).toBe(405);
    expect((await w.send('GET', `${BASE}/a/b`)).status).toBe(404);
  });
});
