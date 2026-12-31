import { describe, expect, it } from 'vitest';
import type { SiteChangesAnswer } from '@livesites/api-schema';
import { LAYOUT_KINDS, SITE_TEMPLATES, buildSiteFromTemplate } from '@livesites/templates/site';
import { VerbRefusal } from '../define';
import { contextOf, DOC_A, fakeApi, library, tabsOfA } from '../testing/fake-api';
import { siteChange, siteLayouts, siteOutline, sitePublish, siteStart } from './site-model';

// The site verbs and calls (docs/specs/024-agents/site-for-agents.md "The front doors").
const ONE = 'tab-one-0000';
const SITE = `/sites/${DOC_A}`;
const TAB = `${SITE}/tabs/${ONE}`;
const site = buildSiteFromTemplate(SITE_TEMPLATES.find((t) => t.id === 'bakery')!);
const ANSWER: SiteChangesAnswer = {
  tab: { id: ONE, rev: 5 },
  lines: ['+ page p9 /menu "Menu"'],
  pages: [{ place: 1, id: 'p1', route: '/', title: 'Home', sections: 4, home: true }],
  checks: [],
};
const STATUS = {
  state: 'live',
  address: { url: 'https://www.livesites.app/live/harbour/' },
  changes: 1,
  can: { publish: true, manage: true, signedIn: true },
};
const refusal = (run: Promise<unknown>) => run.catch((e: unknown) => e);

function setUp(input = '', extra: Record<string, unknown> = {}) {
  const sent: { path: string; body: unknown }[] = [];
  const record = (path: string, answer: unknown) => async (r: Request) => {
    const text = await r.clone().text();
    sent.push({ path, body: text ? (JSON.parse(text) as unknown) : null });
    return typeof answer === 'function' ? (answer as () => Response)() : Response.json(answer);
  };
  const routes: Record<string, unknown> = {
    ...library,
    ...tabsOfA,
    [TAB]: { tab: { id: ONE, rev: 4, elements: [], site } },
    [`${SITE}/publish`]: (r: Request) =>
      r.method === 'POST'
        ? record('publish', { type: 'done', status: STATUS, warnings: [] })(r)
        : Response.json(STATUS),
    [`${SITE}/publish/unpublish`]: record('unpublish', { ...STATUS, state: 'unpublished' }),
    [`${TAB}/site`]: record('site', ANSWER),
    '/site-ai': record('site-ai', { reply: '{"pages":[]}', provider: 'test' }),
    ...extra,
  };
  const api = fakeApi(routes);
  return { sent, ctx: contextOf(api, [], [], { readInput: async () => input }) };
}

describe('site outline', () => {
  it('prints the site view of the first tab, with the publish state', async () => {
    const { ctx } = setUp();
    const out = await siteOutline.run!(ctx, siteOutline.input.parse({ site: 'Auth flow' }));
    expect(out.text).toMatch(/^site "Harbour/);
    expect(out.text).toContain(
      'publishing: live at https://www.livesites.app/live/harbour/, 1 change not yet live',
    );
  });

  it('refuses a ref that names nothing, naming the pages', async () => {
    const { ctx } = setUp();
    const e = await refusal(
      siteOutline.run!(ctx, siteOutline.input.parse({ site: 'Auth flow', ref: '/nowhere' })),
    );
    expect(e).toBeInstanceOf(VerbRefusal);
    expect((e as VerbRefusal).message).toContain('No page or section "/nowhere"');
  });
});

describe('site layouts', () => {
  it('prints a kind’s layouts a few lines each, asking the api nothing', async () => {
    const { ctx, sent } = setUp();
    const out = await siteLayouts.run!(ctx, siteLayouts.input.parse({ layout: 'features' }));
    const lines = siteLayouts.text!(out);
    expect(lines).toContain('features.list  Points that need a sentence or two each.');
    expect(lines).toContain('  items leave out: meta, picture, points, button, link');
    expect(siteLayouts.quiet!(out)).toContain('features.bento');
    expect(sent).toEqual([]);
  });

  it('prints no line for a fact a layout has none of, and none empty for any kind', async () => {
    for (const layout of LAYOUT_KINDS) {
      const out = await siteLayouts.run!(setUp().ctx, siteLayouts.input.parse({ layout }));
      expect(siteLayouts.text!(out).filter((l) => /:\s*$|undefined/.test(l))).toEqual([]);
      const [first] = out.layouts;
      const bare = siteLayouts.text!({ ...out, layouts: [{ ...first!, draws: '' }] });
      expect(bare).toHaveLength(siteLayouts.text!({ ...out, layouts: [first!] }).length - 1);
    }
  });

  it('refuses a kind there is none of, naming those there are', async () => {
    const e = await refusal(
      siteLayouts.run!(setUp().ctx, siteLayouts.input.parse({ layout: 'banner' })),
    );
    expect(e).toBeInstanceOf(VerbRefusal);
    expect((e as VerbRefusal).message).toContain('Kinds: hero, features');
  });
});

describe('site change and start', () => {
  it('sends --changes as one batch, and --preset as a theme change', async () => {
    const { ctx, sent } = setUp('[{"op":"add_page","title":"Menu"}]');
    const done = await siteChange.run!(
      ctx,
      siteChange.input.parse({ site: 'Auth flow', changes: '-' }),
    );
    expect(sent).toEqual([
      { path: 'site', body: { changes: [{ op: 'add_page', title: 'Menu' }] } },
    ]);
    expect(siteChange.text!(done)[0]).toBe('+ page p9 /menu "Menu"');
    await siteChange.run!(ctx, siteChange.input.parse({ site: 'Auth flow', preset: 'night' }));
    expect(sent[1]!.body).toEqual({ changes: [{ op: 'theme', preset: 'night' }] });
  });

  it('refuses a change with no known op before any call', async () => {
    const { ctx, sent } = setUp('[{"op":"paint"}]');
    const e = await refusal(
      siteChange.run!(ctx, siteChange.input.parse({ site: 'Auth flow', changes: '-' })),
    );
    expect((e as VerbRefusal).message).toMatch(/^change 1 op:/);
    expect(sent).toEqual([]);
  });

  it('starts a described site through Describe It, then sends its reply', async () => {
    const { ctx, sent } = setUp();
    await siteStart.run!(
      ctx,
      siteStart.input.parse({ site: 'Auth flow', describe: 'A pottery studio' }),
    );
    expect(sent[0]).toEqual({
      path: 'site-ai',
      body: { siteId: DOC_A, purpose: 'site', words: 'A pottery studio' },
    });
    expect(sent[1]).toEqual({
      path: 'site',
      body: { changes: [{ op: 'start', described: '{"pages":[]}' }] },
    });
    const e = await refusal(siteStart.run!(ctx, siteStart.input.parse({ site: 'Auth flow' })));
    expect((e as VerbRefusal).code).toBe('usage');
  });

  it('names the change the api refused', async () => {
    const { ctx } = setUp('[{"op":"remove_page","page":"/x"}]', {
      [`${TAB}/site`]: () =>
        Response.json(
          { error: 'page_unknown', message: 'No page "/x".', change: 0 },
          { status: 400 },
        ),
    });
    const e = await refusal(
      siteChange.run!(ctx, siteChange.input.parse({ site: 'Auth flow', changes: '-' })),
    );
    expect((e as VerbRefusal).message).toBe('change 1: No page "/x".');
  });
});

describe('site publish', () => {
  it('publishes with a name, and unpublishes', async () => {
    const { ctx, sent } = setUp();
    const out = await sitePublish.run!(
      ctx,
      sitePublish.input.parse({ site: 'Auth flow', name: 'harbour' }),
    );
    expect(sent[0]).toEqual({ path: 'publish', body: { name: 'harbour' } });
    expect(sitePublish.text!(out)).toEqual(['live  https://www.livesites.app/live/harbour/']);
    const down = await sitePublish.run!(
      ctx,
      sitePublish.input.parse({ site: 'Auth flow', unpublish: true }),
    );
    expect(down.state).toBe('unpublished');
  });

  it('says why a publish was refused, naming its problems', async () => {
    const { ctx } = setUp('', {
      [`${SITE}/publish`]: () =>
        Response.json(
          {
            error: 'site_has_problems',
            message: 'Fix these first.',
            problems: [{ route: '/menu', message: 'Two pages share /menu.' }],
          },
          { status: 422 },
        ),
    });
    const e = await refusal(sitePublish.run!(ctx, sitePublish.input.parse({ site: 'Auth flow' })));
    expect((e as VerbRefusal).message).toBe('Fix these first. /menu: Two pages share /menu.');
  });
});

describe('site verbs: what each refusal and flag does', () => {
  const run = (verb: typeof siteChange, input: Record<string, unknown>, text = '') => {
    const { ctx, sent } = setUp(text);
    return {
      ctx,
      sent,
      out: refusal(verb.run!(ctx, verb.input.parse({ site: 'Auth flow', ...input }))),
    };
  };

  it('reads the tab named and a budget, and prints each node of a page', async () => {
    const { ctx } = setUp();
    const out = await siteOutline.run!(
      ctx,
      siteOutline.input.parse({ site: 'Auth flow', tab: 'Overview', budget: 400, ref: '/' }),
    );
    expect(out.text).toContain('page 1');
    expect(siteOutline.text!(out)).toEqual([out.text]);
  });

  it('answers 404 for a tab that is not there, 403 for a refusal not allowed, 400 otherwise', async () => {
    const missing = await run(siteOutline as never, { tab: 'Overview', ref: '/nowhere' }).out;
    expect((missing as VerbRefusal).status).toBe(404);
    const gone = (code: string) =>
      setUp('[{"op":"remove_page","page":"/x"}]', {
        [`${TAB}/site`]: () =>
          Response.json({ error: code, message: 'No.', change: 0 }, { status: 400 }),
      });
    for (const [code, status] of [
      ['not_allowed', 403],
      ['forbidden', 403],
      ['route_invalid', 400],
      ['page_unknown', 404],
    ] as const) {
      const { ctx } = gone(code);
      const e = await refusal(
        siteChange.run!(ctx, siteChange.input.parse({ site: 'Auth flow', changes: '-' })),
      );
      expect((e as VerbRefusal).status).toBe(status);
    }
  });

  it('needs --changes or --preset, one of them', async () => {
    for (const input of [{}, { changes: '-', preset: 'night' }]) {
      const e = await run(siteChange, input).out;
      expect((e as VerbRefusal).code).toBe('usage');
    }
  });

  it('sends a change to the tab named', async () => {
    const { ctx, sent } = setUp();
    await siteChange.run!(
      ctx,
      siteChange.input.parse({ site: 'Auth flow', tab: 'Overview', preset: 'night' }),
    );
    expect(sent).toHaveLength(1);
  });

  it('reads --changes as JSON, one change or a list of 1 to 50, each with a known op', async () => {
    const fails = async (text: string) =>
      (await run(siteChange, { changes: '-' }, text).out) as VerbRefusal;
    expect((await fails('not json')).message).toBe('--changes is not JSON');
    expect((await fails('[]')).message).toBe('--changes holds 1 to 50 site changes');
    expect(
      (await fails(JSON.stringify(Array.from({ length: 51 }, () => ({ op: 'theme' }))))).message,
    ).toBe('--changes holds 1 to 50 site changes');
    expect((await fails('[{"op":"paint"}]')).message).toMatch(/^change 1 op:/);
    expect((await fails('[{"op":"theme"}, "x"]')).message).toMatch(/^change 2: /);
    const { ctx, sent } = setUp('{"op":"add_page","title":"Menu"}');
    await siteChange.run!(ctx, siteChange.input.parse({ site: 'Auth flow', changes: '-' }));
    expect(sent[0]!.body).toEqual({ changes: [{ op: 'add_page', title: 'Menu' }] });
    const done = await siteChange.run!(
      ctx,
      siteChange.input.parse({ site: 'Auth flow', changes: '-' }),
    );
    expect(siteChange.quiet!(done)).toEqual(['p1']);
  });

  it('starts from a template or blank, on the tab named, replacing when asked', async () => {
    for (const [flags, change] of [
      [{ template: 'bakery' }, { op: 'start', template: 'bakery' }],
      [
        { blank: true, replace: true, tab: 'Overview' },
        { op: 'start', blank: true, replace: true },
      ],
    ] as const) {
      const { ctx, sent } = setUp();
      const out = await siteStart.run!(ctx, siteStart.input.parse({ site: 'Auth flow', ...flags }));
      expect(sent[0]!.body).toEqual({ changes: [change] });
      expect(siteStart.quiet!(out)).toEqual(['p1']);
      expect(siteStart.text!({ ...out, checks: ['contrast: Muted'] }).at(-1)).toBe(
        '! contrast: Muted',
      );
    }
  });

  it('refuses a start the api refused, and a start with two ways', async () => {
    const { ctx } = setUp('', {
      [`${TAB}/site`]: () =>
        Response.json(
          { error: 'has_site', message: 'A site is there.', change: 0 },
          { status: 400 },
        ),
    });
    const e = await refusal(
      siteStart.run!(ctx, siteStart.input.parse({ site: 'Auth flow', blank: true })),
    );
    expect((e as VerbRefusal).message).toBe('change 1: A site is there.');
    const two = await run(siteStart as never, { blank: true, template: 'bakery' }).out;
    expect((two as VerbRefusal).code).toBe('usage');
  });

  it('prints a publish with its warnings and quiets to the address', async () => {
    const { ctx } = setUp('', {
      [`${SITE}/publish`]: (r: Request) =>
        r.method === 'POST'
          ? Response.json({
              status: STATUS,
              warnings: [{ route: '/menu', message: 'No description.' }],
            })
          : Response.json(STATUS),
    });
    const out = await sitePublish.run!(ctx, sitePublish.input.parse({ site: 'Auth flow' }));
    expect(sitePublish.text!(out)).toEqual([
      'live  https://www.livesites.app/live/harbour/',
      '! /menu: No description.',
    ]);
    expect(sitePublish.quiet!(out)).toEqual(['https://www.livesites.app/live/harbour/']);
    expect(sitePublish.quiet!({ ...out, url: null })).toEqual([]);
    expect(sitePublish.text!({ ...out, url: null, warnings: [] })).toEqual(['live']);
  });
});
