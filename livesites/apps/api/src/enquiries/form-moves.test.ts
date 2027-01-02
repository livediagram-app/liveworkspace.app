// Every form made before places were rules goes where it did before (docs/specs/040-publishing/enquiries.md "Forms made
// before this"), counted over sites that are old, new, published only and already moved; and a form that has had its
// rule is never given another.
import type { ItemRuleBody } from '@liveworkspace/automations/item';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { placesOf } from '@livesites/design/automations';
import { ANA, BEN, DOC } from '../site-room/automations/test-automation-world';
import { contactSite, enquiryWorld, held, PLAN, type EnquiryWorld } from './testing';

vi.mock('../accounts/people', async (real) => ({
  ...(await real<typeof import('../accounts/people')>()),
  emailOf: async (_env: unknown, id: string) => held.addresses.get(id) ?? null,
}));
const registry = vi.hoisted(() => ({ asked: 0 }));
vi.mock('../publish/site-registry', () => ({
  siteRegistry: () => ({
    site: async () => {
      registry.asked += 1;
      return held.live ? { state: 'live', buildId: 'b1', owner: 'user_ana' } : null;
    },
  }),
}));
// liveplanner and the index say yes to whoever chose a plan: their own tests hold those.
vi.mock('../publish/rule-publish', async (real) => {
  const mod = await real<typeof import('../publish/rule-publish')>();
  class Open extends mod.RuleSite {
    override mayPublish() {
      return Promise.resolve('yes' as const);
    }
  }
  return { ...mod, RuleSite: Open };
});

beforeEach(() => {
  held.live = null;
  held.addresses.clear();
  registry.asked = 0;
});
afterEach(() => vi.restoreAllMocks());

const plan = { kind: 'plan', ...PLAN, chosenBy: BEN };
const liveForm = (sendTo?: unknown) => ({
  fields: [],
  ...(sendTo === undefined ? {} : { sendTo }),
});
const BASE = `/api/sites/${DOC}`;
const open = (w: EnquiryWorld) => w.send('GET', BASE);

/** Each form's rule, as where it sends and who it acts as. */
const places = (w: EnquiryWorld): Record<string, string> =>
  Object.fromEntries(
    w.enquiryRules().map((r) => [
      String(r.trigger['form'] as string),
      `${placesOf(r)
        .map((p) => p.key)
        .join()} as ${r.edited.by.id}`,
    ]),
  );
const moved = (w: EnquiryWorld) =>
  w
    .rows('SELECT section FROM enquiry_forms WHERE moved = 1 ORDER BY section')
    .map((r) => r['section']);

describe('moving every form over', () => {
  it('gives each form of an old site one rule with the place it had, as whoever chose it', async () => {
    const w = await enquiryWorld(
      {
        plain: {},
        email: { sendTo: { kind: 'email' } },
        plan: { sendTo: plan },
        before: { sendTo: { kind: 'plan', ...PLAN } },
        unfinished: { sendTo: { kind: 'plan', planId: 'p9', cardTypeId: '', status: '' } },
      },
      { opened: false },
    );
    await open(w);
    expect(places(w)).toEqual({
      plain: `email:owner as ${ANA}`,
      email: `email:owner as ${ANA}`,
      plan: `card:plan_1 as ${BEN}`,
      before: `card:plan_1 as ${ANA}`,
      // A plan never fully chosen sent by email, and still does.
      unfinished: `email:owner as ${ANA}`,
    });
    // As many rules as forms, each on, each form noted once.
    expect(w.rows('SELECT COUNT(*) AS n FROM automation_rules WHERE enabled = 1')[0]).toEqual({
      n: 5,
    });
    expect(w.rows('SELECT COUNT(DISTINCT rule) AS n FROM enquiry_forms')[0]).toEqual({ n: 5 });
    expect(moved(w)).toEqual(['before', 'email', 'plan', 'unfinished']);
  });

  it('goes by what the live site was published with, over a change nobody published', async () => {
    held.live = { a: liveForm({ kind: 'email' }), b: liveForm(plan) };
    const w = await enquiryWorld(
      { a: { sendTo: plan }, b: {}, c: { sendTo: plan } },
      { opened: false },
    );
    await open(w);
    expect(places(w)).toEqual({
      a: `email:owner as ${ANA}`,
      b: `card:plan_1 as ${BEN}`,
      c: `card:plan_1 as ${BEN}`,
    });
  });

  it('makes a live form’s rule with its first answer, never opened and never published again', async () => {
    const w = await enquiryWorld({ a: {} }, { opened: false });
    const taken = await w.room.takeEnquiry(DOC, {
      id: 'message-1',
      section: 'gone_from_the_draft',
      page: 'Order',
      answers: [{ id: 'f', label: 'Message', kind: 'textarea', value: 'Hello' }],
      old: plan as never,
    });
    expect(taken).toBe('kept');
    expect(places(w)).toEqual({ gone_from_the_draft: `card:plan_1 as ${BEN}` });
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 2000 });
    await w.alarm();
    vi.useRealTimers();
    expect(w.cards).toHaveLength(1);
    expect(w.cards[0]).toMatchObject({ owner: BEN, planId: 'plan_1' });
    expect(w.mail).toHaveLength(0);
    // And opening it after adds the form it had not met, and no second rule for the one it had.
    await open(w);
    expect(Object.keys(places(w)).sort()).toEqual(['a', 'gone_from_the_draft']);
  });

  it('changes nothing of a form that has had its rule, whatever brings the old setting back', async () => {
    const w = await enquiryWorld({ a: { sendTo: { kind: 'email' } } });
    const before = JSON.stringify(w.enquiryRules());
    // Restored from history, or rolled back: its JSON says a plan again.
    w.db
      .prepare('UPDATE tabs SET data = json_set(data, ?, json(?)), rev = rev + 1')
      .run('$.site', JSON.stringify(contactSite({ a: { sendTo: plan } })));
    held.live = { a: liveForm(plan) };
    await open(w);
    expect(JSON.stringify(w.enquiryRules())).toBe(before);
    await w.send('DELETE', `${BASE}/automations/${w.enquiryRules()[0]!.id}`);
    await open(w);
    expect(w.enquiryRules()).toHaveLength(0);
  });

  it('leaves a rule somebody made for the form already as the form’s own', async () => {
    const w = await enquiryWorld({ a: {} }, { opened: false });
    w.db.exec('DELETE FROM enquiry_forms');
    await w.rule({
      name: 'Mine',
      trigger: { kind: 'contact_answered', form: 'a' },
      steps: [{ kind: 'email', to: { owner: true }, subject: 'x', body: 'y' }],
    });
    w.db.exec(
      "DELETE FROM enquiry_forms; DELETE FROM enquiry_notes; DELETE FROM automation_rules WHERE body ->> '$.name' != 'Mine'",
    );
    await open(w);
    expect(w.enquiryRules().map((r) => r.name)).toEqual(['Mine']);
    expect(w.rows('SELECT moved FROM enquiry_forms')).toEqual([{ moved: 0 }]);
  });

  it('makes them past the 50 rules an item may hold', async () => {
    const w = await enquiryWorld({ a: {} }, { opened: false });
    w.db.exec(
      `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 50)
       INSERT INTO automation_rules (id, body, enabled, position, failures)
       SELECT 'x' || i, json_object('id', 'x' || i, 'name', 'R' || i, 'trigger', json('{"kind":"manual"}'),
         'conditions', json('[]'), 'steps', json('[]'), 'edited', json('{"at":1}')), 0, i, 0 FROM n`,
    );
    await open(w);
    expect(w.rows('SELECT COUNT(*) AS n FROM automation_rules')[0]).toEqual({ n: 51 });
  });

  it('asks nothing and reads no site again until something of it is saved', async () => {
    const w = await enquiryWorld({ a: {} });
    registry.asked = 0;
    const parse = vi.spyOn(JSON, 'parse');
    await open(w);
    const first = parse.mock.calls.filter(([t]) => String(t).includes('"contact"')).length;
    expect([registry.asked, first]).toEqual([0, 0]);
  });
});

describe('a save from an editor opened before', () => {
  it('never stores the setting, and makes the form’s rule as the person who saved it, whoever it names', async () => {
    const w = await enquiryWorld({ a: {} });
    const site = contactSite({
      a: { sendTo: plan },
      b: { sendTo: { ...plan, chosenBy: 'user_mallory' } },
    });
    const rev = Number(w.rows('SELECT rev FROM tabs')[0]!['rev']);
    const res = await w.send(
      'PUT',
      `${BASE}/tabs/t1?rev=${rev}`,
      { id: 't1', name: 'Site', elements: [], site, rev },
      { id: BEN, level: 'edit' },
    );
    expect(res.status, await res.clone().text()).toBeLessThan(300);
    expect(String(w.rows('SELECT data FROM tabs')[0]!['data'])).not.toContain('sendTo');
    await open(w);
    expect(places(w)).toEqual({ a: `email:owner as ${ANA}`, b: `card:plan_1 as ${BEN}` });
  });
});

describe('a copy and a file', () => {
  it('a copy carries no setting and no place of the first site’s: each form of it emails the copy’s owner', async () => {
    const w = await enquiryWorld({ a: { sendTo: plan } }, { opened: false });
    const source = await w.room.exportCopy(DOC, null, null);
    expect(JSON.stringify(source!.copy.tabs)).not.toContain('sendTo');
    const copy = await enquiryWorld({ x: {} }, { opened: false });
    copy.db.exec('DELETE FROM site_tabs; DELETE FROM tabs; DELETE FROM enquiry_notes');
    await copy.room.importCopy(DOC, source!.copy);
    await open(copy);
    const rules = copy.rows('SELECT body, enabled FROM automation_rules ORDER BY enabled');
    expect(rules.map((r) => r['enabled'])).toEqual([0, 1]);
    expect(
      placesOf(JSON.parse(String(rules[1]!['body'])) as Pick<ItemRuleBody, 'steps'>)[0]!.key,
    ).toBe('email:owner');
    expect(JSON.stringify(rules)).not.toContain('plan_1');
  });

  it('a file’s setting is read as its importer’s own choice, never as whom it names', async () => {
    const { readSiteFile } = await import('../site-room/site-file');
    const w = await enquiryWorld({ a: { sendTo: plan } }, { opened: false });
    const file = await w.room.exportFile(DOC, {
      ifVersion: null,
      tabId: null,
      code: null,
    } as never);
    // As a file made before holds it.
    const text = (file as { body: string }).body.replace(
      '"kind": "contact"',
      `"kind": "contact","sendTo":${JSON.stringify(plan)}`,
    );
    const read = readSiteFile(text);
    expect(read.ok && read.content.oldPlaces).toEqual([['a', expect.objectContaining(PLAN)]]);
    const into = await enquiryWorld({ x: {} }, { opened: false });
    into.db.exec('DELETE FROM site_tabs; DELETE FROM tabs');
    if (read.ok) await into.room.importFile(DOC, { ...read.content, name: 'Mine', ownerId: ANA });
    await open(into);
    expect(places(into)).toEqual({ a: `card:plan_1 as ${ANA}` });
  });
});
