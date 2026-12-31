// Tests only: a site whose connected content is read as people who can open different things, in its real room, saved
// through its own routes by whoever saves. The index and the source apps are answered here: who edits the site, what
// each person can open, and what each item says.
import { afterEach, beforeEach, expect, vi } from 'vitest';
import { bakerySite } from '@livesites/site-build/testing';
import type { SectionSource, Site, SiteNode } from '@livesites/design/site';
import type { PublishStatus } from '@livesites/api-schema/publish';
import { reactionPersonFor } from '@liveworkspace/api-kit/collab-key';
import { testSocket } from '@liveworkspace/automations/testing/room-world';
import type { Env } from '../types';
import {
  ANA,
  BEN,
  DOC,
  identityOf,
  roomWorld,
  type Who,
} from '../site-room/automations/test-automation-world';
import { fontsFetch, memoryBucket, memoryKv, testRegistry } from './testing';

export const FRIDAY = Date.parse('2027-01-15T16:59:00Z');
export const MINUTE = 60_000;
export const WEEK = 7 * 24 * 60 * MINUTE;
export const NAME = 'Acme Takeover';

// The index and the apps, as the room reaches them: who edits the site, what each person can open (an item, or one tab
// of it as `item/tab`), what each item says, and who asked for what.
export type Outside = {
  editors: Set<string>;
  // An item, or one tab of it as `item/tab`.
  opens: Record<string, string[]>;
  says: Record<string, string>;
  folder: string[];
  // A person the index answers with this status, whatever they ask.
  down: Record<string, number>;
  // Every grant made, as `person:item`.
  grants: string[];
};
export const outside = {} as Outside;
const fonts = fontsFetch();

const article = (text: string) => ({
  tab: {
    pages: [{ id: 'p', kind: 'article', flow: 'f' }],
    elements: [],
    articles: { f: { blocks: [{ id: 'b', type: 'paragraph', runs: [{ text }] }] } },
  },
});

const row = (id: string) => ({
  id,
  app: 'livedocuments',
  title: id,
  ownerId: ANA,
  folderId: 'fold',
  createdAt: 1,
  updatedAt: 2,
  summary: { pageKind: 'article' },
});

function answer(url: URL, body: Record<string, unknown>, grant: string): Response | null {
  const { editors, opens, says, folder, down, grants } = outside;
  const can = (who: string, item: string) =>
    (opens[who] ?? []).some((o) => o.split('/')[0] === item);
  if (url.hostname === 'index.test') {
    // A person's own press, with their own token.
    const own = /^\/api\/index\/items\/([^/]+)\/grant$/.exec(url.pathname)?.[1];
    if (own) return Response.json({ grant: `${ANA}:${own}`, expiresAt: Date.now() + 600_000 });
    if (url.pathname === '/api/index/items') return Response.json({ items: folder.map(row) });
    if (!url.pathname.endsWith('/author-reads')) return Response.json({});
    const who = String(body.author);
    const status = down[who];
    if (status) return Response.json({ error: 'down' }, { status });
    if (!editors.has(who)) return Response.json({ error: 'author_no_access' }, { status: 403 });
    if (body.ask === 'site') return Response.json({ ok: true });
    if (body.ask === 'folder')
      return Response.json({ items: folder.filter((id) => can(who, id)).map(row) });
    if (body.ask === 'lookup')
      return Response.json({
        items: (body.items as string[]).filter((id) => can(who, id)).map(row),
      });
    const item = String(body.item);
    if (!can(who, item)) return Response.json({ error: 'not_found' }, { status: 404 });
    grants.push(`${who}:${item}`);
    return Response.json({ grant: `${who}:${item}`, expiresAt: Date.now() + 600_000 });
  }
  if (url.hostname !== 'app.test') return null;
  const [who, item] = grant.split(':') as [string, string];
  const mine = opens[who] ?? [];
  const tab = /\/tabs\/([^/]+)/.exec(url.pathname)?.[1];
  if (!tab) return Response.json({ tabs: ['t', 'u'].map((id) => ({ id, name: id, kind: null })) });
  if (!mine.includes(item) && !mine.includes(`${item}/${tab}`))
    return Response.json({}, { status: 404 });
  const text = says[`${item}/${tab}`] ?? says[item] ?? 'nothing';
  return url.pathname.endsWith('/render.svg')
    ? new Response(`<svg width="40" height="20">${text}</svg>`)
    : Response.json(article(text));
}

beforeEach(() => {
  vi.useFakeTimers({ now: FRIDAY, toFake: ['Date'] });
  Object.assign(outside, {
    editors: new Set([ANA, BEN]),
    opens: { [ANA]: ['secret', 'shared'], [BEN]: ['shared'] },
    says: { secret: 'the price is nine million', shared: 'open to both' },
    folder: [],
    down: {},
    grants: [],
  } satisfies Outside);
  for (const level of ['info', 'debug', 'warn', 'error'] as const)
    vi.spyOn(console, level).mockImplementation(() => undefined);
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const request = new Request(input instanceof Request ? input : String(input), init);
    const text = await request.clone().text();
    return (
      answer(
        new URL(request.url),
        text.startsWith('{') ? (JSON.parse(text) as Record<string, unknown>) : {},
        request.headers.get('X-Index-Grant') ?? '',
      ) ?? fonts.fetch(input, init)
    );
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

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
export const diagram = (itemId: string, tabs = ['t']): SectionSource => ({
  kind: 'diagram',
  app: 'livediagram',
  itemId,
  name: NAME,
  tabs,
  show: 'full',
});
export const journal: SectionSource = {
  kind: 'articles',
  app: 'livedocuments',
  itemId: 'fold',
  name: NAME,
  folder: true,
  show: 'latest',
  count: 3,
};

export async function world() {
  const registry = testRegistry(() => Date.now());
  const { bucket, objects } = memoryBucket();
  const sent: object[] = [];
  const w = roomWorld({
    SITES_BUCKET: bucket,
    SITES_KV: memoryKv().kv,
    SITE_REGISTRY: { idFromName: () => 'registry', get: () => registry.api },
    INDEX_ORIGIN: 'https://index.test',
    INDEX_KEY: 'k',
    LIVEDIAGRAM_API_ORIGIN: 'https://app.test',
    LIVEDOCUMENTS_API_ORIGIN: 'https://app.test',
    EMAIL: {
      send: async (m: object) => {
        sent.push(m);
        return { messageId: 'm' };
      },
    },
  } as unknown as Partial<Env>);
  await w.create([{ id: 't1', name: 'Site', elements: [], site: plainSite() }]);
  const stored = () => {
    const row = w.rows("SELECT data, rev FROM tabs WHERE id = 't1'")[0]!;
    return {
      rev: Number(row['rev']),
      site: (JSON.parse(String(row['data'])) as { site: Site }).site,
    };
  };
  // A whole save, as an editor or anything posing as one sends it.
  const save = async (fn: (site: Site) => void, who: Who = {}, more: object = {}) => {
    const { site, rev } = stored();
    fn(site);
    const res = await w.send(
      'PUT',
      `/api/sites/${DOC}/tabs/t1`,
      { id: 't1', name: 'Site', elements: [], site, rev, ...more },
      who,
    );
    expect(res.status, await res.clone().text()).toBe(200);
  };
  const connect = (source: SectionSource, who?: Who, id = 'c1', extra: object = {}) =>
    save((site) => {
      site.sections = site.sections.filter((s) => s.id !== id);
      site.sections.push({
        id,
        pageId: site.pages[0]!.id,
        kind: source.kind,
        root: { id: `${id}-root`, type: 'section', props: {}, children: [] },
        source: { ...source, ...extra },
      } as never);
    }, who);
  // A person's open editor, as the api admits it: the room knows them by their reaction person alone.
  const open = async (person: string | null) => {
    const ws = testSocket();
    w.room.acceptSession(
      ws as unknown as WebSocket,
      'edit',
      null,
      null,
      null,
      null,
      null,
      DOC,
      null,
      null,
      person ? await reactionPersonFor(person) : null,
    );
    w.frame(ws, { kind: 'hello', participant: { id: 'x', name: 'Someone', color: '#123456' } });
    return ws;
  };
  const at = async (ms: number, times = 3) => {
    vi.setSystemTime(FRIDAY + ms);
    for (let i = 0; i < times; i += 1) await w.alarm();
    await w.settled();
  };
  // Ana's own press, reading with her own token.
  const publish = async () => {
    const res = await w.room.route(
      DOC,
      new Request(`https://api.test/api/sites/${DOC}/publish`, {
        method: 'POST',
        body: JSON.stringify({ name: 'harbour-loaf' }),
      }),
      { ...identityOf(), bearer: 'ana-token' },
    );
    expect(res.status, await res.clone().text()).toBe(200);
  };
  const status = async () =>
    (await w.send('GET', `/api/sites/${DOC}/publish`)).json<PublishStatus>();
  const live = async () => (await registry.api.site(DOC))?.buildId ?? null;
  const pages = () => [...objects].map(([, o]) => new TextDecoder().decode(o.body)).join('\n');
  const people = () =>
    w
      .rows('SELECT source, person FROM source_people WHERE here = 1 ORDER BY source, person')
      .map((r) => [
        (JSON.parse(String(r['source'])) as { itemId: string }).itemId,
        String(r['person']),
      ]);
  // Everything a rule says or keeps of a run: the panel, the mail, its runs and events, and the logs.
  const said = async () =>
    JSON.stringify([
      await status(),
      sent,
      w.runs(),
      w.queued(),
      w.rows('SELECT * FROM publish_meta'),
      (['info', 'debug', 'warn', 'error'] as const).map((l) => vi.mocked(console[l]).mock.calls),
    ]);
  await publish();
  return {
    ...w,
    open,
    objects,
    sent,
    stored,
    save,
    connect,
    at,
    publish,
    status,
    live,
    pages,
    people,
    said,
  };
}
export type World = Awaited<ReturnType<typeof world>>;
