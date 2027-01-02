// Every ready-made rule from start to finish (docs/specs/013-workspace/automations.md "Templates"): started from its
// answers as the gallery and an agent start one, saved through the site's own route, its moment made on a real site in
// its real room, and what it does read back: on the live site, in an inbox, in a channel, on a plan. Then who may turn
// one on.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SITE_TEMPLATES } from '@livesites/design/automations';
import type { SectionSource, Site, SiteNode } from '@livesites/design/site';
import { startTemplate } from '@liveworkspace/automations/item';
import { contactSite, newId, answers as visitorAnswers } from '../../enquiries/testing';
import { MINUTE, outside, world, type World } from '../../publish/test-sources-world';
import { ANA, BEN, DOC, type Who } from './test-automation-world';
import { shownChanged } from './site-sources';

const address = (id: string) => `${id}@example.com`;
vi.mock('../../accounts/notify', async (original) => ({
  ...(await original<typeof import('../../accounts/notify')>()),
  notifyRecipients: async (_env: unknown, ids: readonly string[]) =>
    new Map(ids.map((id) => [id, `${id}@example.com`])),
  teamPeople: async () => [
    { status: 'joined', userId: 'user_ana', name: 'Ana Costa' },
    { status: 'joined', userId: 'user_ben', name: 'Ben Ito' },
  ],
}));
vi.mock('../../accounts/people', async (original) => ({
  ...(await original<typeof import('../../accounts/people')>()),
  emailOf: async (_env: unknown, id: string) => `${id}@example.com`,
  emailsOf: async (_env: unknown, ids: Iterable<string>) =>
    new Map([...ids].map((id) => [id, `${id}@example.com`])),
}));
vi.mock('@liveworkspace/index-app', async (original) => ({
  ...(await original<typeof import('@liveworkspace/index-app')>()),
  accountsAllowance: () => async (asked: { count: number }) => asked.count,
}));

const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const BASE = `/api/sites/${DOC}`;
// What every rule is told of the site it is for.
const ITEM = {
  tabs: [{ id: 't1', name: 'Site' }],
  people: [
    { id: ANA, name: 'Ana Costa' },
    { id: BEN, name: 'Ben Ito' },
  ],
  timeZone: 'UTC',
};

// What reached the other apps and the channels.
type Push = { text?: string; webhookId?: string; step?: Record<string, unknown> };
let channel: Push[];
let steps: Record<string, unknown>[];
let cards: Record<string, unknown>[];
/** The plan the site shows, as liveplanner answers it: each card and its column. */
let plan: { id: string; title: string; status: string }[];

const PLAN_SOURCE = {
  kind: 'cards',
  app: 'liveplanner',
  itemId: 'menu',
  name: 'Specials',
  sort: 'board',
  count: 0,
  show: 'board',
} as SectionSource;

/** The world of connected-content tests, with a part a rule can name, channels, AI, and a plan. */
async function start(): Promise<World> {
  const w = await world();
  const inner = globalThis.fetch;
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const req = new Request(input instanceof Request ? input : String(input), init);
    const url = new URL(req.url);
    const body = async <T>() => (await req.clone().json()) as T;
    if (url.pathname.endsWith('/automation-sends')) {
      const { sends, check } = await body<{ sends: (Push & { key: string })[]; check?: true }>();
      if (!check) channel.push(...sends);
      return Response.json({ results: sends.map(({ key }) => ({ key, queued: true })) });
    }
    if (url.pathname.endsWith('/automation-steps')) {
      steps.push((await body<{ step: Record<string, unknown> }>()).step);
      return Response.json({ ok: true, text: 'Done' });
    }
    if (url.hostname === 'plan.test')
      return url.pathname.endsWith('/plan')
        ? Response.json({
            types: [{ id: 'dish', custom: [] }],
            statuses: [
              { status: 'on', name: 'Available' },
              { status: 'out', name: 'Sold Out' },
            ],
          })
        : Response.json({
            items: plan.map((c) => ({
              id: c.id,
              type: 'dish',
              fields: { title: c.title, status: c.status },
            })),
          });
    return inner(input, init);
  });
  Object.assign(w.room.roomEnv!, {
    LIVEPLANNER_API_ORIGIN: 'https://plan.test',
    LIVEPLANNER_KEY: 'k',
    LIVEPLANNER_API: {
      fetch: async (req: Request) => {
        const body = await req.json<Record<string, unknown>>();
        if (!body['check']) cards.push(body);
        return new Response('{}', { status: body['check'] ? 200 : 201 });
      },
    },
    AI: {
      run: async () => ({ response: JSON.stringify({ summary: 'A bakery by the harbour.' }) }),
    },
  });
  // A team's site, so there are two people a rule may name.
  w.db.exec("UPDATE site SET team_id = 'team_1'");
  await w.save((site) => {
    site.sections
      .find((s) => s.id === 'menu1')!
      .root.children!.push(
        { id: 'hours', type: 'text', props: { text: 'Tuesday to Sunday' } },
        {
          id: 'book',
          type: 'button',
          props: { text: 'Book Now', link: { kind: 'url', url: 'https://tickets.example' } },
        },
      );
    site.sections.push({ ...contactSite({ form: {} }).sections[0]!, pageId: site.pages[0]!.id });
  });
  // The form's own rule, as every form has: its emails would hide what a template sends.
  for (const { id } of w.room.automations.store.list())
    await w.send('DELETE', `${BASE}/automations/${id}`);
  await w.publish();
  w.sent.length = 0;
  // A moment later than what is live.
  vi.setSystemTime(Date.now() + 1000);
  return w;
}

/** A template turned on with these answers, as the gallery's Turn On and an agent's start both do. */
async function turnOn(w: World, id: string, answers: Record<string, unknown> = {}, who?: Who) {
  const template = SITE_TEMPLATES.find((t) => t.id === id)!;
  const started = startTemplate(template, ITEM, answers);
  if ('refused' in started) throw new Error(started.refused.message);
  return w.rule(started.body, who);
}

// ---- What happens on a site, and what came of it ----------------------------------------------------------------------

const now = () => Date.now() - Date.parse('2027-01-15T16:59:00Z');
/** The room's alarms at this much later than now. */
const later = (w: World, ms: number, times = 4) => w.at(now() + ms, times);
const until = (w: World, iso: string) =>
  w.at(Date.parse(iso) - Date.parse('2027-01-15T16:59:00Z'), 4);
const live = async (w: World) => {
  const build = await w.live();
  return [...w.objects]
    .filter(([path]) => path.includes(`/${build}/`) && path.endsWith('.html'))
    .map(([, o]) => new TextDecoder().decode(o.body))
    .join('\n');
};
const retitle = (w: World, words: string) =>
  w.save((site) => {
    const walk = (n: SiteNode): void => {
      if (n.id === 'hours') n.props.text = words;
      n.children?.forEach(walk);
    };
    site.sections.forEach((s) => s.root && walk(s.root));
  });
type Mail = { to: string; subject: string; html: string };
const mail = (w: World) => w.sent as Mail[];
/** What this template's own rule sent, apart from the rule a form has from the start. */
const mailOf = (w: World, name: string) =>
  mail(w).filter((m) => m.html.includes(`<strong>${name}</strong>`));
const visit = (w: World, msg = 'Two loaves, please') =>
  w.room.takeEnquiry(DOC, {
    id: newId(),
    section: 'form',
    page: 'Home',
    answers: visitorAnswers('form', { msg }),
  });
const snapshots = (w: World) => w.rows('SELECT name FROM snapshots').map((r) => String(r['name']));
const stored = (w: World) => JSON.stringify(w.stored().site);

const box = (over: object) => ({
  id: 'note',
  type: 'shape',
  shape: 'square',
  x: 0,
  y: 0,
  width: 120,
  height: 60,
  label: 'Hero',
  ...over,
});
const thread = (texts: string[], resolved = false) => ({
  commentThread: {
    resolved,
    comments: texts.map((text, i) => ({
      id: `c${i}`,
      text,
      createdAt: i + 1,
      authorId: BEN,
      authorName: 'Ben Ito',
      authorColor: '#111111',
    })),
  },
});
const job = (over: object) => ({
  action: {
    id: 'job1',
    name: 'Crop the photo',
    status: 'open',
    assignee: { userId: BEN, name: 'Ben Ito' },
    assignerId: ANA,
    assignerName: 'Ana Costa',
    createdAt: 1,
    updatedAt: 1,
    ...over,
  },
});
/** The page's comments and jobs, saved and then read where the outbox drains. */
async function discuss(w: World, over: object) {
  await w.save(() => {}, {}, { elements: [box(over)] });
  (w.room as { flushAt: number | null }).flushAt = Date.now();
  await later(w, 2000);
}
const part = (over: object = {}) => ({
  section: 'menu1',
  node: 'hours',
  text: 'Sold Out',
  ...over,
});
const target = (app: string, item: string) => ({ app, item, title: 'Team' });

// ---- Each template ---------------------------------------------------------------------------------------------------

const SLACK = { via: 'slack', webhook: 'w1', name: 'Launch' };
type Case = (w: World) => Promise<void>;
const CASES: Readonly<Record<string, Case>> = {
  'publish-friday': async (w) => {
    await turnOn(w, 'publish-friday');
    await retitle(w, 'Now open Mondays');
    await later(w, MINUTE);
    expect(await live(w)).toContain('Now open Mondays');
  },
  'publish-approved': async (w) => {
    await turnOn(w, 'publish-approved', { who: [{ person: BEN }] });
    await retitle(w, 'Now open Mondays');
    const yes = (approvalId: string, approverId: string) =>
      w.room.approvalGiven(DOC, { approvalId, approverId, approverName: 'Someone' });
    // Anyone else's yes is not the one it waits for.
    await yes('a1', ANA);
    await later(w, MINUTE);
    expect(await live(w)).not.toContain('Now open Mondays');
    await yes('a2', BEN);
    await later(w, MINUTE);
    expect(await live(w)).toContain('Now open Mondays');
  },
  'tell-me-live': async (w) => {
    await turnOn(w, 'tell-me-live');
    await retitle(w, 'Now open Mondays');
    await w.publish();
    await later(w, MINUTE);
    expect(mail(w)).toMatchObject([
      { to: address(ANA), subject: expect.stringMatching(/ is live$/) },
    ]);
    expect(mail(w)[0]!.html).toContain('harbour-loaf');
  },
  'changes-waiting': async (w) => {
    await turnOn(w, 'changes-waiting', { days: 2 });
    await retitle(w, 'Now open Mondays');
    await later(w, DAY);
    expect(mail(w)).toEqual([]);
    await later(w, 2 * DAY);
    expect(mail(w)).toMatchObject([{ subject: expect.stringContaining('nobody has published') }]);
  },
  'publish-tell': async (w) => {
    const rule = await turnOn(w, 'publish-tell', { who: [{ person: BEN }] });
    await retitle(w, 'Now open Mondays');
    const res = await w.send('POST', `${BASE}/automations/${rule.id}/run`, {});
    expect(await res.json()).toMatchObject({ run: { result: 'done' } });
    await later(w, MINUTE);
    expect(await live(w)).toContain('Now open Mondays');
    expect(snapshots(w)[0]).toMatch(/^Before publishing /);
    expect(steps).toMatchObject([{ kind: 'inbox_notice', to: [{ person: BEN }] }]);
  },
  'publish-webhook': async (w) => {
    const rule = await turnOn(w, 'publish-webhook');
    await retitle(w, 'Now open Mondays');
    const made = await w.send('POST', `${BASE}/automations/${rule.id}/secret`);
    const { secret } = await made.json<{ secret: string }>();
    const called = await w.room.incomingHook(DOC, rule.id, {
      body: new TextEncoder().encode('{}'),
      authorization: `Bearer ${secret}`,
      signature: null,
    });
    expect(called).toMatchObject({ status: 202 });
    await later(w, MINUTE);
    expect(await live(w)).toContain('Now open Mondays');
  },

  'enquiry-email': async (w) => {
    await turnOn(w, 'enquiry-email');
    await visit(w);
    await later(w, MINUTE);
    // Once, though the form's own rule goes to the owner too.
    expect(mail(w)).toMatchObject([{ to: address(ANA), replyTo: 'ada@example.com' }]);
    expect(mail(w)[0]!.html).toContain('Two loaves, please');
  },
  'enquiry-card': async (w) => {
    await turnOn(w, 'enquiry-card', {
      plan: { planId: 'p1', cardTypeId: 'lead', status: 'new' },
    });
    await visit(w);
    await later(w, MINUTE);
    expect(JSON.stringify(cards)).toContain('Two loaves, please');
  },
  'enquiry-slack': async (w) => {
    await turnOn(w, 'enquiry-slack', { channel: { via: 'slack', webhook: 'w1' } });
    await visit(w);
    await later(w, MINUTE);
    expect(channel).toMatchObject([
      { webhookId: 'w1', text: expect.stringContaining('Two loaves, please') },
    ]);
  },
  'enquiry-person': async (w) => {
    await turnOn(w, 'enquiry-person', {
      word: 'wedding',
      them: { person: BEN },
      rest: { owner: true },
    });
    await visit(w, 'A cake for our Wedding');
    await later(w, MINUTE);
    await visit(w, 'Two loaves, please');
    await later(w, MINUTE);
    // The form's own rule goes to the owner too.
    expect(mail(w).filter((m) => m.to === address(BEN))).toHaveLength(1);
    expect(
      mail(w)
        .map((m) => m.to)
        .sort(),
    ).toEqual([ANA, ANA, BEN].map(address));
  },
  'enquiry-follow': async (w) => {
    await turnOn(w, 'enquiry-follow', { wait: 24 });
    await visit(w);
    await later(w, HOUR);
    expect(mailOf(w, 'Follow Up if Nobody Has Replied')).toEqual([]);
    await later(w, DAY);
    expect(mailOf(w, 'Follow Up if Nobody Has Replied')).toMatchObject([
      { to: address(ANA), subject: 'Nobody has replied to this yet' },
    ]);
  },

  holidays: async (w) => {
    await turnOn(w, 'holidays', {
      dates: {
        on: '2027-02-01',
        at: '09:00',
        until: { on: '2027-02-05', at: '09:00' },
        yearly: true,
      },
      part: part({ text: 'Closed for the holidays' }),
    });
    await until(w, '2027-02-01T09:01:00Z');
    const up = await live(w);
    expect(up).toContain('We’re closed from 1 February and open again on 5 February.');
    expect(up).toContain('Closed for the holidays');
    await until(w, '2027-02-05T09:01:00Z');
    const down = await live(w);
    expect(down).not.toContain('We’re closed from');
    expect(down).toContain('Tuesday to Sunday');
  },
  sale: async (w) => {
    await turnOn(w, 'sale', {
      dates: { on: '2027-02-01', at: '09:00', until: { on: '2027-02-05', at: '09:00' } },
      words: 'A tenth off every loaf.',
    });
    await until(w, '2027-02-01T09:01:00Z');
    expect(await live(w)).toContain('A tenth off every loaf.');
    await until(w, '2027-02-05T09:01:00Z');
    expect(await live(w)).not.toContain('A tenth off every loaf.');
  },
  'event-finished': async (w) => {
    await turnOn(w, 'event-finished', {
      date: { on: '2027-02-01', at: '23:00' },
      part: { section: 'menu1', node: 'book', text: 'See You Next Year' },
    });
    expect(await live(w)).toContain('Book Now');
    await until(w, '2027-02-01T23:01:00Z');
    const page = await live(w);
    expect(page).toContain('See You Next Year');
    expect(page).not.toContain('Book Now');
    expect(mail(w)).toMatchObject([{ to: address(ANA) }]);
  },
  'summer-hours': async (w) => {
    await turnOn(w, 'summer-hours', { part: part({ text: 'Every day, 9am to 8pm' }) });
    await until(w, '2027-06-01T06:01:00Z');
    expect(await live(w)).toContain('Every day, 9am to 8pm');
    await until(w, '2027-09-01T06:01:00Z');
    expect(await live(w)).toContain('Tuesday to Sunday');
  },

  'republish-content': async (w) => {
    outside.opens[ANA]!.push('menu');
    plan = [{ id: 'rye', title: 'Rye Loaf', status: 'on' }];
    await w.connect(PLAN_SOURCE);
    await w.publish();
    await turnOn(w, 'republish-content');
    plan = [{ id: 'rye', title: 'Seeded Rye', status: 'on' }];
    await shownChanged(w.room, DOC, { source: 'menu' });
    await later(w, 6 * MINUTE);
    expect(w.pages()).toContain('Seeded Rye');
  },
  'update-from-plan': async (w) => {
    outside.opens[ANA]!.push('menu');
    plan = [
      { id: 'rye', title: 'Rye Loaf', status: 'on' },
      { id: 'bun', title: 'Bun', status: 'out' },
    ];
    await w.connect(PLAN_SOURCE);
    await w.publish();
    await turnOn(w, 'update-from-plan', {
      plan: { source: 'menu', moves: { to: 'Sold Out' } },
      part: part({ text: 'Sold Out Today' }),
    });
    await shownChanged(w.room, DOC, { source: 'menu' });
    await later(w, 6 * MINUTE);
    plan = plan.map((c) => ({ ...c, status: 'out' }));
    await shownChanged(w.room, DOC, { source: 'menu' });
    await later(w, 6 * MINUTE);
    // Words that came from a plan wait for a person's yes.
    expect(await live(w)).not.toContain('Sold Out Today');
    const [ask] = (await w.status()).asks!;
    expect(ask).toMatchObject({ state: 'waiting' });
    const yes = await w.send('POST', `${BASE}/publish/timed/asks/${ask!.id}`, { say: 'live' });
    expect(yes.status, await yes.clone().text()).toBeLessThan(300);
    await later(w, MINUTE);
    expect(await live(w)).toContain('Sold Out Today');
    await later(w, DAY + MINUTE);
    expect(await live(w)).not.toContain('Sold Out Today');
  },
  'share-news': async (w) => {
    await turnOn(w, 'share-news', { space: { target: target('livehuddle', 's1'), spaceTab: 'g' } });
    await retitle(w, 'Now open Mondays');
    await w.publish();
    await later(w, MINUTE);
    expect(steps).toMatchObject([
      { kind: 'space_post', text: expect.stringContaining('A bakery by the harbour.') },
    ]);
  },
  'month-record': async (w) => {
    await turnOn(w, 'month-record', { knowledgebase: target('liveknowledge', 'k1') });
    await until(w, '2027-02-01T09:01:00Z');
    expect(steps).toMatchObject([
      { kind: 'kb_page', body: expect.stringContaining('A bakery by the harbour.') },
    ]);
  },
  'still-current': async (w) => {
    await turnOn(w, 'still-current', { days: 30 });
    await later(w, 20 * DAY);
    expect(mail(w)).toEqual([]);
    await later(w, 12 * DAY);
    expect(mail(w)).toMatchObject([{ subject: expect.stringMatching(/still current\?$/) }]);
  },

  'problem-found': async (w) => {
    await turnOn(w, 'problem-found', { time: '08:00' });
    await until(w, '2027-01-16T08:01:00Z');
    expect(mail(w)).toEqual([]);
    await breakIt(w);
    await until(w, '2027-01-17T08:01:00Z');
    expect(mail(w)).toMatchObject([{ subject: expect.stringMatching(/has something to fix$/) }]);
  },
  'publish-failed': async (w) => {
    await turnOn(w, 'publish-failed', { channel: SLACK_ANSWER });
    await w.rule({
      name: 'Friday',
      trigger: { kind: 'scheduled', every: 'week', days: [5], at: '17:00' },
      steps: [{ kind: 'publish_site' }],
    });
    await breakIt(w);
    await later(w, MINUTE, 6);
    expect(channel).toMatchObject([{ webhookId: 'w1', text: expect.stringContaining('stopped') }]);
  },
  'weekly-summary': async (w) => {
    await turnOn(w, 'weekly-summary', { when: { days: [5], at: '17:00' } });
    await later(w, MINUTE);
    expect(mail(w)).toMatchObject([{ subject: expect.stringMatching(/^This week in /) }]);
    expect(mail(w)[0]!.html).toContain('A bakery by the harbour.');
  },
  'snapshot-friday': async (w) => {
    await turnOn(w, 'snapshot-friday');
    await later(w, MINUTE);
    expect(snapshots(w)).toMatchObject([expect.stringMatching(/^Week of /)]);
  },
  'snapshot-quiet': async (w) => {
    await turnOn(w, 'snapshot-quiet', { minutes: 30 });
    await retitle(w, 'Now open Mondays');
    await later(w, 31 * MINUTE);
    expect(snapshots(w)).toMatchObject([expect.stringMatching(/^After edits on /)]);
  },
  'reset-practice': async (w) => {
    const made = await w.send('POST', `${BASE}/snapshots`, { name: 'Clean' });
    const { snapshot } = await made.json<{ snapshot: { id: string } }>();
    await turnOn(w, 'reset-practice', { snapshot: snapshot.id });
    await retitle(w, 'Someone was here');
    expect(stored(w)).toContain('Someone was here');
    await until(w, '2027-01-16T00:01:00Z');
    expect(stored(w)).not.toContain('Someone was here');
  },

  'feedback-slack': async (w) => {
    await turnOn(w, 'feedback-slack', { channel: SLACK_ANSWER });
    await discuss(w, {});
    await discuss(w, thread(['Too dark']));
    expect(channel).toMatchObject([
      { webhookId: 'w1', text: expect.stringContaining('Ben Ito on ') },
    ]);
    expect(channel[0]!.text).toContain('Too dark');
  },
  'feedback-done': async (w) => {
    await turnOn(w, 'feedback-done');
    await discuss(w, thread(['Too dark']));
    await discuss(w, thread(['Too dark'], true));
    expect(steps).toMatchObject([
      {
        kind: 'inbox_notice',
        to: [{ person: ANA }],
        text: expect.stringContaining('is dealt with'),
      },
    ]);
  },
  'thread-sorted': async (w) => {
    await turnOn(w, 'thread-sorted');
    await discuss(w, thread(['Too dark']));
    await discuss(w, thread(['Too dark'], true));
    expect(steps).toMatchObject([{ kind: 'inbox_notice', to: [{ person: ANA }, { person: BEN }] }]);
  },
  'jobs-plan': async (w) => {
    await turnOn(w, 'jobs-plan', {
      plan: { target: target('liveplanner', 'p1'), board: 'b1', column: 'To Do' },
    });
    await discuss(w, {});
    await discuss(w, job({}));
    expect(steps).toMatchObject([
      { kind: 'plan_card', column: 'To Do', title: 'Crop the photo', assignee: 'Ben Ito' },
    ]);
  },
  'job-done': async (w) => {
    await turnOn(w, 'job-done');
    await discuss(w, job({}));
    await discuss(w, job({ status: 'done', updatedAt: 2 }));
    expect(steps).toMatchObject([
      {
        kind: 'inbox_notice',
        to: [{ person: ANA }],
        text: expect.stringContaining('“Crop the photo”'),
      },
    ]);
  },
  'welcome-editors': async (w) => {
    await turnOn(w, 'welcome-editors', { words: 'Hello {{person}}, be bold.' });
    await w.room.joined(DOC, 'user_cat', 'view');
    await later(w, MINUTE);
    expect(mailOf(w, 'Welcome New Editors')).toEqual([]);
    await w.room.joined(DOC, BEN, 'edit');
    await later(w, MINUTE);
    expect(mailOf(w, 'Welcome New Editors')).toMatchObject([
      { to: address(BEN), subject: expect.stringMatching(/^Welcome/) },
    ]);
    expect(mailOf(w, 'Welcome New Editors')[0]!.html).toContain('be bold.');
  },
  'access-slack': async (w) => {
    await turnOn(w, 'access-slack', { channel: SLACK_ANSWER });
    await w.room.accessRequested(DOC, { id: BEN, name: 'Ben Ito', requestId: 'r1' });
    await later(w, MINUTE);
    expect(channel).toMatchObject([{ text: expect.stringContaining('Ben Ito asked for access') }]);
  },
  'agent-edits': async (w) => {
    await turnOn(w, 'agent-edits');
    const res = await w.send(
      'POST',
      `${BASE}/tabs/t1/site`,
      { changes: [{ op: 'start', template: 'saas', replace: true }] },
      { token: { name: 'Deploy Bot' } },
    );
    expect(res.status).toBe(200);
    await later(w, MINUTE);
    expect(mail(w)).toMatchObject([{ subject: expect.stringMatching(/^Deploy Bot changed /) }]);
  },
  'version-notes': async (w) => {
    await turnOn(w, 'version-notes', {
      document: { target: target('livedocuments', 'd1'), docTemplate: 'blank' },
    });
    await w.send('POST', `${BASE}/snapshots`, { name: 'Signed off' });
    await later(w, MINUTE);
    expect(steps).toMatchObject([{ kind: 'doc_tab', target: { item: 'd1' } }]);
  },
};
const SLACK_ANSWER = { via: SLACK.via, webhook: SLACK.webhook };

/** Something that would stop a publish: a picture that isn't one. */
const breakIt = (w: World) =>
  w.save((site: Site) => {
    site.sections
      .find((s) => s.id === 'menu1')!
      .root.children!.push({
        id: 'pic',
        type: 'image',
        props: { src: 'https://broken.example/none.png', alt: 'Bread' },
      });
  });

beforeEach(() => {
  channel = [];
  steps = [];
  cards = [];
  plan = [];
});

describe('every template, from start to finish', () => {
  it.each(SITE_TEMPLATES.map((t) => [t.name, t.id] as const))('%s', async (_name, id) => {
    const w = await start();
    await CASES[id]!(w);
  });
});

// docs/specs/013-workspace/automations.md "Share roles": an Editor of the whole site, signed in, and nobody else. The
// gallery hides itself from everyone else; the server is who refuses.
describe('who may turn one on', () => {
  const { body } = startTemplate(
    SITE_TEMPLATES.find((t) => t.id === 'publish-friday')!,
    ITEM,
  ) as { body: object };

  it('an Editor may', async () => {
    const w = await start();
    const res = await w.send('POST', `${BASE}/automations`, body, { id: BEN, level: 'edit' });
    expect(res.status).toBe(201);
  });

  it.each<[string, Who]>([
    ['a Participant', { id: BEN, level: 'participate' }],
    ['a Viewer', { id: BEN, level: 'view' }],
    ['a guest with an Editor link', { id: 'guest_1', guest: true, level: 'edit' }],
  ])('%s may not', async (_name, who) => {
    const w = await start();
    const res = await w.send('POST', `${BASE}/automations`, body, who);
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: 'automations_need_editor' });
    expect(w.room.automations.store.list().map((r) => r.name)).not.toContain(
      'Publish Every Friday',
    );
  });
});
