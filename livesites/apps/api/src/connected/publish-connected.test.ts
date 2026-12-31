// A publish's read of connected content (connected-content.md "Publishing"): the new kinds' names in a stopped
// publish, a deck's notes read only for Featured, and a card's pictures among the site's pictures.
import { describe, expect, it } from 'vitest';
import { fixtureReader, ReadFailure, type ConnectedReader } from '@liveworkspace/connected-content';
import type { Site } from '@livesites/design/site';
import { readConnected } from './publish-connected';

const section = (id: string, kind: string, source: Record<string, unknown>) => ({
  id,
  pageId: 'home',
  kind,
  root: { id: `${id}-root`, type: 'section', props: {}, children: [] },
  source: { kind, name: 'Source', ...source },
});

const site = (...sections: ReturnType<typeof section>[]) =>
  ({ pages: [{ id: 'home', route: '/', title: 'Home' }], sections }) as unknown as Site;

describe('readConnected', () => {
  it('reads cards with their pictures, and a deck with notes only for Featured', async () => {
    const read = await readConnected(
      site(
        section('c', 'cards', {
          app: 'liveplanner',
          itemId: 'plan_menu',
          sort: 'board',
          count: 0,
          show: 'grid',
        }),
        section('m', 'cards', {
          app: 'liveplanner',
          itemId: 'plan_menu',
          sort: 'board',
          count: 0,
          show: 'menu',
          slots: { title: 'title', price: 'f-price', badge: '', body: '' },
        }),
        section('d', 'deck', { app: 'livedocuments', itemId: 'deck_launch', show: 'grid' }),
        section('f', 'deck', { app: 'livedocuments', itemId: 'deck_launch', show: 'featured' }),
      ),
      fixtureReader(),
    );
    expect(read.problems).toEqual([]);
    expect(read.pictures).toContain('/api/images/fx_rye?p=plan_menu');
    expect(read.warnings).toEqual([]);
    // A Menu draws no picture, so none is in what is published.
    expect(JSON.stringify(read.content.m)).not.toContain('/api/images/');
    expect(JSON.stringify(read.content.d)).not.toContain('notes');
    expect(JSON.stringify(read.content.f)).toContain('notes');
  });

  it("fetches a sheet's pictures from the web, and never as the publisher's own media", async () => {
    const base = fixtureReader();
    const own = '/api/images/private1';
    const reader: ConnectedReader = {
      ...base,
      read: async (s) => {
        const read = await base.read(s);
        // A sheet's editor typed one of our own picture addresses, and it got this far.
        if (read.kind === 'cards') read.cards[0]!.values['t-photo'] = own;
        return read;
      },
    };
    const team = section('t', 'cards', {
      app: 'liveplanner',
      itemId: 'plan_menu',
      sheet: 'sheet_team',
      sort: 'board',
      count: 0,
      show: 'grid',
    });
    const read = await readConnected(site(team), reader);
    expect(read.pictures).toEqual([]);
    expect(read.webPictures).toHaveLength(2);
    expect(read.webPictures).not.toContain(own);
    expect(read.webPictures.every((a) => a.startsWith('https://images.example.com/'))).toBe(true);
  });

  it('publishes with a part left empty by a deleted field, and says which', async () => {
    const read = await readConnected(
      site(
        section('c', 'cards', {
          app: 'liveplanner',
          itemId: 'plan_menu',
          sheet: 'sheet_menu',
          sort: 'board',
          count: 0,
          show: 'menu',
          slots: { title: 'm-dish', price: 'm-gone' },
          where: 'm-away',
          is: 'x',
        }),
      ),
      fixtureReader(),
    );
    expect(read.problems).toEqual([]);
    expect(read.warnings).toEqual([
      {
        code: 'connected_field_missing',
        route: '/',
        message:
          'The Cards section on the home page has no Price, as the field chosen for it was deleted or changed, and shows no rows, as the column it is filtered by was deleted or hidden. Choose another in its settings.',
        blocking: false,
      },
    ]);
    // Nothing the filter kept back is shown in its place.
    expect(JSON.stringify(read.content.c)).not.toContain('Harbour Crab');
  });

  it('names the kind of a section it could not read', async () => {
    const failing: ConnectedReader = {
      ...fixtureReader(),
      read: async () => {
        throw new ReadFailure('no_access', 'You can’t open this diagram.');
      },
    };
    const read = await readConnected(
      site(
        section('g', 'diagram', { app: 'livediagram', itemId: 'dg', tabs: ['t'], show: 'full' }),
      ),
      failing,
    );
    expect(read.problems[0]!.message).toBe(
      'The Diagrams section on the home page couldn’t read Source. You can’t open this diagram. Open it, or disconnect the section.',
    );
  });

  // Several sections on one plan: said once for each reason, naming the pages, each with a section to go to.
  it('says once what sections sharing a source and a reason have in common', async () => {
    const failing: ConnectedReader = {
      ...fixtureReader(),
      read: async (s) => {
        throw new ReadFailure(
          'gone',
          s.itemId === 'menu' ? 'This sheet isn’t there any more.' : 'This plan is in the Trash.',
        );
      },
    };
    const plan = (id: string, itemId = 'kanban', name = 'Kanban') =>
      section(id, 'cards', { app: 'liveplanner', itemId, name, show: 'grid' });
    const same = await readConnected(site(...'abcdefg'.split('').map((id) => plan(id))), failing);
    expect(same.problems).toEqual([
      {
        code: 'connected_unreadable',
        route: '/',
        nodeId: 'a-root',
        message:
          '7 Cards sections on the home page couldn’t read Kanban. This plan is in the Trash. Open it, or disconnect the sections.',
        blocking: true,
      },
    ]);
    expect(same.unread).toBe(7);

    const spread = site(plan('a'), plan('b'), plan('c'), plan('d', 'menu', 'Menu'));
    spread.pages.push({ id: 'team', route: '/team', title: 'Team' });
    spread.sections[2]!.pageId = 'team';
    const two = await readConnected(spread, failing);
    expect(two.unread).toBe(4);
    expect(two.problems.map((p) => p.message)).toEqual([
      '3 Cards sections, 2 on the home page and 1 on /team, couldn’t read Kanban. This plan is in the Trash. Open it, or disconnect the sections.',
      'The Cards section on the home page couldn’t read Menu. This sheet isn’t there any more. Open it, or disconnect the section.',
    ]);
    expect(two.problems[0]).toMatchObject({
      route: null,
      places: [
        { route: '/', nodeId: 'a-root' },
        { route: '/team', nodeId: 'c-root' },
      ],
    });
  });
});
