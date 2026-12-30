// Tests only: an item back from Archived gives its owner their Inbox again with nobody editing it (room/app/standing.ts
// `owe` and `askIfBack`; liveworkspace/docs/specs/004-index/blueprints/archive.md "What comes back", Work Tracker 2093).
// One suite for every app with an Inbox, each through its real room and alarm, against a stand-in index that archives
// as the real one does.
import type { CollabPush, ItemStanding, StandingGrant } from '@liveworkspace/index-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ItemEvent, ItemRuleBody } from '../item';

/** An element with a comment naming Ben and an action open for him, both by Ana. */
const withOpenWork = <E extends { id: string }>(element: E): E => ({
  ...element,
  commentThread: {
    resolved: false,
    comments: [
      {
        id: `${element.id}-c1`,
        text: 'Is this right?',
        createdAt: 1,
        authorId: 'user_ana',
        authorName: 'Ana Costa',
        authorColor: '#111111',
        mentions: [{ userId: 'user_ben', name: 'Ben Okafor' }],
      },
    ],
  },
  action: {
    id: `${element.id}-act`,
    name: 'Confirm the budget',
    description: '',
    assignee: { userId: 'user_ben', name: 'Ben Okafor' },
    teamId: null,
    assignerId: 'user_ana',
    assignerName: 'Ana Costa',
    status: 'open',
    createdAt: 1,
    updatedAt: 1,
  },
});

type StandInIndex = {
  // Each tab's rows as the index holds them, by tab.
  tabs: Map<string, CollabPush>;
  // Every push it was sent, as its path's last parts ("collab/t1", "summary").
  pushed: string[];
  // Whether it has the item archived or in the Trash, how often it was asked, what it answers instead, and an outage.
  away: boolean;
  asked: number;
  scopes: unknown;
  down: boolean;
  // The index's word of where the item stands, as its room is told it; `lost`: the call never arrives.
  stand(standing: Omit<ItemStanding, 'at'>, lost?: boolean): Promise<void>;
};

/** The index as a room's outbox and its ask meet it, through `fetch` (which the test stubs with `answer`): archiving
 *  drops the item's Inbox rows, and a tab pushed while it is archived is taken and dropped
 *  (liveworkspace/docs/specs/004-index/blueprints/archive.md). */
function standInIndex(
  itemId: string,
  tell: (standing: ItemStanding) => Promise<void>,
): StandInIndex & { answer: typeof fetch } {
  let archived = false;
  const index: StandInIndex = {
    tabs: new Map(),
    pushed: [],
    away: false,
    asked: 0,
    scopes: null,
    down: false,
    stand: async (standing, lost = false) => {
      archived = standing.archived;
      index.away = standing.archived || standing.trashed;
      if (archived) index.tabs.clear();
      if (!lost) await tell({ ...standing, at: Date.now() });
    },
  };
  const answer = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const path = new URL(input instanceof Request ? input.url : String(input)).pathname;
    if (index.down) return Response.json({ error: 'down' }, { status: 503 });
    if (path.endsWith('/app/item-scopes')) {
      index.asked += 1;
      const scope = { id: itemId, team: null, owner: 'user_ana', away: index.away };
      return Response.json(index.scopes ?? { scopes: [scope] });
    }
    const part = path.split(`/app/items/${itemId}/`)[1];
    if (part !== undefined) {
      index.pushed.push(part);
      const tab = part.startsWith('collab/') ? part.slice('collab/'.length) : null;
      if (tab && !archived)
        index.tabs.set(tab, JSON.parse(await new Response(init?.body).text()) as CollabPush);
    }
    return new Response(null, { status: 204 });
  };
  return Object.assign(index, { answer });
}

// What the suite drives of an app's room world (its test-automation-world.ts).
type BackWorld<E> = {
  room: {
    takeStanding(itemId: string, standing: ItemStanding): Promise<void>;
    takeGrantStanding(grant: StandingGrant): Promise<unknown>;
    readonly standing: { readonly putAway: boolean };
  };
  create(tabs: { id: string; name: string; elements: E[] }[]): Promise<void>;
  rule(body: Partial<ItemRuleBody>): Promise<unknown>;
  alarm(): Promise<void>;
  queued(): ItemEvent[];
  runs(): unknown[];
};

export type ItemBackSuite<E extends { id: string }, W extends BackWorld<E>> = {
  // The item in a sentence ("a diagram").
  item: string;
  itemId: string;
  world: (env: { INDEX_ORIGIN: string; INDEX_KEY: string }) => W;
  box: (id: string) => E;
  // How often the room's daily upkeep wakes it.
  upkeepMs: number;
  // The app's own cases, with an item that holds tabs `t1` and `t2`.
  more?: (at: {
    world: () => W;
    index: () => StandInIndex;
    archiveAndBack: () => Promise<void>;
  }) => void;
};

const MINUTE = 60_000;
const ARCHIVED = { archived: true, trashed: false };
const LIVE = { archived: false, trashed: false };

const OPEN = { t1: ['a', 'a-act'], t2: [] };

export function itemBackSuite<E extends { id: string }, W extends BackWorld<E>>(
  suite: ItemBackSuite<E, W>,
): void {
  const { itemId: ITEM, upkeepMs: UPKEEP_MS } = suite;
  describe(`${suite.item} back from Archived`, () => {
    let w: W;
    let index: ReturnType<typeof standInIndex>;

    // The room's alarm, once what it waits for is due.
    async function wake(after = 2 * MINUTE): Promise<void> {
      vi.setSystemTime(Date.now() + after);
      await w.alarm();
    }
    // The open threads and actions the index lists, by tab.
    const listed = () =>
      Object.fromEntries(
        [...index.tabs].map(([tab, rows]) => [
          tab,
          [...rows.threads.map((t) => t.elementId), ...rows.actions.map((a) => a.actionId)],
        ]),
      );

    beforeEach(async () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      for (const level of ['info', 'debug', 'warn'] as const)
        vi.spyOn(console, level).mockImplementation(() => {});
      index = standInIndex(ITEM, (standing) => w.room.takeStanding(ITEM, standing));
      vi.stubGlobal('fetch', index.answer);
      w = suite.world({ INDEX_ORIGIN: 'https://index.test', INDEX_KEY: 'index-key' });
      await w.create([
        { id: 't1', name: 'One', elements: [withOpenWork(suite.box('a'))] },
        { id: 't2', name: 'Two', elements: [suite.box('b')] },
      ]);
      await wake();
      expect(listed()).toEqual(OPEN);
    });
    afterEach(() => {
      vi.useRealTimers();
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    });

    it('sends its open comment and action again as they were, and nothing else, with no edit', async () => {
      const before = index.tabs.get('t1');
      await index.stand(ARCHIVED);
      await wake();
      expect(listed()).toEqual({});
      index.pushed = [];
      vi.setSystemTime(Date.now() + MINUTE);
      await index.stand(LIVE);
      await wake(0);
      expect(listed()).toEqual(OPEN);
      expect(index.tabs.get('t1')).toEqual(before);
      // No summary, edit or other event: the tabs' rows alone.
      expect(index.pushed.sort()).toEqual(['collab/t1', 'collab/t2']);
      index.pushed = [];
      await wake();
      expect(index.pushed).toEqual([]);
    });

    it('starts no comment or action rule', async () => {
      await w.rule({ trigger: { kind: 'comment_added' } });
      await w.rule({ trigger: { kind: 'action_assigned' } });
      await wake();
      await index.stand(ARCHIVED);
      await wake();
      await index.stand(LIVE);
      await wake();
      expect(listed()).toEqual(OPEN);
      expect(w.queued()).toEqual([]);
      expect(w.runs()).toEqual([]);
    });

    it('sends them again though the word that it was archived was lost, and after an outage', async () => {
      await index.stand(ARCHIVED, true);
      vi.setSystemTime(Date.now() + MINUTE);
      await index.stand(LIVE);
      index.down = true;
      await wake(0);
      expect(listed()).toEqual({});
      index.down = false;
      await wake();
      expect(listed()).toEqual(OPEN);
    });

    it('heals when the word that it is back is lost: at its daily wake, or when it is next opened', async () => {
      await index.stand(ARCHIVED);
      await wake();
      expect(w.room.standing.putAway).toBe(true);
      await index.stand(LIVE, true);
      await wake(UPKEEP_MS);
      expect(w.room.standing.putAway).toBe(false);
      await wake();
      expect(listed()).toEqual(OPEN);

      vi.setSystemTime(Date.now() + MINUTE);
      await index.stand(ARCHIVED);
      await index.stand(LIVE, true);
      vi.setSystemTime(Date.now() + MINUTE);
      expect(await w.room.takeGrantStanding({ iatMs: Date.now() })).toBeNull();
      await wake(0);
      expect(listed()).toEqual(OPEN);
    });

    it('asks nothing while it is live, and owes nothing while it is archived', async () => {
      await wake(UPKEEP_MS);
      expect(index.asked).toBe(0);
      await index.stand(ARCHIVED);
      index.pushed = [];
      await wake(UPKEEP_MS);
      expect(index.asked).toBe(1);
      expect(w.room.standing.putAway).toBe(true);
      expect(index.pushed).toEqual([]);
    });

    suite.more?.({
      world: () => w,
      index: () => index,
      archiveAndBack: async () => {
        await index.stand(ARCHIVED);
        await wake();
        await index.stand(LIVE);
        await wake();
      },
    });
  });
}
