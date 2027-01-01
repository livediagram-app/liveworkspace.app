// A published site in its real room with the clock in the test's hands, for the timed changes' tests: the index, the
// fonts and the site's mail answered in memory. Not a `.test.ts` file, so vitest doesn't collect it as a suite.
import { expect, vi } from 'vitest';
import { bakerySite } from '@livesites/site-build/testing';
import type { Site, SiteNode } from '@livesites/design/site';
import type { PublishStatus, TimedChange } from '@livesites/api-schema/publish';
import type { ItemRuleBody } from '@liveworkspace/automations/item';
import type { Env } from '../../types';
import { DOC, roomWorld, type Who } from '../../site-room/automations/test-automation-world';
import { fontsFetch, memoryBucket, memoryKv, testRegistry } from '../testing';

export const MINUTE = 60_000;
export const DAY = 86_400_000;
const fonts = fontsFetch();

/** The site with no pictures to fetch, its first text a part with an id a test can name. */
export function plainSite(): Site {
  const site = bakerySite();
  const strip = (n: SiteNode): SiteNode => ({
    ...n,
    children: n.children?.filter((c) => c.type !== 'image').map(strip),
  });
  site.sections = site.sections.map((s) => ({ ...s, root: strip(s.root) }));
  site.sections
    .find((s) => s.id === 'menu1')!
    .root.children!.push({
      id: 'hours',
      type: 'text',
      props: { text: 'Tuesday to Sunday' },
    });
  delete site.settings.socialImage;
  return site;
}

export type Outside = {
  author: number;
  mail: { to: string; subject: string }[];
  fail: string | null;
};

export async function timedWorld(
  outside: Outside,
  input: { extra?: Partial<Env>; site?: () => Site } = {},
) {
  vi.stubGlobal('fetch', async (req: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(String(req instanceof Request ? req.url : req));
    if (url.hostname !== 'index.test') return fonts.fetch(req, init);
    if (url.pathname.endsWith('/author-reads'))
      return outside.author === 200
        ? Response.json({ ok: true })
        : Response.json({ error: 'author_no_access' }, { status: outside.author });
    return Response.json({});
  });
  const registry = testRegistry(() => Date.now());
  const { bucket, objects } = memoryBucket();
  // An upload that fails while `fail` says why: what a publish meets when storage is down.
  const put = bucket.put.bind(bucket);
  (bucket as { put: unknown }).put = async (...args: Parameters<typeof put>) => {
    if (outside.fail && String(args[0]).endsWith('.html')) throw new Error(outside.fail);
    return put(...args);
  };
  const w = roomWorld({
    SITES_BUCKET: bucket,
    SITES_KV: memoryKv().kv,
    SITE_REGISTRY: { idFromName: () => 'registry', get: () => registry.api },
    INDEX_ORIGIN: 'https://index.test',
    INDEX_KEY: 'k',
    EMAIL: {
      send: async (m: { to: string; subject: string }) => {
        outside.mail.push({ to: m.to, subject: m.subject });
        return { messageId: 'm' };
      },
    },
    ...input.extra,
  } as unknown as Partial<Env>);
  await w.create([{ id: 't1', name: 'Site', elements: [], site: (input.site ?? plainSite)() }]);
  const publish = (method: string, path = '', body?: unknown, who?: Who) =>
    w.send(method, `/api/sites/${DOC}/publish${path}`, body, who);
  const status = async (who?: Who) =>
    (await publish('GET', '', undefined, who)).json<PublishStatus>();
  const card = async (): Promise<TimedChange | undefined> => (await status()).timed?.[0];
  const edit = (fn: (site: Site) => void) => {
    const row = w.rows("SELECT data FROM tabs WHERE id = 't1'")[0]!;
    const { site } = JSON.parse(String(row['data'])) as { site: Site };
    fn(site);
    w.db
      .prepare("UPDATE tabs SET data = ?, rev = rev + 1 WHERE id = 't1'")
      .run(JSON.stringify({ id: 't1', name: 'Site', elements: [], site }));
    w.db.prepare('UPDATE site SET saved_at = ?').run(Date.now());
  };
  /** The words of a part in the draft. */
  const words = (node: string, text: string) =>
    edit((s) => {
      const walk = (n: SiteNode): void => {
        if (n.id === node) n.props.text = text;
        n.children?.forEach(walk);
      };
      s.sections.forEach((x) => walk(x.root));
    });
  /** The room's alarm at a moment, and whatever its runs queued. */
  const at = async (iso: string | number, times = 3) => {
    vi.setSystemTime(typeof iso === 'number' ? iso : Date.parse(iso));
    for (let i = 0; i < times; i += 1) {
      await w.alarm();
      // The keeper's own look is a second after it was told.
      vi.setSystemTime(Date.now() + 1_100);
    }
    await w.settled();
  };
  const go = async (body: object = {}) => {
    const res = await publish('POST', '', { name: 'harbour-loaf', ...body });
    expect(res.status, await res.clone().text()).toBe(200);
  };
  const buildId = async () => (await registry.api.site(DOC))?.buildId ?? null;
  /** A page as visitors get it now. */
  const page = async (path = 'index.html'): Promise<string> =>
    new TextDecoder().decode(objects.get(`sites/${DOC}/${await buildId()}/${path}`)!.body);
  const builds = () =>
    w.rows('SELECT id, kind, by_name, rule, timed, kept FROM publish_builds ORDER BY at, rowid');
  const rule = (over: Partial<ItemRuleBody>, who?: Who) =>
    w.rule({ name: 'Closed for the Holidays', timeZone: 'Europe/London', ...over } as never, who);
  const save = async (id: string, body: object) => {
    const held = w.room.automations.store.get(id)!;
    const { name, trigger, conditions, steps, chain, timeZone } = held;
    const res = await w.send('PUT', `/api/sites/${DOC}/automations/${id}`, {
      ...{ name, trigger, conditions, steps, chain, timeZone },
      ...body,
    });
    expect(res.status, await res.clone().text()).toBe(200);
  };
  const turn = (id: string, enabled: boolean) =>
    w.send('POST', `/api/sites/${DOC}/automations/${id}/toggle`, { enabled });
  const runs = () =>
    w.runs() as { ruleName: string; result: string; reason?: string; steps: { text: string }[] }[];
  return {
    ...w,
    w,
    registry,
    objects,
    publish,
    status,
    card,
    edit,
    words,
    at,
    go,
    buildId,
    page,
    builds,
    rule,
    save,
    turn,
    runs,
  };
}

/** Closed for the Holidays, as its window writes it. */
export const closed = (over: object = {}) => ({
  trigger: {
    kind: 'on_date',
    on: '2026-12-17',
    at: '09:00',
    until: { on: '2027-01-02', at: '07:00' },
    ...over,
  },
  steps: [
    { kind: 'show_notice', words: 'We’re closed for Christmas.' },
    {
      kind: 'change_part',
      section: 'menu1',
      node: 'hours',
      name: 'Words · Tuesday to Sunday',
      text: 'Closed for Christmas',
    },
  ],
});
