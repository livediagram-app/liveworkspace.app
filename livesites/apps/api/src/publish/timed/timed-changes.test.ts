// A site's timed changes, in its real room with the clock pinned (docs/specs/040-publishing/timed-changes.md): up and
// down on their days, never with anyone's unfinished edits, put back with theirs kept, tried again, paid for together,
// and down whatever has become of the rule.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DOC } from '../../site-room/automations/test-automation-world';
import { fakeSubscription } from '@liveworkspace/subscription/testing';
import { inTurn, publishRunning } from '../run-publish';
import { closed, DAY, MINUTE, plainSite, timedWorld, type Outside } from './timed-world';

vi.mock('../../accounts/notify', async (original) => ({
  ...(await original<typeof import('../../accounts/notify')>()),
  notifyRecipients: async (_env: unknown, ids: string[]) =>
    new Map(ids.map((id) => [id, `${id}@example.com`])),
}));

let outside: Outside;
beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse('2026-12-01T10:00:00Z'), toFake: ['Date'] });
  outside = { author: 200, mail: [], fail: null };
  for (const level of ['info', 'debug', 'warn', 'error'] as const)
    vi.spyOn(console, level).mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const UP = '2026-12-17T09:00:00Z';
const DOWN = '2027-01-02T07:00:00Z';

describe('up and down', () => {
  it('goes up on its day and comes down on the other, in one publish each', async () => {
    const s = await timedWorld(outside);
    await s.go();
    await s.rule(closed());
    expect(await s.card()).toMatchObject({
      state: 'coming',
      from: Date.parse(UP),
      until: Date.parse(DOWN),
    });
    const before = await s.page('menu/index.html');
    await s.at(UP);
    expect(s.builds()).toHaveLength(2);
    for (const path of ['index.html', 'menu/index.html', '404.html'])
      expect(await s.page(path), path).toContain('We’re closed for Christmas.');
    expect(await s.page('menu/index.html')).toContain('Closed for Christmas</p>');
    expect(await s.card()).toMatchObject({
      state: 'showing',
      until: Date.parse(DOWN),
      parts: [
        { kind: 'notice' },
        { kind: 'text', was: 'Tuesday to Sunday', now: 'Closed for Christmas' },
      ],
    });
    await s.at(DOWN);
    expect(s.builds()).toHaveLength(3);
    // As it was, but for the build's own id in nothing: the page is byte for byte the published one.
    expect(await s.page('menu/index.html')).toBe(before);
    expect(await s.card()).toMatchObject({ state: 'down', downAt: expect.any(Number) });
    expect((await s.status()).history.map((b) => b.timed?.did)).toEqual(['down', 'up', undefined]);
    expect(s.runs().map((r) => r.result)).toEqual(['done', 'done']);
  });

  it('never publishes anyone’s unfinished edits, going up or coming down', async () => {
    const s = await timedWorld(outside);
    await s.go();
    await s.rule(closed());
    s.words('hours', 'HALF DONE');
    s.edit((site) => void (site.pages[0]!.title = 'HALF DONE'));
    const waiting = (await s.status()).changes;
    await s.at(UP);
    const html = () =>
      [...s.objects.entries()]
        .filter(([k]) => !k.includes('/_host/'))
        .map(([, o]) => new TextDecoder().decode(o.body))
        .join('');
    expect(html()).toContain('We’re closed for Christmas.');
    expect(html()).not.toContain('HALF DONE');
    // Still waiting, and still counted: the rule's publish is nobody's.
    expect((await s.status()).changes).toBe(waiting);
    await s.at(DOWN);
    expect(html()).not.toContain('HALF DONE');
    expect((await s.status()).changes).toBe(waiting);
  });

  it('keeps an edit published during it: covered while it is up, there when it is down', async () => {
    const s = await timedWorld(outside);
    await s.go();
    await s.rule(closed());
    await s.at(UP);
    s.words('hours', 'Wednesday to Sunday');
    await s.go();
    expect(await s.page('menu/index.html')).toContain('Closed for Christmas</p>');
    expect(await s.page('menu/index.html')).not.toContain('Wednesday to Sunday');
    expect((await s.card())!.parts[1]).toMatchObject({ was: 'Wednesday to Sunday' });
    await s.at(DOWN);
    expect(await s.page('menu/index.html')).toContain('Wednesday to Sunday');
    expect(await s.page()).not.toContain('closed for Christmas');
  });

  it('shows a person’s own words at once when they choose, and leaves the rest up', async () => {
    const s = await timedWorld(outside);
    await s.go();
    await s.rule(closed());
    await s.at(UP);
    s.words('hours', 'Open on the 28th');
    await s.go({ mine: ['menu1/hours/text'] });
    expect(await s.page('menu/index.html')).toContain('Open on the 28th');
    expect(await s.page('menu/index.html')).toContain('We’re closed for Christmas.');
    expect((await s.card())!.parts[1]).toMatchObject({ mine: true });
    // And from then on, whoever publishes.
    await s.go();
    expect(await s.page('menu/index.html')).toContain('Open on the 28th');
  });

  it('shows the last of two to go up, and the other again when it is down', async () => {
    const s = await timedWorld(outside);
    await s.go();
    const part = (text: string) => [{ kind: 'change_part', section: 'menu1', node: 'hours', text }];
    await s.rule({
      name: 'Winter Hours',
      trigger: closed({ on: '2026-12-10', until: { on: '2027-02-01', at: '09:00' } }).trigger,
      steps: part('Winter hours'),
    });
    await s.rule({ ...closed(), steps: part('Closed') });
    await s.at('2026-12-10T09:00:00Z');
    expect(await s.page('menu/index.html')).toContain('Winter hours');
    await s.at(UP);
    expect(await s.page('menu/index.html')).toContain('>Closed<');
    const cards = (await s.status()).timed!;
    expect(cards.map((c) => c.overlaps?.[0]?.name).sort()).toEqual([
      'Closed for the Holidays',
      'Winter Hours',
    ]);
    await s.at(DOWN);
    expect(await s.page('menu/index.html')).toContain('Winter hours');
    await s.at('2027-02-01T09:00:00Z');
    expect(await s.page('menu/index.html')).toContain('Tuesday to Sunday');
  });
});

describe('dates and time zones', () => {
  it('comes every year, across the year’s end, in the rule’s own zone as the clocks change', async () => {
    const s = await timedWorld(outside);
    await s.go();
    // Summer time in London: 09:00 there is 08:00 UTC, and 29 February runs on the 28th.
    await s.rule({
      name: 'Leap',
      trigger: closed({
        on: '2028-02-29',
        at: '09:00',
        until: { on: '2028-03-27', at: '09:00' },
        yearly: true,
      }).trigger,
      steps: closed().steps.slice(0, 1),
    });
    await s.at('2028-02-29T09:00:00Z');
    expect((await s.card())!.state).toBe('showing');
    await s.at('2028-03-27T07:59:00Z');
    expect((await s.card())!.state).toBe('showing');
    await s.at('2028-03-27T08:00:00Z');
    expect((await s.card())!.state).toBe('down');
    await s.at('2029-02-28T09:00:00Z');
    expect(await s.card()).toMatchObject({
      state: 'showing',
      until: Date.parse('2029-03-27T08:00:00Z'),
    });
  });

  it('asks its owner a week before it goes up again, and never before its first time', async () => {
    const s = await timedWorld(outside);
    await s.go();
    const made = await s.rule(closed({ yearly: true }));
    await s.at('2026-12-12T10:00:00Z');
    expect(outside.mail).toEqual([]);
    expect((await s.card())!.check).toBeUndefined();
    await s.at(UP);
    await s.at(DOWN);
    await s.at('2027-12-10T09:00:00Z');
    expect(outside.mail).toEqual([
      {
        to: 'user_ana@example.com',
        subject: expect.stringContaining('goes up again on 17 Dec 2027'),
      },
    ]);
    expect(await s.card()).toMatchObject({ state: 'coming', check: true });
    await s.publish('POST', `/timed/${made.id}/right`, {});
    expect((await s.card())!.check).toBeUndefined();
    // Once for each year.
    await s.at('2027-12-11T09:00:00Z');
    expect(outside.mail).toHaveLength(1);
    await s.at('2027-12-17T09:00:00Z');
    expect((await s.card())!.state).toBe('showing');
  });

  it('goes up at once when it is saved inside its own dates', async () => {
    const s = await timedWorld(outside);
    vi.setSystemTime(Date.parse('2026-12-20T10:00:00Z'));
    await s.go();
    await s.rule(closed());
    await s.at('2026-12-20T10:00:05Z', 5);
    expect((await s.card())!.state).toBe('showing');
    // Nothing failed: it was made after its start, so it isn't late for it.
    expect((await s.card())!.lateMs).toBeLessThan(MINUTE);
    expect(s.runs()).toHaveLength(1);
  });
});

describe('failures', () => {
  it('ends the reason with one full stop before saying it tries again', async () => {
    const s = await timedWorld(outside);
    await s.go();
    const made = await s.rule(closed());
    outside.fail = 'storage is down';
    await s.at(UP);
    const again = await s.publish('POST', `/timed/${made.id}/up`);
    expect((await again.json<{ message: string }>()).message).toMatch(
      /live site\. It is tried again/,
    );
  });

  it('is tried again every 20 minutes, tells the owner once, and says how late it was', async () => {
    const s = await timedWorld(outside);
    await s.go();
    await s.rule(closed());
    outside.fail = 'storage is down';
    await s.at(UP);
    expect(await s.card()).toMatchObject({ state: 'trying', tries: 1 });
    await s.at('2026-12-17T09:20:10Z');
    expect(await s.card()).toMatchObject({ state: 'trying', tries: 2 });
    expect(outside.mail.map((m) => m.subject)).toEqual(['“Closed for the Holidays” isn’t up yet']);
    expect(await s.page()).not.toContain('closed for Christmas');
    outside.fail = null;
    await s.at('2026-12-17T09:40:20Z');
    const card = (await s.card())!;
    expect(card.state).toBe('showing');
    expect(card.lateMs).toBeGreaterThan(39 * MINUTE);
    expect(card).not.toHaveProperty('reason');
  });

  it('stops trying after a day, and can be put up by hand while its end is ahead', async () => {
    const s = await timedWorld(outside);
    await s.go();
    const made = await s.rule(closed());
    outside.fail = 'down';
    for (let t = Date.parse(UP); t < Date.parse(UP) + DAY + 30 * MINUTE; t += 21 * MINUTE)
      await s.at(t, 1);
    expect(await s.card()).toMatchObject({ state: 'missed', canPutUp: true });
    expect(outside.mail.at(-1)!.subject).toContain('never went up');
    const builds = s.builds().length;
    await s.at('2026-12-20T09:00:00Z');
    expect(s.builds()).toHaveLength(builds);
    outside.fail = null;
    expect((await s.publish('POST', `/timed/${made.id}/up`, {})).status).toBe(200);
    expect((await s.card())!.state).toBe('showing');
    await s.at(DOWN);
    expect((await s.card())!.state).toBe('down');
  });

  it('never goes up later than its own end', async () => {
    const s = await timedWorld(outside);
    await s.go();
    await s.rule(closed({ until: { on: '2026-12-17', at: '10:00' } }));
    outside.fail = 'down';
    await s.at(UP);
    outside.fail = null;
    await s.at('2026-12-17T10:05:00Z');
    expect((await s.card())!.state).toBe('missed');
    expect((await s.card())!.canPutUp).toBeUndefined();
    expect(await s.page()).not.toContain('closed for Christmas');
  });

  it('tries to come down with no end, telling the owner each day', async () => {
    const s = await timedWorld(outside);
    await s.go();
    await s.rule(closed());
    await s.at(UP);
    outside.fail = 'down';
    await s.at(DOWN);
    expect(await s.card()).toMatchObject({ state: 'stuck', tries: 1 });
    for (let d = 0; d < 3; d += 1) await s.at(Date.parse(DOWN) + d * DAY + 60 * MINUTE);
    expect(outside.mail.filter((m) => m.subject.includes('still showing'))).toHaveLength(3);
    outside.fail = null;
    await s.at(Date.parse(DOWN) + 5 * DAY);
    expect((await s.card())!.state).toBe('down');
    expect(await s.page()).not.toContain('closed for Christmas');
  });

  it('still comes down when its next time round fails to go up over it', async () => {
    const s = await timedWorld(outside);
    await s.go();
    const made = await s.rule(closed());
    await s.at(UP);
    outside.fail = 'down';
    await s.at(DOWN);
    expect((await s.card())!.state).toBe('stuck');
    const rule = s.room.automations.store.get(made.id)!;
    const parts = [{ kind: 'notice' as const, notice: { words: 'Something newer' } }];
    const out = await s.room.timed.put(rule, { moment: Date.now(), parts });
    expect(out.ok).toBe(false);
    expect((await s.card())!.state).toBe('stuck');
    outside.fail = null;
    await s.at(Date.now() + 21 * MINUTE);
    expect(await s.page()).not.toContain('closed for Christmas');
    expect(await s.page()).not.toContain('Something newer');
    expect((await s.card())!.state).toBe('down');
  });

  it('is written down before the next publish has its turn', async () => {
    const s = await timedWorld(outside);
    await s.go();
    const made = await s.rule(closed({ until: undefined }));
    const rule = s.room.automations.store.get(made.id)!;
    const parts = [{ kind: 'notice' as const, notice: { words: 'We’re closed' } }];
    let seen: number | null = null;
    const up = s.room.timed.put(rule, { moment: Date.now(), parts });
    // Queued behind it the moment it starts.
    for (let i = 0; i < 20_000 && !publishRunning(DOC); i += 1)
      await (i % 50 ? Promise.resolve() : new Promise(setImmediate));
    expect(publishRunning(DOC)).toBe(true);
    const next = inTurn(DOC, async () => {
      seen = (await s.room.timed.partsFor([])).length;
    });
    await Promise.all([up, next]);
    expect(seen).toBe(1);
  });

  it('comes down past the rules’ share and the site’s whole hour', async () => {
    const s = await timedWorld(outside);
    await s.go();
    await s.rule(closed());
    await s.at(UP);
    const insert = s.db.prepare(
      "INSERT INTO publish_builds (id, at, by, kind, pages, bytes, manifest, kept, rule) VALUES (?, ?, 'u', 'publish', 1, 1, '{}', 0, 'livesites:x:y')",
    );
    for (let i = 0; i < 70; i += 1) insert.run(`x${i}`, Date.parse(DOWN) - i);
    await s.at(DOWN);
    expect((await s.card())!.state).toBe('down');
  });

  it('leaves out a part deleted since, puts the rest up, and pauses with nothing left', async () => {
    const s = await timedWorld(outside);
    await s.go();
    const both = await s.rule(closed());
    const only = await s.rule({
      name: 'Only Hours',
      trigger: closed().trigger,
      steps: closed().steps.slice(1),
    });
    s.edit((site) => {
      const menu = site.sections.find((x) => x.id === 'menu1')!;
      menu.root.children = menu.root.children!.filter((c) => c.id !== 'hours');
    });
    await s.go();
    await s.at(UP);
    const cards = new Map((await s.status()).timed!.map((c) => [c.rule, c]));
    expect(cards.get(both.id)).toMatchObject({
      state: 'showing',
      parts: [{ kind: 'notice' }, { gone: true }],
    });
    expect(cards.get(only.id)).toMatchObject({ state: 'gone', parts: [{ gone: true }] });
    expect(s.room.automations.store.get(only.id)).toMatchObject({
      enabled: false,
      paused: { reason: 'What it changes was deleted from the site' },
    });
  });

  it('never stops a person’s publish: one it would break goes without it', async () => {
    const s = await timedWorld(outside);
    await s.go();
    await s.rule({
      ...closed(),
      steps: [
        {
          kind: 'show_notice',
          words: 'Closed',
          link: { words: 'Menu', to: { kind: 'url', url: '/menu' } },
        },
      ],
    });
    await s.at(UP);
    expect(await s.page()).toContain('>Menu</a>');
    // The page the notice links to goes, so the two together have a broken link.
    s.edit((site) => void (site.pages = site.pages.filter((p) => p.id !== 'menu')));
    s.edit((site) => void (site.sections = site.sections.filter((x) => x.pageId !== 'menu')));
    s.edit((site) => {
      const text = JSON.stringify(site.sections).replaceAll(
        '{"kind":"page","pageId":"menu"}',
        '{"kind":"page","pageId":"visit"}',
      );
      site.sections = JSON.parse(text) as typeof site.sections;
    });
    await s.go();
    expect(await s.page()).not.toContain('ls-topbar');
    expect((await s.card())!.state).toBe('trying');
  });
});

describe('what becomes of the rule', () => {
  it('comes down when it is turned off or deleted, and goes up again when turned on in time', async () => {
    const s = await timedWorld(outside);
    await s.go();
    const made = await s.rule(closed());
    await s.at(UP);
    await s.turn(made.id, false);
    await s.at('2026-12-18T09:00:00Z');
    expect(await s.page()).not.toContain('closed for Christmas');
    await s.turn(made.id, true);
    await s.at('2026-12-19T09:00:00Z', 5);
    expect(await s.page()).toContain('closed for Christmas');
    await s.send('DELETE', `/api/sites/${DOC}/automations/${made.id}`);
    await s.at('2026-12-20T09:00:00Z');
    expect(await s.page()).not.toContain('closed for Christmas');
    expect((await s.status()).timed).toBeUndefined();
  });

  it('still comes down on time when its author lost access and it was paused', async () => {
    const s = await timedWorld(outside);
    await s.go();
    const made = await s.rule(closed());
    await s.at(UP);
    s.room.automations.store.pauseNow(made.id, 'lost access', Date.now());
    outside.author = 403;
    await s.at('2026-12-18T09:00:00Z');
    expect(await s.page()).toContain('closed for Christmas');
    await s.at(DOWN);
    expect(await s.page()).not.toContain('closed for Christmas');
  });

  it('shows an edit made while it is up, and comes down when its dates no longer hold', async () => {
    const s = await timedWorld(outside);
    await s.go();
    const made = await s.rule(closed());
    await s.at(UP);
    vi.setSystemTime(Date.parse('2026-12-18T09:00:00Z'));
    await s.save(made.id, { steps: [{ kind: 'show_notice', words: 'Back on 4 January.' }] });
    await s.at('2026-12-18T09:00:05Z');
    expect(await s.page()).toContain('Back on 4 January.');
    expect(await s.page('menu/index.html')).toContain('Tuesday to Sunday');
    await s.save(made.id, {
      trigger: closed({ until: { on: '2027-01-04', at: '07:00' } }).trigger,
    });
    await s.at(DOWN);
    expect((await s.card())!.state).toBe('showing');
    await s.save(made.id, {
      trigger: closed({ on: '2027-06-01', until: { on: '2027-06-08', at: '07:00' } }).trigger,
    });
    await s.at('2027-01-02T08:00:00Z');
    expect(await s.page()).not.toContain('Back on 4 January.');
  });

  it('is taken down by hand, and stays down', async () => {
    const s = await timedWorld(outside);
    await s.go();
    const made = await s.rule(closed());
    await s.at(UP);
    expect((await s.publish('POST', `/timed/${made.id}/down`, {})).status).toBe(200);
    expect(await s.page()).not.toContain('closed for Christmas');
    await s.at('2026-12-18T09:00:00Z');
    await s.at(DOWN);
    expect(s.builds()).toHaveLength(3);
    expect((await s.status()).history[0]).toMatchObject({ timed: { did: 'down' } });
  });
});

describe('a site that can’t take it yet', () => {
  it('waits for a site never published, and goes up with it', async () => {
    const s = await timedWorld(outside);
    await s.rule(closed());
    expect(await s.card()).toMatchObject({ state: 'waiting', waits: 'not_live' });
    await s.at(UP);
    expect(s.runs()[0]).toMatchObject({ result: 'skipped', reason: 'Your site isn’t live yet' });
    vi.setSystemTime(Date.parse('2026-12-18T09:00:00Z'));
    await s.go();
    await s.at('2026-12-18T09:00:05Z');
    expect(await s.page()).toContain('closed for Christmas');
  });

  it('asks for one publish where no copy was kept', async () => {
    const s = await timedWorld(outside);
    await s.go();
    s.objects.delete(`sites/${DOC}/${await s.buildId()}/_host/published.json`);
    await s.rule(closed());
    await s.at(UP);
    expect(await s.card()).toMatchObject({ state: 'waiting', waits: 'no_copy' });
    await s.go();
    await s.at('2026-12-17T10:00:00Z');
    expect((await s.card())!.state).toBe('showing');
  });

  it('waits for a part that was added but never published, rather than calling it deleted', async () => {
    const s = await timedWorld(outside);
    await s.go();
    s.edit((site) => {
      const root = site.sections.find((x) => x.id === 'menu1')!.root;
      root.children!.push({ id: 'new1', type: 'text', props: { text: 'Order by Friday' } });
    });
    await s.rule({
      name: 'Orders',
      trigger: closed().trigger,
      steps: [{ kind: 'change_part', section: 'menu1', node: 'new1', text: 'Orders are closed' }],
    });
    await s.at(UP);
    expect(await s.card()).toMatchObject({ state: 'waiting', waits: 'no_copy' });
    expect(s.runs()[0]).toMatchObject({ result: 'skipped' });
    await s.go();
    await s.at('2026-12-17T10:00:00Z');
    expect((await s.card())!.state).toBe('showing');
    expect(await s.page('menu/index.html')).toContain('Orders are closed');
  });

  it('comes back from Unpublish without what ended meanwhile', async () => {
    const s = await timedWorld(outside);
    await s.go();
    await s.rule(closed());
    await s.at(UP);
    await s.publish('POST', '/unpublish');
    expect((await s.card())!.state).toBe('waiting');
    await s.at(DOWN);
    await s.go();
    expect(await s.page()).not.toContain('closed for Christmas');
    expect((await s.card())!.state).toBe('down');
  });

  it('comes back from the Trash without what ended meanwhile', async () => {
    const s = await timedWorld(outside);
    await s.go();
    await s.rule(closed());
    await s.at(UP);
    const stand = (trashed: boolean) =>
      s.room.takeStanding(DOC, { archived: false, trashed, at: Date.now() });
    await stand(true);
    await s.registry.api.trash(DOC);
    await s.at(DOWN);
    await stand(false);
    await s.registry.api.untrash(DOC);
    await s.room.timedOwed(DOC);
    await s.at('2027-01-05T09:00:00Z');
    expect(await s.page()).not.toContain('closed for Christmas');
  });
});

describe('an archived site', () => {
  const archive = (s: Awaited<ReturnType<typeof timedWorld>>, archived: boolean) =>
    s.room.takeStanding(DOC, { archived, trashed: false, at: Date.now() });

  it('still comes down on its day, as the site is still live', async () => {
    const s = await timedWorld(outside);
    await s.go();
    await s.rule(closed());
    await s.at(UP);
    await archive(s, true);
    await s.room.timedOwed(DOC);
    await s.at('2026-12-20T09:00:00Z');
    expect(await s.page()).toContain('closed for Christmas');
    outside.fail = 'down';
    await s.at(DOWN);
    expect(await s.page()).toContain('closed for Christmas');
    outside.fail = null;
    await s.at(Date.parse(DOWN) + 21 * MINUTE);
    expect(await s.page()).not.toContain('closed for Christmas');
  });

  it('puts nothing up until it is brought back', async () => {
    const s = await timedWorld(outside);
    await s.go();
    await s.rule(closed());
    await archive(s, true);
    await s.at(UP);
    await s.at('2026-12-18T09:00:00Z');
    expect(await s.page()).not.toContain('closed for Christmas');
    expect(s.builds()).toHaveLength(1);
  });
});

describe('roll back', () => {
  it('keeps what is up now on an older version, and never brings an old closure back', async () => {
    const s = await timedWorld(outside);
    await s.go();
    const first = (await s.buildId())!;
    await s.rule(closed());
    await s.at(UP);
    s.words('hours', 'Every day');
    await s.go();
    const during = (await s.buildId())!;
    const back = (id: string) => s.publish('POST', '/rollback', { buildId: id });
    expect((await back(first)).status).toBe(200);
    expect(await s.page('menu/index.html')).toContain('Closed for Christmas</p>');
    await s.at(DOWN);
    // The first version's own words, not the later publish's.
    expect(await s.page('menu/index.html')).toContain('Tuesday to Sunday');
    // A version published while it was up comes back without it.
    expect((await back(during)).status).toBe(200);
    expect(await s.page('menu/index.html')).toContain('Every day');
    expect(await s.page()).not.toContain('closed for Christmas');
    expect((await s.status()).history[0]).toMatchObject({ kind: 'rollback', ofBuild: during });
  });

  it('is the instant switch it always was with nothing up', async () => {
    const s = await timedWorld(outside);
    await s.go();
    const first = (await s.buildId())!;
    s.words('hours', 'Every day');
    await s.go();
    const files = s.objects.size;
    await s.publish('POST', '/rollback', { buildId: first });
    expect(await s.buildId()).toBe(first);
    expect(s.objects.size).toBe(files);
  });

  it('refuses a version from before copies were kept while something is up', async () => {
    const s = await timedWorld(outside);
    await s.go();
    const first = (await s.buildId())!;
    s.words('hours', 'Every day');
    await s.go();
    await s.rule(closed());
    await s.at(UP);
    s.objects.delete(`sites/${DOC}/${first}/_host/published.json`);
    const res = await s.publish('POST', '/rollback', { buildId: first });
    expect(res.status).toBe(409);
    expect(await s.page()).toContain('closed for Christmas');
  });

  it('never pushes a person’s versions out with its own', async () => {
    const s = await timedWorld(outside);
    await s.go();
    const first = (await s.buildId())!;
    const made = await s.rule({ trigger: { kind: 'manual' }, steps: closed().steps });
    for (let i = 0; i < 7; i += 1) {
      await s.send('POST', `/api/sites/${DOC}/automations/${made.id}/run`, {});
      await s.publish('POST', `/timed/${made.id}/down`, {});
    }
    expect(s.builds().find((b) => b['id'] === first)!['kept']).toBe(1);
    expect(s.builds().filter((b) => b['timed'] && b['kept'] === 1).length).toBeLessThanOrEqual(4);
  });
});

describe('runs', () => {
  const pro = () => {
    const sub = fakeSubscription({ 't:my_user_ana': 'free' });
    return {
      sub,
      extra: { PRO_ENABLED: 'true', SUBSCRIPTION_KEY: 'key', SUBSCRIPTION: sub.fetcher } as never,
      spent: () => sub.to('spend').filter((c) => c['meter'] === 'automationRuns'),
    };
  };

  it('takes both as it goes up, so a month used up since never leaves it showing', async () => {
    const { spent, extra } = pro();
    const s = await timedWorld(outside, { extra });
    await s.go();
    await s.rule(closed());
    await s.at(UP);
    expect(spent().map((c) => c['n'] ?? c['amount'] ?? 1)).toEqual([2]);
    await s.at(DOWN);
    expect(spent()).toHaveLength(1);
    expect((await s.card())!.state).toBe('down');
  });

  it('never goes up with too few left, says why, and can be put up by hand later', async () => {
    const { sub, extra } = pro();
    const s = await timedWorld(outside, { extra });
    await s.go();
    await s.rule(closed());
    // One run left, where it takes two.
    sub.spent.set('t:my_user_ana:automationRuns', 249);
    await s.at(UP);
    expect(await s.page()).not.toContain('closed for Christmas');
    expect(await s.card()).toMatchObject({
      state: 'missed',
      reason: expect.stringMatching(/runs/i),
      canPutUp: true,
    });
  });
});

it('leaves a site with no timed change exactly as it was', async () => {
  const s = await timedWorld(outside, { site: plainSite });
  await s.go();
  expect(s.room.timed.at).toBeNull();
  expect(await s.page()).not.toContain('ls-topbar');
  expect(s.rows('SELECT manifest FROM publish_builds')[0]!['manifest']).not.toContain('laid');
});
