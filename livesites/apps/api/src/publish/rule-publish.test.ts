// A site's rules publishing it (docs/specs/013-workspace/automations.md "Publish Site", "Runs and loops"), in the
// site's real room over an in-memory bucket and registry: the button's path and checks, as the rule's author and only
// while the index says they may, never a first publish, nothing for nothing new, the rules' share of the hour, a
// stopped publish that leaves the live site and tells its owner, connected content read with one item's grant and
// grouped, and no loop.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bakerySite } from '@livesites/site-build/testing';
import type { Site, SiteNode } from '@livesites/design/site';
import type { ItemRuleBody } from '@liveworkspace/automations/item';
import type { PublishStatus } from '@livesites/api-schema/publish';
import { cpuBudgetMs, cpuMsOfAsync } from '@liveworkspace/vitest-config/cpu-time';
import { sourceKeysOf } from '../connected/source-key';
import type { Env } from '../types';
import {
  ANA,
  BEN,
  DOC,
  roomWorld,
  type RoomWorld,
  type Who,
} from '../site-room/automations/test-automation-world';
import { shownChanged } from '../site-room/automations/site-sources';
import { fontsFetch, memoryBucket, memoryKv, testRegistry } from './testing';

const FRIDAY = Date.parse('2027-01-15T16:59:00Z');
const MINUTE = 60_000;
const PUBLISH = { kind: 'publish_site' };
const WEEKLY = { kind: 'scheduled', every: 'week', days: [5], at: '17:00' };
const GRANT = 'secret-grant-token';

function plainSite(): Site {
  const site = bakerySite();
  const strip = (n: SiteNode): SiteNode => ({
    ...n,
    children: n.children?.filter((c) => c.type !== 'image').map(strip),
  });
  site.sections = site.sections.map((s) => ({ ...s, root: strip(s.root) }));
  delete site.settings.socialImage;
  return site;
}
const diagram = (pageId: string) => ({
  id: 'dg1',
  pageId,
  kind: 'diagram',
  root: { id: 'dg1-root', type: 'section', props: {}, children: [] },
  source: {
    kind: 'diagram',
    app: 'livediagram',
    itemId: 'diagram-1',
    name: 'How We Bake',
    tabs: ['t'],
    show: 'full',
  },
});

// The index and the diagram's app, as the site's room reaches them.
type Outside = {
  author: number;
  grant: number;
  svg: string;
  asked: { path: string; body: Record<string, unknown> }[];
  grantsSent: string[];
};
let outside: Outside;

// The owner's address, as accounts answers for mail about work on a site.
vi.mock('../accounts/notify', async (original) => ({
  ...(await original<typeof import('../accounts/notify')>()),
  notifyRecipients: async () => new Map([['user_ana', 'ana@example.com']]),
}));

const fonts = fontsFetch();

beforeEach(() => {
  vi.useFakeTimers({ now: FRIDAY, toFake: ['Date'] });
  outside = {
    author: 200,
    grant: 200,
    svg: '<svg width="40" height="20">one</svg>',
    asked: [],
    grantsSent: [],
  };
  for (const level of ['info', 'debug', 'warn', 'error'] as const)
    vi.spyOn(console, level).mockImplementation(() => undefined);
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(String(input instanceof Request ? input.url : input));
    const headers = new Headers(input instanceof Request ? input.headers : init.headers);
    if (url.hostname === 'index.test') {
      const text =
        input instanceof Request
          ? await input.text()
          : typeof init.body === 'string'
            ? init.body
            : '';
      const body = text ? (JSON.parse(text) as Record<string, unknown>) : {};
      outside.asked.push({ path: url.pathname, body });
      if (url.pathname.endsWith('/site-sources')) return new Response(null, { status: 204 });
      if (url.pathname.endsWith('/author-reads')) {
        if (outside.author !== 200)
          return Response.json({ error: 'author_no_access' }, { status: outside.author });
        if (body.ask === 'site') return Response.json({ ok: true });
        if (outside.grant !== 200)
          return Response.json({ error: 'not_found' }, { status: outside.grant });
        return Response.json({
          grant: GRANT,
          level: 'view',
          tabId: null,
          expiresAt: Date.now() + 600_000,
        });
      }
      return Response.json({});
    }
    if (url.hostname === 'diagram.test') {
      outside.grantsSent.push(headers.get('X-Index-Grant') ?? '');
      return url.pathname.endsWith('/tabs')
        ? Response.json({ tabs: [{ id: 't', name: 'Oven', kind: null }] })
        : new Response(outside.svg);
    }
    return fonts.fetch(input, init);
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

async function started(extra: Partial<Env> = {}) {
  const registry = testRegistry(() => Date.now());
  const { bucket, objects } = memoryBucket();
  const w = roomWorld({
    SITES_BUCKET: bucket,
    SITES_KV: memoryKv().kv,
    SITE_REGISTRY: { idFromName: () => 'registry', get: () => registry.api },
    INDEX_ORIGIN: 'https://index.test',
    INDEX_KEY: 'k',
    LIVEDIAGRAM_API_ORIGIN: 'https://diagram.test',
    ...extra,
  } as unknown as Partial<Env>);
  await w.create([{ id: 't1', name: 'Site', elements: [], site: plainSite() }]);
  const publish = (method: string, path = '', body?: unknown, who?: Who) =>
    w.send(method, `/api/sites/${DOC}/publish${path}`, body, who);
  const status = async (who?: Who) =>
    (await publish('GET', '', undefined, who)).json<PublishStatus>();
  const builds = () =>
    w.rows(
      "SELECT id, by, by_name, rule FROM publish_builds WHERE kind = 'publish' ORDER BY at, rowid",
    );
  const siteNow = () =>
    (
      JSON.parse(String(w.rows("SELECT data FROM tabs WHERE id = 't1'")[0]!['data'])) as {
        site: Site;
      }
    ).site;
  // An edit of Ana's, written as a save writes it: what it connects is hers (connected/source-people.ts).
  const edit = (fn: (site: Site) => void) => {
    const site = siteNow();
    fn(site);
    w.db
      .prepare("UPDATE tabs SET data = ?, rev = rev + 1 WHERE id = 't1'")
      .run(JSON.stringify({ id: 't1', name: 'Site', elements: [], site }));
    w.db.prepare('UPDATE site SET saved_at = ?').run(Date.now());
    for (const key of sourceKeysOf(site))
      w.db.prepare('INSERT OR IGNORE INTO source_people VALUES (?, ?, 1, 0)').run(key, ANA);
  };
  const retitle = (title: string) => edit((s) => void (s.pages[0]!.title = title));
  // The room's alarm at `ms` from the start, and whatever its runs queued.
  const at = async (ms: number, times = 3) => {
    vi.setSystemTime(FRIDAY + ms);
    for (let i = 0; i < times; i += 1) await w.alarm();
    await w.settled();
  };
  const live = async () => (await registry.api.site(DOC))?.buildId ?? null;
  const go = async () => {
    const res = await publish('POST', '', { name: 'harbour-loaf' });
    expect(res.status, await res.clone().text()).toBe(200);
  };
  const reasons = () =>
    w.runs() as { ruleName: string; result: string; reason?: string; steps: { text: string }[] }[];
  return {
    ...w,
    w,
    registry,
    objects,
    publish,
    status,
    builds,
    edit,
    retitle,
    at,
    live,
    go,
    siteNow,
    reasons,
  };
}
const rule = (w: RoomWorld, over: Partial<ItemRuleBody>, who?: Who) =>
  w.rule({ name: 'Friday', trigger: WEEKLY, steps: [PUBLISH], ...over }, who);

describe('Publish Site', () => {
  it('publishes on its schedule by the button’s path, named in the history', async () => {
    const s = await started();
    await s.go();
    const first = await s.live();
    await rule(s.w, {});
    s.retitle('Fresh Bread');
    await s.at(MINUTE);
    expect(await s.live()).not.toBe(first);
    expect(s.builds()[1]).toMatchObject({ by: ANA, by_name: 'Automation: Friday' });
    expect(String(s.builds()[1]!['rule'])).toMatch(new RegExp(`^livesites:${DOC}:`));
    expect((await s.status()).changes).toBe(0);
    expect(s.reasons()[0]).toMatchObject({
      result: 'done',
      steps: [{}, { text: expect.stringMatching(/^Published to https:.*\/live\/harbour-loaf\/$/) }],
    });
    expect((await s.status()).history[0]!.by).toBe('Automation: Friday');
  });

  it('does nothing, and says so, with nothing new', async () => {
    const s = await started();
    await s.go();
    await rule(s.w, {});
    await s.at(MINUTE);
    expect(s.builds()).toHaveLength(1);
    expect(s.reasons()[0]).toMatchObject({ result: 'skipped', reason: 'Nothing new to publish' });
  });

  it('never makes a first publish, nor puts back a site taken offline or held', async () => {
    const s = await started();
    await rule(s.w, {});
    await s.at(MINUTE);
    expect(s.builds()).toHaveLength(0);
    expect(s.reasons()[0]).toMatchObject({
      result: 'skipped',
      reason: 'Publish this site once by hand first',
    });
    await s.go();
    await s.publish('POST', '/unpublish');
    s.retitle('Fresh Bread');
    await s.at(7 * 86_400_000 + MINUTE);
    expect(s.builds()).toHaveLength(1);
    expect((await s.registry.api.site(DOC))!.state).toBe('unpublished');
    expect(s.reasons().at(-1)!.reason).toContain('unpublished by hand');
  });

  it('pauses at once when its author can’t edit the site now, and only fails when nobody can say', async () => {
    const s = await started();
    await s.go();
    const saved = await rule(s.w, {});
    s.retitle('Fresh Bread');
    outside.author = 503;
    await s.at(MINUTE);
    expect(s.w.room.automations.store.get(saved.id)!.enabled).toBe(true);
    outside.author = 403;
    await s.at(7 * 86_400_000 + MINUTE);
    expect(s.builds()).toHaveLength(1);
    expect(s.w.room.automations.store.get(saved.id)).toMatchObject({
      enabled: false,
      paused: { reason: 'Stopped: no access to this site' },
    });
    expect(
      outside.asked.filter((a) => a.body.ask === 'site').every((a) => a.body.author === ANA),
    ).toBe(true);
    // Taken over by someone who can: theirs from then on.
    outside.author = 200;
    await s.send(
      'PUT',
      `/api/sites/${DOC}/automations/${saved.id}`,
      {
        name: 'Friday',
        trigger: WEEKLY,
        conditions: [],
        steps: [PUBLISH],
        chain: false,
        timeZone: 'UTC',
      },
      { id: BEN },
    );
    await s.send(
      'POST',
      `/api/sites/${DOC}/automations/${saved.id}/enabled`,
      { enabled: true },
      { id: BEN },
    );
    expect(s.w.room.automations.store.get(saved.id)!.edited.by.id).toBe(BEN);
  });

  it('keeps to the rules’ share of the hour, which a person’s press is not held to', async () => {
    const s = await started();
    await s.go();
    await rule(s.w, {});
    const insert = s.db.prepare(
      "INSERT INTO publish_builds (id, at, by, by_name, kind, pages, bytes, manifest, kept, rule) VALUES (?, ?, 'u', 'R', 'publish', 1, 1, '{}', 0, 'livesites:x:y')",
    );
    for (let i = 0; i < 20; i += 1) insert.run(`x${i}`, FRIDAY - i);
    s.retitle('Fresh Bread');
    await s.at(MINUTE);
    expect(s.builds()).toHaveLength(21);
    expect(s.reasons()[0]).toMatchObject({
      result: 'skipped',
      reason: expect.stringContaining('20 times in the last hour'),
    });
    expect((await s.publish('POST')).status).toBe(200);
  });

  it('stopped by a check, leaves the live site, tells the owner once and the panel until one goes live', async () => {
    const sent: object[] = [];
    const send = async (m: object) => {
      sent.push(m);
      return { messageId: 'm' };
    };
    const s = await started({ EMAIL: { send } });
    await s.go();
    const live = await s.live();
    await rule(s.w, {});
    await rule(s.w, {
      name: 'Say So',
      trigger: { kind: 'publish_failed' },
      steps: [{ kind: 'take_snapshot', name: 'Why: {{site.problems}}' }],
    });
    // A page nobody can reach by a link that leads nowhere.
    s.edit((site) => {
      site.sections[1]!.root.children!.push({
        id: 'bad',
        type: 'button',
        props: { text: 'Order', link: { kind: 'url', url: '/nowhere' } },
      } as never);
    });
    await s.at(MINUTE);
    expect(await s.live()).toBe(live);
    // A week on, stopped the same way: the owner has been told.
    await s.at(7 * 86_400_000 + MINUTE);
    expect(sent).toEqual([
      expect.objectContaining({
        to: 'ana@example.com',
        subject: 'A publish by a rule was stopped',
        html: expect.stringContaining('/nowhere'),
      }),
    ]);
    const stops = (await s.status()).stopped!;
    // The same rule twice is its last stop alone.
    expect(stops).toHaveLength(1);
    const [stopped] = stops;
    expect(stopped).toMatchObject({ rule: 'Friday', error: 'checks_failed' });
    expect(stopped!.problems.length).toBeGreaterThan(0);
    expect((await s.status({ id: BEN, level: 'participate' })).stopped).toBeUndefined();
    const run = s.reasons().find((r) => r.ruleName === 'Friday')!;
    expect(run.result).toBe('failed');
    expect(run.reason).toContain(stopped!.problems[0]!.message);
    expect(s.reasons().find((r) => r.ruleName === 'Say So')!.steps[1]!.text).toContain(
      stopped!.problems[0]!.message.slice(0, 40),
    );
    // Its own fix, by hand: what stopped it is over.
    s.edit((site) => void site.sections[1]!.root.children!.pop());
    s.retitle('Fresh Bread');
    expect((await s.publish('POST')).status).toBe(200);
    expect((await s.status()).stopped).toBeUndefined();
  });

  it('keeps every rule stopped at one moment, until a publish goes live', async () => {
    const s = await started();
    await s.go();
    await rule(s.w, {});
    await rule(s.w, {
      name: 'Launch Day',
      trigger: { kind: 'on_date', on: '2027-01-15', at: '17:00' },
    });
    s.edit((site) => {
      site.sections[1]!.root.children!.push({
        id: 'bad',
        type: 'button',
        props: { text: 'Order', link: { kind: 'url', url: '/nowhere' } },
      } as never);
    });
    await s.at(MINUTE);
    const names = async () => ((await s.status()).stopped ?? []).map((x) => x.rule).sort();
    expect(await names()).toEqual(['Friday', 'Launch Day']);
    s.edit((site) => void site.sections[1]!.root.children!.pop());
    s.retitle('Fresh Bread');
    expect((await s.publish('POST')).status).toBe(200);
    expect(await names()).toEqual([]);
  });

  it('never publishes late: one taken over after its time is on and publishes nothing', async () => {
    const s = await started();
    await s.go();
    const later = { kind: 'on_date', on: '2027-01-15', at: '17:00' };
    const saved = await rule(s.w, { name: 'Launch Day', trigger: later });
    s.retitle('Fresh Bread');
    outside.author = 403;
    await s.at(MINUTE);
    expect(s.w.room.automations.store.get(saved.id)?.paused).toBeTruthy();
    outside.author = 200;
    vi.setSystemTime(FRIDAY + 5 * MINUTE);
    const path = `/api/sites/${DOC}/automations/${saved.id}`;
    expect((await s.w.send('POST', `${path}/toggle`, { enabled: true })).status).toBe(200);
    await s.at(10 * MINUTE);
    await s.at(26 * 60 * MINUTE);
    expect(s.builds()).toHaveLength(1);
    expect((await s.status()).changes).toBe(1);
  });

  it('waits for a publish under way, and a person’s press is told one is', async () => {
    const s = await started();
    await s.go();
    s.retitle('Fresh Bread');
    const [a, b] = await Promise.all([s.publish('POST'), s.publish('POST')]);
    expect([a.status, b.status].sort()).toEqual([200, 409].sort());
  });
});

describe('every open editor', () => {
  type Frame = { kind: string; rules?: true };
  const heard = (ws: { sent: string[] }) =>
    ws.sent
      .splice(0)
      .map((f) => JSON.parse(f) as Frame)
      .filter((f) => f.kind === 'publish-changed');

  it('hears a rule’s publish, and again once its run is written, and counts what came since', async () => {
    const s = await started();
    await s.go();
    await rule(s.w, {});
    const editors = [s.w.connect('edit', 'Ana', true), s.w.connect('edit', 'Ben')];
    editors.forEach(heard);
    s.retitle('Fresh Bread');
    await s.at(MINUTE);
    // Nothing of the publish rides the frame: each reads the status with its own access.
    for (const ws of editors)
      expect(heard(ws)).toEqual([
        { kind: 'publish-changed' },
        { kind: 'publish-changed', rules: true },
      ]);
    expect((await s.status()).changes).toBe(0);
    s.retitle('Fresher Bread');
    expect((await s.status({ id: BEN, level: 'edit' })).changes).toBe(1);
  });

  it('hears a person’s publish, a roll back, an unpublish and a stop', async () => {
    const s = await started();
    await s.go();
    const first = await s.live();
    const ws = s.w.connect('edit', 'Ben');
    heard(ws);
    s.retitle('Fresh Bread');
    await s.publish('POST');
    expect(heard(ws)).toEqual([{ kind: 'publish-changed' }]);
    expect((await s.publish('POST', '/rollback', { buildId: first })).status).toBe(200);
    expect(heard(ws)).toEqual([{ kind: 'publish-changed' }]);
    await rule(s.w, {});
    s.edit((site) => {
      site.sections[1]!.root.children!.push({
        id: 'bad',
        type: 'button',
        props: { text: 'Order', link: { kind: 'url', url: '/nowhere' } },
      } as never);
    });
    heard(ws);
    await s.at(MINUTE);
    expect(heard(ws)).toEqual([
      { kind: 'publish-changed' },
      { kind: 'publish-changed', rules: true },
    ]);
    expect((await s.publish('POST', '/unpublish')).status).toBe(200);
    expect(heard(ws)).toEqual([{ kind: 'publish-changed' }]);
    // A refusal changed nothing.
    await s.publish('POST', '/rollback', { buildId: 'nope' });
    expect(heard(ws)).toEqual([]);
  });
});

describe('Test Rule', () => {
  it('publishes nothing and changes nothing, and says what would go where', async () => {
    const s = await started();
    await s.go();
    s.retitle('Fresh Bread');
    const before = JSON.stringify(s.siteNow());
    const sections = s.siteNow().sections;
    const id = sections[1]!.id;
    const res = await s.send('POST', `/api/sites/${DOC}/automations/test`, {
      rule: {
        name: 'T',
        trigger: WEEKLY,
        conditions: [{ kind: 'site_problems', not: true }],
        steps: [{ kind: 'show_section', section: id, show: false, name: 'Hero' }, PUBLISH],
        chain: false,
        timeZone: 'UTC',
      },
    });
    const { run } = await res.json<{ run: { result: string; steps: { text: string }[] } }>();
    expect(run.steps.map((x) => x.text).slice(1)).toEqual([
      'No check would stop a publish',
      'Would hide “Hero”',
      expect.stringMatching(/^Would publish Fresh Bread to https:.*\/live\/harbour-loaf\/$/),
    ]);
    expect(s.builds()).toHaveLength(1);
    expect(JSON.stringify(s.siteNow())).toBe(before);
  });
});

describe('Site Published', () => {
  const says = {
    kind: 'take_snapshot',
    name: '{{person}} sent {{site.changes}} to {{site.address}}',
  };

  it('hears a person’s publish and a rule’s, with what changed and where', async () => {
    const s = await started();
    await s.go();
    await rule(s.w, {});
    await rule(s.w, { name: 'Tell', trigger: { kind: 'site_published' }, steps: [says] });
    s.retitle('Fresh Bread');
    await s.at(MINUTE);
    s.retitle('Fresher Bread');
    await s.publish('POST');
    await s.at(2 * MINUTE);
    const said = s
      .reasons()
      .filter((r) => r.ruleName === 'Tell')
      .map((r) => r.steps[1]!.text);
    expect(said).toHaveLength(2);
    expect(said[0]).toMatch(/Automation · Friday sent Fresh Bread to https:/);
    expect(said[1]).toMatch(/sent Fresher Bread to https:/);
  });

  it('never starts the rule that published, nor goes round between two', async () => {
    const s = await started();
    await s.go();
    const again = (name: string, title: string) =>
      rule(s.w, {
        name,
        trigger: { kind: 'site_published' },
        steps: [PUBLISH, { kind: 'take_snapshot', name: title }],
      });
    await again('A', 'a');
    await again('B', 'b');
    s.retitle('Fresh Bread');
    await s.publish('POST');
    // Every publish finds the site changed again.
    for (let i = 1; i <= 8; i += 1) {
      s.retitle(`Bread ${i}`);
      await s.at(i * 1000, 1);
    }
    // By hand twice, then A (or B) for the press, then the other for that one: never A again.
    expect(s.builds().length).toBeLessThanOrEqual(4);
    expect(s.reasons().some((r) => r.reason === 'Skipped: would loop back to this rule')).toBe(
      true,
    );
  });
});

describe('connected content', () => {
  const connected = async () => {
    const s = await started();
    await s.go();
    s.edit((site) => void site.sections.push(diagram(site.pages[0]!.id) as never));
    const r = await rule(s.w, {
      name: 'Republish',
      trigger: { kind: 'connected_changed', source: 'diagram-1', name: 'How We Bake' },
    });
    const changed = (chain?: object) =>
      shownChanged(s.w.room, DOC, {
        source: 'diagram-1',
        ...(chain ? { chain: chain as never } : {}),
      });
    return { ...s, r, changed };
  };

  it('asks the index for word of just that item, for the rule’s author, and takes it back with the rule', async () => {
    const s = await connected();
    await s.at(1000);
    const pushes = () =>
      outside.asked.filter((a) => a.path.endsWith('/site-sources')).map((a) => a.body.sources);
    expect(pushes()).toEqual([[{ source: 'diagram-1', author: ANA }]]);
    await s.at(2000);
    expect(pushes()).toHaveLength(1);
    await s.send('DELETE', `/api/sites/${DOC}/automations/${s.r.id}`);
    await s.at(3000);
    expect(pushes().at(-1)).toEqual([]);
  });

  it('publishes once, five minutes after the last of several edits, reading that item alone as the author', async () => {
    const s = await connected();
    await s.changed();
    await s.at(2 * MINUTE);
    await s.changed();
    await s.at(6 * MINUTE);
    expect(s.builds()).toHaveLength(1);
    await s.at(7 * MINUTE + 1000);
    expect(s.builds()).toHaveLength(2);
    const asks = outside.asked.filter((a) => a.path.endsWith('/author-reads')).map((a) => a.body);
    expect(asks.every((a) => a.author === ANA)).toBe(true);
    expect(
      new Set(
        asks.filter((a) => a.ask !== 'site').map((a) => `${String(a.ask)}:${String(a.item)}`),
      ),
    ).toEqual(new Set(['grant:diagram-1']));
    expect(new Set(outside.grantsSent)).toEqual(new Set([GRANT]));
    expect((await s.status()).republished).toMatchObject({
      source: 'diagram-1',
      name: 'How We Bake',
      edits: 2,
    });
    expect(s.reasons()[0]!.steps[0]!.text).toBe('“How We Bake” changed, 2 edits');
  });

  it('never keeps, logs or publishes the grant', async () => {
    const s = await connected();
    await s.changed();
    await s.at(6 * MINUTE);
    expect(s.builds()).toHaveLength(2);
    const tables = s
      .rows("SELECT name FROM sqlite_master WHERE type = 'table'")
      .map((t) => String(t['name']));
    for (const table of tables)
      expect(JSON.stringify(s.rows(`SELECT * FROM "${table}"`)), table).not.toContain(GRANT);
    for (const [key, o] of s.objects)
      expect(new TextDecoder().decode(o.body), key).not.toContain(GRANT);
    for (const level of ['info', 'debug', 'warn', 'error'] as const)
      expect(JSON.stringify(vi.mocked(console[level]).mock.calls)).not.toContain(GRANT);
  });

  it('publishes at most once in ten minutes, and what came meanwhile after that', async () => {
    const s = await connected();
    await s.changed();
    await s.at(5 * MINUTE + 1000);
    expect(s.builds()).toHaveLength(2);
    outside.svg = '<svg width="40" height="20">two</svg>';
    await s.changed();
    await s.at(11 * MINUTE);
    expect(s.builds()).toHaveLength(2);
    await s.at(15 * MINUTE + 2000);
    expect(s.builds()).toHaveLength(3);
    // The run put off left nothing behind.
    expect(s.reasons()).toHaveLength(2);
  });

  it('says nothing is new when the edit changed nothing the site shows', async () => {
    const s = await connected();
    await s.changed();
    await s.at(6 * MINUTE);
    await s.changed();
    await s.at(30 * MINUTE);
    expect(s.builds()).toHaveLength(2);
    expect(s.reasons().at(-1)!.reason).toBe('Nothing new to publish');
  });

  it('is stopped, with the live site as it was, by an item the author can’t read', async () => {
    const s = await connected();
    const live = await s.live();
    outside.grant = 404;
    await s.changed();
    await s.at(6 * MINUTE);
    expect(await s.live()).toBe(live);
    expect((await s.status()).stopped![0]!.problems[0]!.message).toContain(
      'couldn’t read How We Bake',
    );
    // It tries again at the next change, and what it reads then goes live.
    outside.grant = 200;
    await s.changed();
    await s.at(12 * MINUTE);
    expect(s.builds()).toHaveLength(2);
  });

  it('is not started again by a page its own chain wrote', async () => {
    const s = await connected();
    await s.changed({ id: 'c', hops: 1, rules: [`livesites:${DOC}:${s.r.id}`] });
    await s.at(6 * MINUTE);
    expect(s.builds()).toHaveLength(1);
    expect(s.reasons()[0]).toMatchObject({
      result: 'skipped',
      reason: 'Skipped: would loop back to this rule',
    });
  });

  it('drops word of something it shows no more', async () => {
    const s = await connected();
    s.edit((site) => void site.sections.pop());
    await s.changed();
    expect(s.rows('SELECT * FROM automation_settles')).toEqual([]);
  });
});

describe('Show or Hide a Section', () => {
  it('goes up on its day and comes down on its last, publishing both times, and is nobody’s edit', async () => {
    const s = await started();
    await s.go();
    const { id } = s.siteNow().sections[2]!;
    s.edit((site) => void (site.sections[2]!.root.props.hidden = true));
    await s.publish('POST');
    await rule(s.w, {
      name: 'Offer',
      trigger: {
        kind: 'on_date',
        on: '2027-01-15',
        at: '17:00',
        until: { on: '2027-01-16', at: '09:00' },
      },
      steps: [
        { kind: 'show_section', section: id, show: true, name: 'Offer', except: ['phone'] },
        PUBLISH,
      ],
    });
    await rule(s.w, {
      name: 'Edits',
      trigger: { kind: 'edited', minutes: 5 },
      steps: [{ kind: 'take_snapshot', name: 'E' }],
    });
    const hidden = () => {
      const { props, overrides } = s.siteNow().sections[2]!.root;
      return [props.hidden === true, overrides?.phone?.hidden === true];
    };
    await s.at(MINUTE);
    expect(hidden()).toEqual([false, true]);
    expect(s.builds()).toHaveLength(3);
    await s.at(16 * 60 * MINUTE + MINUTE);
    expect(hidden()[0]).toBe(true);
    expect(s.builds()).toHaveLength(4);
    expect(s.reasons().map((r) => r.steps[1]!.text)).toEqual(['Showed “Offer”', 'Hid “Offer”']);
  });

  it('fails for a section that is gone, and the list says what the rule needs', async () => {
    const s = await started();
    await s.go();
    await rule(s.w, {
      trigger: { kind: 'manual' },
      steps: [{ kind: 'show_section', section: 'gone', show: true }],
    });
    const { rules } = await (
      await s.send('GET', `/api/sites/${DOC}/automations`)
    ).json<{ rules: { id: string; trigger: { kind: string }; needs: string[] }[] }>();
    // Beside the rule its Contact form was given.
    const held = rules.find((r) => r.trigger.kind === 'manual')!;
    expect(held.needs).toEqual(['The section it changes is gone']);
    await s.send('POST', `/api/sites/${DOC}/automations/${held.id}/run`, {});
    expect(s.reasons()[0]).toMatchObject({
      result: 'failed',
      reason: 'The section it changes is gone',
    });
  });
});

describe('Changes Waiting', () => {
  it('starts once when changes have waited that long, and again only for the next stretch', async () => {
    const s = await started();
    await s.go();
    await rule(s.w, {
      name: 'Nag',
      trigger: { kind: 'changes_waiting', days: 2, at: '09:00' },
      steps: [{ kind: 'take_snapshot', name: 'Waiting: {{site.changes}}' }],
    });
    const day = 24 * 60 * MINUTE;
    const flush = async (ms: number) => {
      s.w.room.flushAt = FRIDAY + ms;
      await s.at(ms);
    };
    vi.setSystemTime(FRIDAY + MINUTE);
    s.retitle('Fresh Bread');
    await flush(2 * MINUTE);
    await s.at(day);
    expect(s.reasons()).toHaveLength(0);
    await s.at(3 * day);
    await s.at(4 * day);
    expect(s.reasons().map((r) => r.steps[1]!.text)).toEqual([
      expect.stringContaining('Waiting: Fresh Bread'),
    ]);
    await s.publish('POST');
    await s.at(8 * day);
    expect(s.reasons()).toHaveLength(1);
  });
});

describe('another app’s rule', () => {
  const call = (over: object = {}) => ({
    author: BEN,
    rule: { id: 'r1', name: 'Ship It', app: 'liveplanner' as const, item: 'plan1' },
    from: { title: 'Launch', url: 'https://liveplanner.app/project/p' },
    chain: { id: 'c', hops: 1, rules: ['liveplanner:plan1:r1'] },
    step: {
      kind: 'site_publish' as const,
      target: { app: 'livesites' as const, item: DOC, title: 'Harbour' },
    },
    ...over,
  });

  it('publishes with its author’s rights alone, named in the history, and says when nothing is new', async () => {
    const s = await started();
    await s.go();
    s.retitle('Fresh Bread');
    expect(await s.w.room.automationStep(DOC, call())).toEqual({
      ok: true,
      text: 'Published “Harbour”',
    });
    expect(s.builds()[1]).toMatchObject({
      by: BEN,
      by_name: 'Automation: Ship It',
      rule: 'liveplanner:plan1:r1',
    });
    expect(outside.asked.find((a) => a.body.ask === 'site')!.body.author).toBe(BEN);
    expect(await s.w.room.automationStep(DOC, call())).toEqual({
      ok: true,
      text: 'Left “Harbour” as it is: Nothing new to publish',
    });
    outside.author = 403;
    s.retitle('Fresher Bread');
    expect(await s.w.room.automationStep(DOC, call())).toMatchObject({
      ok: false,
      code: 'no_access',
    });
    expect(s.builds()).toHaveLength(2);
  });

  it('carries its chain into the site’s own rules, and is refused any other step', async () => {
    const s = await started();
    await s.go();
    await rule(s.w, {
      name: 'Tell',
      trigger: { kind: 'site_published' },
      steps: [{ kind: 'take_snapshot', name: 'S' }],
    });
    s.retitle('Fresh Bread');
    await s.w.room.automationStep(DOC, call());
    expect(s.queued()[0]).toMatchObject({
      kind: 'site_published',
      role: 'automation',
      cross: { hops: 1, rules: ['liveplanner:plan1:r1'] },
    });
    expect(
      await s.w.room.automationStep(
        DOC,
        call({
          step: {
            kind: 'doc_tab',
            target: { app: 'livedocuments', item: DOC, title: '' },
            docTemplate: 't',
            name: 'n',
          },
        }) as never,
      ),
    ).toMatchObject({ code: 'invalid' });
  });
});

// What a rule adds to a site's day (blueprint automations.md "Cost"): a site with none asks the index for nothing and
// its alarm reads nothing, and one with a rule and nothing new builds nothing.
describe('its cost', () => {
  it('is nothing for a site with no rule: a save and an alarm ask the index for no source', async () => {
    const s = await started();
    await s.go();
    s.edit((site) => void site.sections.push(diagram(site.pages[0]!.id) as never));
    outside.asked = [];
    outside.grantsSent = [];
    for (let i = 0; i < 20; i += 1) s.retitle(`Title ${i}`);
    const cpu = await cpuMsOfAsync(() => s.at(MINUTE));
    expect(outside.asked.filter((a) => /site-sources|author-reads/.test(a.path))).toEqual([]);
    expect(outside.grantsSent).toEqual([]);
    expect(cpu).toBeLessThan(cpuBudgetMs(100));
  });

  it('reads each source once and builds nothing for ten rules at one moment with nothing new', async () => {
    const s = await started();
    await s.go();
    s.edit((site) => void site.sections.push(diagram(site.pages[0]!.id) as never));
    for (let i = 0; i < 10; i += 1) await rule(s.w, { name: `Friday ${i}` });
    // This Friday's first takes the source live; next Friday's have nothing.
    await s.at(MINUTE);
    expect(s.builds()).toHaveLength(2);
    outside.asked = [];
    const next = 7 * 24 * 60 * MINUTE + MINUTE;
    const cpu = await cpuMsOfAsync(() => s.at(next));
    // The runs oldest first: this week's ten after last week's.
    expect(
      s
        .reasons()
        .slice(10)
        .map((r) => r.reason),
    ).toEqual(Array.from({ length: 10 }, () => 'Nothing new to publish'));
    expect(s.builds()).toHaveLength(2);
    // One grant for the source, a run, and nothing else asked of the index.
    expect(outside.asked.filter((a) => a.path.endsWith('/author-reads'))).toHaveLength(10);
    expect(cpu).toBeLessThan(cpuBudgetMs(300));
  });
});
