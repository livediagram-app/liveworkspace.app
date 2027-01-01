import { describe, expect, it } from 'vitest';
import { bakerySite } from '@livesites/site-build/testing';
import { connectedReader, fixtureReader } from '@liveworkspace/connected-content';
import { setFavicon, setPageSocialPicture, type Site } from '@livesites/design/site';
import { sqliteD1 } from '../test-sqlite-d1';
import { KEEP_BUILDS } from './constants';
import { ensurePublishSchema } from './publish-schema';
import { PublishFailure, publishSite, rollBack, type PublishContext } from './publish-service';
import { publishStatus } from './publish-status';
import { fontsFetch, memoryBucket, pngHeader, testRegistry } from './testing';

const CAN = { publish: true, manage: true, signedIn: true };

function setUp(site: Site = bakerySite()) {
  let t = 1_800_000_000_000;
  const now = () => t;
  const { env, sql } = sqliteD1();
  sql.exec(
    `INSERT INTO site (id, saved_at, created_at, name, owner_id) VALUES ('site-1', 1, 1, 'Bakery', 'user_o')`,
  );
  const writeSite = (s: Site) => {
    sql.prepare('DELETE FROM site_tabs').run();
    sql.prepare('DELETE FROM tabs').run();
    sql
      .prepare('INSERT INTO tabs (id, name, data, updated_at) VALUES (?, ?, ?, 1)')
      .run('t1', 'Site', JSON.stringify({ id: 't1', name: 'Site', elements: [], site: s }));
    sql
      .prepare(
        "INSERT INTO site_tabs (site_id, tab_id, order_index, added_at) VALUES ('site-1', 't1', 0, 1)",
      )
      .run();
  };
  writeSite(site);
  const { bucket, objects } = memoryBucket();
  const registry = testRegistry(now);
  const pictures = {
    media: async (id: string) =>
      id === 'img-hero'
        ? { owner: 'user_o', bytes: pngHeader(2400, 1600) }
        : id === 'img-card'
          ? { owner: 'user_o', bytes: pngHeader(900, 900) }
          : null,
    owners: new Set(['user_o']),
    placed: new Set<string>(),
  };
  const pc: PublishContext = {
    db: env.SITE_DB,
    bucket,
    registry: registry.api,
    siteId: 'site-1',
    sitesDomain: 'livesites.app',
    appOrigin: 'https://www.livesites.app',
    owner: 'user_o',
    pro: null,
    now,
    fetch: fontsFetch().fetch,
    pictures,
    ownOrigins: ['https://www.livesites.app'],
  };
  return {
    pc,
    objects,
    registry,
    writeSite,
    advance: (ms: number) => (t += ms),
    status: () =>
      publishStatus(pc, { can: CAN, customDomainsAvailable: false, siteName: 'Bakery' }),
  };
}

describe('publishing a site', () => {
  it('builds, uploads and goes live at the claimed address, step by step', async () => {
    const { pc, objects, registry, status } = setUp();
    const before = await status();
    expect(before).toMatchObject({
      state: 'never',
      address: null,
      changes: null,
      suggestion: 'harbour-and-hearth',
    });
    const steps: string[] = [];
    const done = await publishSite(
      pc,
      { name: 'harbour-and-hearth', by: 'user_o', byName: 'Ada' },
      (e) => {
        if (e.type === 'step') steps.push(e.step);
      },
    );
    // Each step as it starts, then again with what it came to.
    expect([...new Set(steps)]).toEqual([
      'snapshot',
      'pictures',
      'build',
      'check',
      'upload',
      'live',
    ]);
    expect(steps.filter((s) => s === 'build')).toHaveLength(2);
    const keys = [...objects.keys()];
    expect(keys).toContain(`sites/site-1/${done.buildId}/index.html`);
    expect(keys).toContain(`sites/site-1/${done.buildId}/menu/index.html`);
    expect(keys.filter((k) => k.startsWith('sites/site-1/media/'))).toHaveLength(2);
    expect(keys.filter((k) => k.startsWith('fonts/')).length).toBeGreaterThan(0);
    const home = objects.get(`sites/site-1/${done.buildId}/index.html`)!;
    expect(home.httpMetadata?.contentType).toBe('text/html; charset=utf-8');
    expect(home.customMetadata?.hash).toMatch(/^[0-9a-f]{10}$/);
    const html = new TextDecoder().decode(home.body);
    // The free address is a path on the app's host, and the build's origin names it.
    expect(html).toContain(
      '<link rel="canonical" href="https://www.livesites.app/live/harbour-and-hearth/">',
    );
    const sitemap = new TextDecoder().decode(
      objects.get(`sites/site-1/${done.buildId}/sitemap.xml`)!.body,
    );
    expect(sitemap).toContain('<loc>https://www.livesites.app/live/harbour-and-hearth/menu</loc>');
    expect(html).not.toContain('/api/images/');
    expect(registry.kv.read('site:site-1')).toMatchObject({ state: 'live', buildId: done.buildId });
    const after = await status();
    expect(after).toMatchObject({
      state: 'live',
      address: {
        name: 'harbour-and-hearth',
        host: 'harbour-and-hearth.livesites.app',
        freeUrl: 'https://www.livesites.app/live/harbour-and-hearth/',
        url: 'https://www.livesites.app/live/harbour-and-hearth/',
      },
      freeAddressBase: 'https://www.livesites.app/live/',
      changes: 0,
      skipped: ['/journal/[slug]'],
      badge: { shown: true, canHide: true },
    });
    expect(after.liveBuild).toMatchObject({
      id: done.buildId,
      by: 'Ada',
      kind: 'publish',
      pages: 3,
      kept: true,
    });
    expect(after.liveBuild!.speed[0]).toMatchObject({ route: '/', imageCount: 4 });
  });

  it('builds "Built with livesites" for a Free owner whatever the setting says, and leaves it off for Pro', async () => {
    const homeOf = async (pro: boolean) => {
      const { pc, objects, registry } = setUp();
      const first = await publishSite(
        pc,
        { name: 'harbour-and-hearth', by: 'user_o', byName: 'Ada' },
        () => {},
      );
      // The setting says hide, as only a Pro owner's switch may; a Free owner's site still builds with the line.
      await registry.api.setBadge('site-1', false);
      const owner: PublishContext = { ...pc, pro };
      const done = await publishSite(owner, { by: 'user_o', byName: 'Ada' }, () => {});
      expect(done.buildId).not.toBe(first.buildId);
      const status = await publishStatus(owner, {
        can: CAN,
        customDomainsAvailable: false,
        siteName: 'Bakery',
      });
      const html = new TextDecoder().decode(
        objects.get(`sites/site-1/${done.buildId}/index.html`)!.body,
      );
      return { html, badge: status.badge };
    };
    const free = await homeOf(false);
    expect(free.html).toContain(
      '<a class="ls-bw" href="https://www.livesites.app/" rel="noopener">Built with',
    );
    expect(free.badge).toEqual({ shown: true, canHide: false });
    const pro = await homeOf(true);
    expect(pro.html).not.toContain('ls-badge');
    expect(pro.badge).toEqual({ shown: false, canHide: true });
  });

  it('counts the changes since the live build', async () => {
    const { pc, writeSite, status } = setUp();
    await publishSite(pc, { name: 'bakery-two', by: 'user_o', byName: null }, () => {});
    const site = bakerySite();
    site.theme.palette.accent = '#0e7490';
    site.sections.find((s) => s.id === 'menu1')!.root.children![1]!.props.text = 'Rye only.';
    writeSite(site);
    expect((await status()).changes).toBe(2);
  });

  it('counts a new favicon and a page’s own picture as a change each, and puts both live', async () => {
    const s = setUp();
    await publishSite(s.pc, { name: 'harbour', by: 'user_o', byName: null }, () => {});
    // Pictures only the settings name: nothing on a page draws either.
    let site = setFavicon(bakerySite(), '/api/images/img-icon?d=site-1');
    site = setPageSocialPicture(site, 'menu', '/api/images/img-own?d=site-1');
    s.writeSite(site);
    expect((await s.status()).changes).toBe(2);
    const media = s.pc.pictures.media;
    s.pc.pictures.media = async (id) =>
      id === 'img-icon' || id === 'img-own'
        ? { owner: 'user_o', bytes: pngHeader(id === 'img-icon' ? 512 : 1200, 512) }
        : media(id);
    s.advance(60_000);
    const { warnings, buildId } = await publishSite(s.pc, { by: 'user_o', byName: null }, () => {});
    expect(warnings).toEqual([]);
    expect((await s.status()).changes).toBe(0);
    const menu = new TextDecoder().decode(
      s.objects.get(`sites/site-1/${buildId}/menu/index.html`)!.body,
    );
    const icon = /<link rel="icon" href="\/_media\/([0-9a-f]{64})\/icon"/.exec(menu)![1];
    const card =
      /og:image" content="https:\/\/www\.livesites\.app\/live\/harbour\/_media\/([0-9a-f]{64})\/card"/.exec(
        menu,
      )![1];
    expect(icon).not.toBe(card);
    for (const sha of [icon, card]) expect(s.objects.has(`sites/site-1/media/${sha}`)).toBe(true);
  });

  it('stops on a blocking check and leaves the live site as it was', async () => {
    const { pc, writeSite, registry, objects } = setUp();
    const first = await publishSite(pc, { name: 'checked', by: 'user_o', byName: null }, () => {});
    const site = bakerySite();
    site.sections
      .find((s) => s.id === 'visit1')!
      .root.children!.push({
        id: 'pw',
        type: 'field',
        props: { text: 'Password', fieldKind: 'text' },
      });
    writeSite(site);
    const err = await publishSite(pc, { by: 'user_o', byName: null }, () => {}).catch(
      (e: unknown) => e,
    );
    expect(err).toBeInstanceOf(PublishFailure);
    expect(err).toMatchObject({ error: 'checks_failed', status: 422 });
    expect((err as PublishFailure).extra.problems?.[0]).toMatchObject({
      code: 'form_password',
      nodeId: 'pw',
    });
    expect(registry.kv.read('site:site-1')).toMatchObject({ buildId: first.buildId });
    // Nothing of the refused build was uploaded.
    expect(
      [...objects.keys()].filter(
        (k) => k.match(/^sites\/site-1\/b_/) && !k.includes(first.buildId),
      ),
    ).toEqual([]);
  });

  it("refuses a picture that isn't the owner's", async () => {
    const { pc } = setUp();
    pc.pictures.owners = new Set(['someone_else']);
    const err = await publishSite(
      pc,
      { name: 'not-mine', by: 'user_o', byName: null },
      () => {},
    ).catch((e: unknown) => e);
    expect(err).toMatchObject({ error: 'checks_failed' });
    expect((err as PublishFailure).extra.problems!.map((p) => p.code)).toContain('picture_missing');
  });

  it('needs a free name to go live first, and refuses one that is taken', async () => {
    const { pc, registry } = setUp();
    await expect(publishSite(pc, { by: 'u', byName: null }, () => {})).rejects.toMatchObject({
      error: 'name_invalid',
    });
    await registry.core.goLive({ siteId: 'other', owner: 'x', buildId: 'b', name: 'taken-name' });
    await expect(
      publishSite(pc, { name: 'taken-name', by: 'u', byName: null }, () => {}),
    ).rejects.toMatchObject({
      error: 'name_taken',
      status: 409,
    });
  });

  it('rolls back to a kept build instantly and records it', async () => {
    const { pc, registry, advance, status } = setUp();
    const a = await publishSite(pc, { name: 'roller', by: 'user_o', byName: 'Ada' }, () => {});
    advance(1000);
    const b = await publishSite(pc, { by: 'user_o', byName: 'Ada' }, () => {});
    expect(registry.kv.read('site:site-1')).toMatchObject({ buildId: b.buildId });
    advance(1000);
    await rollBack(pc, { buildId: a.buildId, by: 'user_o', byName: 'Ada' });
    expect(registry.kv.read('site:site-1')).toMatchObject({ buildId: a.buildId });
    const s = await status();
    expect(s.history.map((h) => h.kind)).toEqual(['rollback', 'publish', 'publish']);
    expect(s.history[0]).toMatchObject({ ofBuild: a.buildId });
    expect(s.liveBuild?.id).toBe(a.buildId);
    await expect(
      rollBack(pc, { buildId: 'b_nothing', by: 'u', byName: null }),
    ).rejects.toMatchObject({ error: 'not_found' });
  });

  it("never rolls a Free owner back to a build that hides the line (Pro's)", async () => {
    const { pc, registry, advance } = setUp();
    const pro: PublishContext = { ...pc, pro: true };
    await publishSite(pro, { name: 'downgraded', by: 'user_o', byName: 'Ada' }, () => {});
    await registry.api.setBadge('site-1', false);
    advance(1000);
    const hidden = await publishSite(pro, { by: 'user_o', byName: 'Ada' }, () => {});
    advance(1000);
    const free: PublishContext = { ...pc, pro: false };
    await publishSite(free, { by: 'user_o', byName: 'Ada' }, () => {});
    advance(1000);
    await expect(
      rollBack(free, { buildId: hidden.buildId, by: 'user_o', byName: 'Ada' }),
    ).rejects.toMatchObject({ error: 'custom_domain_needs_pro', status: 403 });
    await rollBack(pro, { buildId: hidden.buildId, by: 'user_o', byName: 'Ada' });
    expect(registry.kv.read('site:site-1')).toMatchObject({ buildId: hidden.buildId });
  });

  it(`keeps the files of the newest ${KEEP_BUILDS} builds only`, async () => {
    const { pc, objects, advance, status } = setUp();
    const ids: string[] = [];
    for (let i = 0; i < KEEP_BUILDS + 2; i++) {
      advance(1000);
      ids.push((await publishSite(pc, { name: 'many', by: 'u', byName: null }, () => {})).buildId);
    }
    const builds = new Set<string>();
    for (const k of objects.keys()) {
      const id = /^sites\/site-1\/(b_[a-z2-7]+)\//.exec(k)?.[1];
      if (id) builds.add(id);
    }
    expect(builds.size).toBe(KEEP_BUILDS);
    expect([...builds]).not.toContain(ids[0]);
    const s = await status();
    expect(s.history.filter((h) => !h.kept).map((h) => h.id)).toEqual([ids[1], ids[0]]);
  });

  it('refuses past 60 publishes an hour, saying when to come back', async () => {
    const { pc } = setUp();
    await ensurePublishSchema(pc.db);
    for (let i = 0; i < 60; i++)
      await pc.db
        .prepare(
          "INSERT INTO publish_builds (id, at, by, kind, pages, bytes, manifest, kept) VALUES (?, ?, 'u', 'publish', 1, 1, '{}', 0)",
        )
        .bind(`b_${i}`, pc.now() - 60_000)
        .run();
    await expect(
      publishSite(pc, { name: 'busy', by: 'u', byName: null }, () => {}),
    ).rejects.toMatchObject({
      error: 'publish_limited',
      status: 429,
      extra: { retryAfter: 3540 },
    });
  });

  it('refuses a taken-down site', async () => {
    const { pc, registry } = setUp();
    await publishSite(pc, { name: 'gone-bad', by: 'u', byName: null }, () => {});
    await registry.core.moderate('site-1', 'take-down', 'phishing', 'moderator');
    await expect(publishSite(pc, { by: 'u', byName: null }, () => {})).rejects.toMatchObject({
      error: 'taken_down',
      status: 403,
    });
  });
});

describe('publishing connected content', () => {
  const withJournal = (): Site => {
    const site = bakerySite();
    return {
      ...site,
      pages: [...site.pages, { id: 'news', route: '/news', title: 'News' }],
      sections: [
        ...site.sections,
        {
          id: 'sn',
          pageId: 'news',
          kind: 'articles',
          root: { id: 'rn', type: 'section', props: {}, children: [] },
          source: {
            kind: 'articles',
            app: 'livedocuments',
            itemId: 'folder_journal',
            name: 'Journal',
            folder: true,
            show: 'grid',
            count: 0,
            postPageId: 'journal',
          },
        },
      ],
    };
  };

  it('reads each source as the person publishing and builds its posts, pictures and all', async () => {
    const { pc, objects, status } = setUp(withJournal());
    pc.connected = fixtureReader();
    // The articles' pictures are their author's, not the site owner's: the read proved the publisher may show them.
    const fetched: string[] = [];
    const own = pc.pictures.media;
    pc.pictures = {
      ...pc.pictures,
      media: async (id) => {
        if (!id.startsWith('fx_')) return own(id);
        fetched.push(id);
        return { owner: 'user_author', bytes: pngHeader(1600, 1068) };
      },
    };
    const steps: string[] = [];
    const done = await publishSite(
      pc,
      { name: 'journal-site', by: 'user_o', byName: null },
      (e) => {
        if (e.type === 'step') steps.push(e.detail);
      },
    );
    expect(steps).toContain('Saved site and 1 connected source read');
    const keys = [...objects.keys()].filter((k) => k.includes(done.buildId));
    expect(keys.some((k) => k.endsWith('/journal/meet-the-new-oven/index.html'))).toBe(true);
    expect(keys.some((k) => k.endsWith('/journal/feed.xml'))).toBe(true);
    expect(fetched.sort()).toEqual([
      'fx_baker',
      'fx_buns',
      'fx_oven_door',
      'fx_oven_loaves',
      'fx_rye',
    ]);
    const post = keys.find((k) =>
      k.endsWith('/journal/what-we-are-baking-this-winter/index.html'),
    )!;
    const html = new TextDecoder().decode(objects.get(post)!.body);
    expect(html).toContain('alt="A tray of six cardamom buns"');
    expect(html).not.toContain('/api/images/');
    const after = await status();
    expect(Object.keys(after.connected ?? {})).toEqual(['sn']);
  });

  it('stops with the section and the reason when a source can not be read, and nothing goes live', async () => {
    const { pc, registry } = setUp(withJournal());
    pc.connected = fixtureReader({ failing: true });
    const err = await publishSite(
      pc,
      { name: 'journal-site', by: 'user_o', byName: null },
      () => {},
    ).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(PublishFailure);
    const failure = err as PublishFailure;
    expect(failure.error).toBe('checks_failed');
    expect(failure.extra.problems?.[0]).toMatchObject({
      code: 'connected_unreadable',
      route: '/news',
      blocking: true,
    });
    expect(failure.message).toMatch(/^The Articles section on \/news couldn’t read Journal\./);
    expect(await registry.api.site('site-1')).toBeNull();
  });

  it('asks a publisher with no reader to sign in', async () => {
    const { pc } = setUp(withJournal());
    const err = (await publishSite(
      pc,
      { name: 'journal-site', by: 'user_o', byName: null },
      () => {},
    ).catch((e: unknown) => e)) as PublishFailure;
    expect(err.message).toContain('Sign in to publish connected content.');
  });
});

// A Cards section's publish, the plan answered by the apps as the publisher's grant lets it be (connected-content.md
// "Publishing"): their access is asked for again each time, and only the mapped columns reach what is stored.
describe('publishing a sheet as cards', () => {
  const withTeam = (): Site => {
    const site = bakerySite();
    return {
      ...site,
      pages: [...site.pages, { id: 'team', route: '/team', title: 'Team' }],
      sections: [
        ...site.sections,
        {
          id: 'st',
          pageId: 'team',
          kind: 'cards',
          root: { id: 'rt', type: 'section', props: {}, children: [] },
          source: {
            kind: 'cards',
            app: 'liveplanner',
            itemId: 'plan1',
            name: 'People',
            sheet: 'sheet1',
            sort: 'board',
            count: 0,
            slots: {
              title: 'c-name',
              subtitle: 'c-role',
              price: '',
              badge: '',
              body: '',
              link: '',
            },
            show: 'list',
          },
        },
      ],
    };
  };
  type State = { grant: number; plan: number; trashed?: boolean; name: string; gone?: boolean };
  const planReader = (state: State, asked: string[]) =>
    connectedReader({
      index: async (path) => {
        asked.push(path);
        return new Response(
          JSON.stringify(
            state.grant === 200
              ? {
                  grant: 'g',
                  expiresAt: 4_000_000_000,
                  role: 'view',
                  ...(state.trashed ? { trashed: true } : {}),
                }
              : { error: 'no' },
          ),
          { status: state.grant },
        );
      },
      app: async (_app, path) => {
        asked.push(path);
        const columns = [
          { id: 'c-name', label: 'Name', kind: 'text' },
          ...(state.gone ? [] : [{ id: 'c-role', label: state.name, kind: 'text' }]),
          { id: 'c-pay', label: 'Salary Band', kind: 'text' },
        ];
        const values = { 'c-name': 'Ada', 'c-role': 'Head Baker', 'c-pay': 'Band Seven' };
        return new Response(
          JSON.stringify(
            path.includes('/sheet-columns')
              ? { sheets: [{ id: 'sheet1', name: 'People', columns }] }
              : { rows: [{ id: 'r1', values }], total: 1 },
          ),
          { status: state.plan },
        );
      },
    });
  const go = (pc: ReturnType<typeof setUp>['pc']) =>
    publishSite(pc, { name: 'team-site', by: 'user_o', byName: null }, () => {});

  it('stores only the mapped columns, in no file of the build, for a Viewer of the plan too', async () => {
    const { pc, objects } = setUp(withTeam());
    const asked: string[] = [];
    pc.connected = planReader({ grant: 200, plan: 200, name: 'Role' }, asked);
    const done = await go(pc);
    // The copy the build keeps for timed changes is never served, and holds what the site's own section says.
    const files = [...objects.entries()].filter(([k]) => k.includes(done.buildId));
    const kept = files.find(([k]) => k.endsWith('/_host/published.json'))!;
    const held = new TextDecoder().decode(kept[1].body);
    for (const secret of ['Band Seven', 'Salary Band', 'c-pay']) expect(held).not.toContain(secret);
    const text = files
      .filter((f) => f !== kept)
      .map(([, o]) => (typeof o.body === 'string' ? o.body : new TextDecoder().decode(o.body)))
      .join('\n');
    expect(text).toContain('Head Baker');
    for (const secret of ['Band Seven', 'Salary Band', 'c-pay', 'sheet1'])
      expect(text).not.toContain(secret);
    // The pay column was never asked for either.
    expect(asked.find((p) => p.includes('/sheet-rows'))).toContain('cols=c-name%2Cc-role');
  });

  it('checks access again at every publish: lost, in the Trash or deleted, nothing new goes live', async () => {
    const { pc, registry } = setUp(withTeam());
    const state: State = { grant: 200, plan: 200, name: 'Role' };
    const read = () => (pc.connected = planReader(state, []));
    read();
    const first = await go(pc);
    for (const [change, words] of [
      [{ grant: 403 }, 'You can’t open this plan.'],
      [{ trashed: true }, 'This plan is in the Trash.'],
      [{ grant: 200, plan: 404 }, 'This sheet isn’t there any more.'],
    ] as const) {
      Object.assign(state, { grant: 200, plan: 200, trashed: false }, change);
      read();
      const err = (await go(pc).catch((e: unknown) => e)) as PublishFailure;
      expect(err).toBeInstanceOf(PublishFailure);
      expect(err.message).toBe(
        `The Cards section on /team couldn’t read People. ${words} Open it, or disconnect the section.`,
      );
      expect((await registry.api.site('site-1'))?.buildId).toBe(first.buildId);
    }
  });

  it('keeps a renamed column, and leaves a deleted one empty with a warning', async () => {
    const { pc } = setUp(withTeam());
    pc.connected = planReader({ grant: 200, plan: 200, name: 'What They Do' }, []);
    expect((await go(pc)).warnings.map((w) => w.code)).not.toContain('connected_field_missing');
    pc.connected = planReader({ grant: 200, plan: 200, name: 'Role', gone: true }, []);
    expect((await go(pc)).warnings).toContainEqual(
      expect.objectContaining({ code: 'connected_field_missing', route: '/team' }),
    );
  });
});
