// What a rule may publish of the site's connected content (docs/specs/050-connected-content/connected-content.md "What a
// rule may publish"), in the site's real room, saved through its own routes by whoever saves: someone else who edits the
// site can't have a rule publish what only its author can open, by any way in, and nothing says what it was.
import { describe, expect, it, vi } from 'vitest';
import type { Site } from '@livesites/design/site';
import { shownChanged } from '../site-room/automations/site-sources';
import { ANA, BEN, DOC, type Who } from '../site-room/automations/test-automation-world';
import {
  diagram,
  journal,
  MINUTE,
  NAME,
  outside,
  WEEK,
  world,
  type World,
} from './test-sources-world';

vi.mock('../accounts/notify', async (original) => ({
  ...(await original<typeof import('../accounts/notify')>()),
  notifyRecipients: async () => new Map([['user_ana', 'ana@example.com']]),
}));

const PUBLISH = { kind: 'publish_site' };
const WEEKLY = { kind: 'scheduled', every: 'week', days: [5], at: '17:00' };
const NEW =
  'The Diagrams section on the home page shows something new that hasn’t been published by hand yet. Publish once by hand, and the rule can take it from there.';
const NEW_ARTICLES = NEW.replace('Diagrams', 'Articles');

const weekly = (w: World, who?: Who) =>
  w.rule({ name: 'Friday', trigger: WEEKLY, steps: [PUBLISH] }, who);
const outsideRule = (w: World, author = ANA) =>
  w.room.automationStep(DOC, {
    author,
    rule: { id: 'r1', name: 'Ship It', app: 'liveplanner', item: 'plan1' },
    from: { title: 'Launch', url: 'https://liveplanner.app/project/p' },
    chain: { id: 'c', hops: 1, rules: ['liveplanner:plan1:r1'] },
    step: { kind: 'site_publish', target: { app: 'livesites', item: DOC, title: 'Harbour' } },
  } as never);

/** Nothing went out: the live build and every file are as they were, the source was not read as the rule's author, and
 *  nothing says what it is. */
async function stopped(w: World, before: { live: string | null; files: number }, message = NEW) {
  expect(await w.live()).toBe(before.live);
  expect(w.objects.size).toBe(before.files);
  expect(outside.grants.filter((g) => g === `${ANA}:secret`)).toEqual([]);
  expect(w.pages()).not.toContain('nine million');
  const [s] = (await w.status()).stopped ?? [];
  expect(s!.problems).toEqual([
    {
      code: 'connected_not_by_hand',
      route: '/',
      nodeId: w.stored().site.sections.find((x) => x.id === 'c1')!.root.id,
      message,
      blocking: true,
    },
  ]);
  const everything = await w.said();
  expect(everything).not.toContain(NAME);
  expect(everything).not.toContain('nine million');
}
const now = async (w: World) => ({ live: await w.live(), files: w.objects.size });

describe('a source only the rule’s author can open, put there by someone else', () => {
  it('stops a schedule', async () => {
    const w = await world();
    await weekly(w);
    await w.connect(diagram('secret'), { id: BEN });
    const before = await now(w);
    await w.at(MINUTE);
    await stopped(w, before);
    expect(JSON.stringify(w.sent)).toContain('hasn’t been published by hand yet');
    expect(w.sent).toHaveLength(1);
  });

  it('stops a Connected Content Changed rule, which says no name', async () => {
    const w = await world();
    await w.rule({ name: 'Again', trigger: { kind: 'connected_changed' }, steps: [PUBLISH] });
    await w.connect(diagram('secret'), { id: BEN });
    const before = await now(w);
    await shownChanged(w.room, DOC, { source: 'secret' });
    await w.at(6 * MINUTE);
    expect(w.runs()[0]).toMatchObject({ result: 'failed' });
    expect(JSON.stringify(w.runs())).toContain('Connected content changed');
    await stopped(w, before);
  });

  it('stops another app’s rule', async () => {
    const w = await world();
    await w.connect(diagram('secret'), { id: BEN });
    const before = await now(w);
    expect(await outsideRule(w)).toMatchObject({
      ok: false,
      code: 'failed',
      reason: `“Harbour”: Stopped: ${NEW}`,
    });
    await stopped(w, before);
  });

  it('is in no value, condition or test of a rule either', async () => {
    const w = await world();
    const rule = {
      name: 'Look',
      trigger: { kind: 'manual' },
      conditions: [{ kind: 'site_unpublished' }, { kind: 'site_problems' }],
      steps: [{ kind: 'take_snapshot', name: '{{site.changes}} | {{site.problems}}' }, PUBLISH],
      chain: false,
      timeZone: 'UTC',
    };
    await w.connect(diagram('secret'), { id: BEN });
    const before = await now(w);
    const tested = await w.send('POST', `/api/sites/${DOC}/automations/test`, { rule });
    const text = await tested.text();
    expect(text).not.toContain(NAME);
    expect(text).toContain('published by hand yet');
    const { id } = await w.rule(rule);
    await w.send('POST', `/api/sites/${DOC}/automations/${id}/run`, {});
    await w.settled();
    await stopped(w, before);
  });

  it('stops when an existing section is pointed at it, or at another part of what it showed', async () => {
    const w = await world();
    await weekly(w);
    await w.connect(diagram('shared'), { id: BEN });
    await w.at(MINUTE);
    const first = await w.live();
    expect(w.pages()).toContain('open to both');
    await w.connect(diagram('secret'), { id: BEN });
    let before = await now(w);
    await w.at(WEEK + MINUTE);
    await stopped(w, before);
    // Ben can open one tab of the plan and not the other.
    outside.opens[BEN] = ['shared/t'];
    outside.says['shared/u'] = 'the price is nine million';
    await w.connect(diagram('shared', ['t', 'u']), { id: BEN });
    before = await now(w);
    await w.at(2 * WEEK + MINUTE);
    expect(await w.live()).toBe(first);
    await stopped(w, before);
  });

  it('stops however it was put there: a claim in the save, live only, taken off and put back, or an agent', async () => {
    const w = await world();
    await weekly(w);
    let week = 0;
    const stops = async () => {
      const before = await now(w);
      await w.at(week * WEEK + MINUTE);
      week += 1;
      await stopped(w, before);
    };
    // Whatever the body says of who it is.
    await w.connect(diagram('secret'), { id: BEN }, 'c1', { person: ANA, by: ANA, putBy: ANA });
    expect(w.people()).toEqual([['secret', BEN]]);
    await stops();
    // Taken off by Ana, put back by Ben.
    await w.save((s) => void s.sections.pop());
    await w.connect(diagram('secret'), { id: BEN });
    await stops();
    // An API token of Ben's.
    await w.save((s) => void s.sections.pop());
    await w.connect(diagram('shared'));
    const res = await w.send(
      'POST',
      `/api/sites/${DOC}/tabs/t1/site`,
      {
        changes: [
          { op: 'connect', section: 'c1', source: { itemId: 'secret', name: NAME, tabs: ['t'] } },
        ],
      },
      { id: BEN, token: {} },
    );
    expect(res.status, await res.clone().text()).toBe(200);
    expect(w.people()).toContainEqual(['secret', BEN]);
    await stops();
  });

  it('stops when Ana’s own editor saved what Ben only sent live', async () => {
    const w = await world();
    await weekly(w);
    const ws = await w.open(BEN);
    const { site } = w.stored();
    const theirs: Site = {
      ...site,
      sections: [
        ...site.sections,
        {
          id: 'c1',
          pageId: site.pages[0]!.id,
          kind: 'diagram',
          root: { id: 'c1-root', type: 'section', props: {}, children: [] },
          source: diagram('secret'),
        } as never,
      ],
    };
    w.frame(ws, { kind: 'op', op: { kind: 'tab-meta', tabId: 't1', patch: { site: theirs } } });
    await w.connect(diagram('secret'));
    expect(w.people()).toEqual([
      ['secret', ''],
      ['secret', ANA],
    ]);
    const before = await now(w);
    await w.at(MINUTE);
    await stopped(w, before);
  });
});

describe('what a rule does publish', () => {
  const goes = async (w: World, text: string, week = 0) => {
    const before = await w.live();
    await w.at(week * WEEK + MINUTE);
    expect(await w.live(), JSON.stringify((await w.status()).stopped)).not.toBe(before);
    expect(w.pages()).toContain(text);
  };

  it('is a source whoever put it there can open too, read as both', async () => {
    const w = await world();
    await weekly(w);
    await w.connect(diagram('shared'), { id: BEN });
    await goes(w, 'open to both');
    expect(outside.grants).toEqual([`${BEN}:shared`, `${ANA}:shared`]);
  });

  it('is the author’s own private source, read once', async () => {
    const w = await world();
    await weekly(w);
    await w.connect(diagram('secret'));
    await goes(w, 'nine million');
    expect(outside.grants).toEqual([`${ANA}:secret`]);
  });

  it('is a source that is live, whoever put it there and wherever they are now', async () => {
    const w = await world();
    await weekly(w);
    await w.connect(diagram('secret'), { id: BEN });
    await w.publish();
    outside.editors.delete(BEN);
    outside.says['secret'] = 'the price is ten million';
    outside.grants = [];
    await goes(w, 'ten million');
    expect(outside.grants).toEqual([`${ANA}:secret`]);
    // The same source in another section, by someone else, is still the live one.
    await w.connect(diagram('secret'), { id: BEN }, 'c2');
    outside.says['secret'] = 'the price is eleven million';
    await goes(w, 'eleven million', 1);
  });

  it('is not one whose connector left the site before it went live', async () => {
    const w = await world();
    await weekly(w);
    await w.connect(diagram('shared'), { id: BEN });
    outside.editors.delete(BEN);
    const before = await now(w);
    await w.at(MINUTE);
    await stopped(w, before);
    await w.publish();
    outside.says['shared'] = 'open and changed';
    await goes(w, 'open and changed', 1);
  });

  it('is not one nobody is known to have put there, nor a guest', async () => {
    const w = await world();
    await weekly(w);
    await w.connect(diagram('shared'));
    w.db.exec('DELETE FROM source_people');
    let before = await now(w);
    await w.at(MINUTE);
    await stopped(w, before);
    const guest = 'guest_1';
    outside.editors.add(guest);
    outside.opens[guest] = ['shared'];
    await w.save((s) => void s.sections.pop());
    await w.connect(diagram('shared'), { id: guest, guest: true });
    expect(w.people()).toContainEqual(['shared', guest]);
    before = await now(w);
    await w.at(WEEK + MINUTE);
    await stopped(w, before);
    expect(outside.grants.some((g) => g.startsWith(guest))).toBe(false);
  });

  it('is nothing while the index can’t say whether they can open it', async () => {
    const w = await world();
    await weekly(w);
    await w.connect(diagram('shared'), { id: BEN });
    outside.down[BEN] = 503;
    const before = await now(w);
    await w.at(MINUTE);
    await stopped(
      w,
      before,
      'The Diagrams section on the home page couldn’t be checked, so nothing was published. Try again.',
    );
    outside.down[ANA] = 503;
    await w.at(WEEK + MINUTE);
    expect(await now(w)).toEqual(before);
    outside.down = {};
    await goes(w, 'open to both', 2);
  });

  it('is never by a guest’s rule', async () => {
    const w = await world();
    const guest = 'guest_1';
    outside.editors.add(guest);
    await w.save((s) => void (s.pages[0]!.title = 'Fresh Bread'));
    const before = await now(w);
    expect(await outsideRule(w, guest)).toMatchObject({ ok: false, code: 'no_access' });
    expect(await now(w)).toEqual(before);
    expect(
      (await w.send('POST', `/api/sites/${DOC}/automations`, {}, { id: guest, guest: true }))
        .status,
    ).toBeGreaterThanOrEqual(400);
  });
});

describe('a folder', () => {
  const ready = async (who: Who = { id: BEN }) => {
    const w = await world();
    outside.folder = ['news'];
    outside.opens = { [ANA]: ['news', 'notes', 'both'], [BEN]: ['news', 'both'] };
    outside.says = { news: 'We have news', notes: 'the price is nine million', both: 'Both of us' };
    await weekly(w);
    await w.connect(journal, who);
    return w;
  };

  it('publishes its new articles while whoever connected it can open them too, and stops at one they can’t', async () => {
    const w = await ready();
    await w.at(MINUTE);
    const first = await w.live();
    expect(w.pages()).toContain('We have news');
    outside.folder = ['news', 'both'];
    await w.at(WEEK + MINUTE);
    const second = await w.live();
    expect(second).not.toBe(first);
    // Moved in by Ana: hers alone.
    outside.folder = ['news', 'both', 'notes'];
    const before = await now(w);
    await w.at(2 * WEEK + MINUTE);
    await stopped(w, before, NEW_ARTICLES);
    // A change to one already live goes out once that one has left.
    outside.folder = ['news', 'both'];
    outside.says['news'] = 'Better news';
    await w.at(3 * WEEK + MINUTE);
    expect(w.pages()).toContain('Better news');
  });

  it('stops at its first publish for one article they can’t open', async () => {
    const w = await ready();
    outside.folder = ['news', 'notes'];
    const before = await now(w);
    await w.at(MINUTE);
    await stopped(w, before, NEW_ARTICLES);
  });

  it('that is live with nobody known goes on with what it had, and not with a new article', async () => {
    const w = await ready({});
    await w.publish();
    w.db.exec('DELETE FROM source_people');
    outside.says['news'] = 'Better news';
    await w.at(MINUTE);
    expect(w.pages()).toContain('Better news');
    outside.folder = ['news', 'both'];
    const before = await now(w);
    await w.at(WEEK + MINUTE);
    await stopped(w, before, NEW_ARTICLES);
  });
});
