// "A card moves to" (docs/specs/013-workspace/automations.md "Triggers of its own"): which card moved, told from how
// the rule last saw the cards the site shows, and never from one it has not seen anything beside.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ConnectedCards } from '@liveworkspace/connected-content';
import type { ItemRule } from '@liveworkspace/automations/item';
import { ReadFailure } from '@liveworkspace/connected-content';
import type { RuleSite } from '../../publish/rule-publish';
import { plainSite, timedWorld } from '../../publish/timed/timed-world';
import { DOC } from './test-automation-world';
import { movedCard } from './card-moves';

afterEach(() => vi.unstubAllGlobals());

const cards = (list: [id: string, title: string, status: string][]): ConnectedCards => ({
  kind: 'cards',
  name: 'Specials',
  slots: { title: 'title' },
  fields: [{ id: 'title', label: 'Title', kind: 'text' }] as never,
  columns: [
    { status: 's1', name: 'Available' },
    { status: 's2', name: 'Sold Out' },
  ],
  cards: list.map(([id, title, status]) => ({ id, status, done: false, values: { title } })),
  total: list.length,
  version: 'v',
});
const rule = (over: object = {}) =>
  ({
    id: 'r1',
    trigger: { kind: 'connected_changed', source: 'plan1', moves: { to: 'sold out' }, ...over },
  }) as unknown as ItemRule;

async function setUp(first: ConnectedCards) {
  const s = await timedWorld(
    { author: 200, mail: [], fail: null },
    {
      site: () => {
        const site = plainSite();
        site.sections.push({
          id: 'cards1',
          pageId: 'home',
          kind: 'cards',
          root: { id: 'cards1-root', type: 'section', props: {}, children: [] },
          source: {
            kind: 'cards',
            app: 'liveplanner',
            itemId: 'plan1',
            name: 'Specials',
            sort: 'board',
            count: 0,
            show: 'board',
          },
        });
        return site;
      },
    },
  );
  const now = { content: first as ConnectedCards | null };
  const site = {
    pc: async () => ({
      db: s.room.roomEnv!.SITE_DB,
      siteId: DOC,
      bucket: { get: async () => null },
      registry: { site: async () => null },
      connected: {
        read: async () => {
          if (!now.content) throw new ReadFailure('unavailable', 'Try again.');
          return now.content;
        },
      },
    }),
  } as unknown as RuleSite;
  await import('../../publish/publish-schema').then((m) =>
    m.ensurePublishSchema(s.room.roomEnv!.SITE_DB),
  );
  return { site, now };
}

describe('a card moves to', () => {
  it('names the card that moved there since it last looked, once', async () => {
    const { site, now } = await setUp(
      cards([
        ['a', 'Rye', 's1'],
        ['b', 'Cake', 's2'],
      ]),
    );
    // The first look: nothing to compare with, so nothing moved.
    expect(await movedCard(site, rule(), 'plan1')).toBeNull();
    now.content = cards([
      ['a', 'Rye', 's2'],
      ['b', 'Cake', 's2'],
    ]);
    expect(await movedCard(site, rule(), 'plan1')).toEqual({
      id: 'a',
      title: 'Rye',
      column: 'Sold Out',
    });
    expect(await movedCard(site, rule(), 'plan1')).toBeNull();
    now.content = cards([
      ['a', 'Rye', 's1'],
      ['b', 'Cake', 's2'],
    ]);
    expect(await movedCard(site, rule(), 'plan1')).toBeNull();
  });

  it('is about one card where the rule names it, and takes one that came into view', async () => {
    const { site, now } = await setUp(cards([['a', 'Rye', 's1']]));
    const only = rule({ moves: { to: 'Sold Out', card: 'b' } });
    await movedCard(site, only, 'plan1');
    now.content = cards([['a', 'Rye', 's2']]);
    expect(await movedCard(site, only, 'plan1')).toBeNull();
    now.content = cards([
      ['a', 'Rye', 's2'],
      ['b', 'Cake', 's2'],
    ]);
    expect(await movedCard(site, only, 'plan1')).toMatchObject({ id: 'b' });
  });

  it('keeps what it saw when the plan can’t be read', async () => {
    const { site, now } = await setUp(cards([['a', 'Rye', 's1']]));
    await movedCard(site, rule(), 'plan1');
    now.content = null;
    expect(await movedCard(site, rule(), 'plan1')).toBeNull();
    now.content = cards([['a', 'Rye', 's2']]);
    expect(await movedCard(site, rule(), 'plan1')).toMatchObject({ id: 'a' });
  });
});
