// @vitest-environment jsdom
// Ready-made rules offered where they help (docs/specs/013-workspace/automations.md "Offered where it helps"): which
// each place offers and when, never one that is on, only to someone who may make rules, and what a press opens.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PublishStatus } from '@livesites/api-schema/publish';
import { SITE_TEMPLATES } from '@livesites/design/automations';
import { addPage, insertSection, type Site } from '@livesites/design/site';
import { blankSite, buildSection } from '@livesites/templates/site';
import { AutomationRefusal } from '@liveworkspace/automations-ui/automations-client';
import type { ItemListedRule } from '@liveworkspace/automations-ui/item/plumbing';
import { setAiOff } from '@liveworkspace/settings-ui/ai-enabled';
import { liveStatus } from '@/components/publish/publish-testing';
import { listedRule, rulesWorld, type RulesWorld } from '@/components/shortcuts/shortcut-testing';
import { closeTimed, useTimedOpen, type TimedOpen } from '@/components/timed/timed-store';
import { DashboardOffers, nextRuleWords } from './DashboardOffers';
import { ConnectOffers, FormOffers } from './PlaceOffers';
import { allQuiet, holidaysAhead, PublishOffers } from './PublishOffers';

const host = vi.hoisted(() => ({ site: null as Site | null, closed: vi.fn() }));
vi.mock('@/components/site/useSite', () => ({ useSite: () => ({ site: host.site }) }));
vi.mock('@/lib/telemetry', () => ({ track: () => {} }));
vi.mock('@/components/publish/publish-store', async (original) => ({
  ...(await original<object>()),
  closePublish: host.closed,
}));

const QUIET = liveStatus({ changes: 0 });
const siteOf = (template?: string, form = false): Site => {
  const base = addPage(blankSite('Shop'), 'Visit').site;
  const s = form ? insertSection(base, base.pages[0]!.id, buildSection('contact.split')) : base;
  s.settings.socialImage = 'https://img.example/card.jpg';
  if (!form) s.sections = [];
  if (template) s.settings.template = template;
  return s;
};
const ITEM = { tabs: [], people: [{ id: 'u1', name: 'Ana' }], timeZone: 'UTC' };
const ruleOf = (id: string, over: Partial<ItemListedRule> = {}): ItemListedRule =>
  listedRule({
    ...SITE_TEMPLATES.find((t) => t.id === id)!.build(ITEM).body,
    id,
    ...over,
  });

let opened: TimedOpen | null;
function Opened() {
  opened = useTimedOpen(); // oxlint-disable-line react/globals -- a probe
  return null;
}
async function show(what: ReactNode, rules: ItemListedRule[] = [], world = rulesWorld(rules)) {
  const { container } = render(
    <>
      {world.wrap(what)}
      <Opened />
    </>,
  );
  await waitFor(() => expect(world.client.list).toHaveBeenCalled());
  await act(async () => {});
  return { world, container };
}
const offered = () =>
  [...document.querySelectorAll('[data-rule-offer]')].map((b) => b.getAttribute('data-rule-offer'));
const press = (id: string) =>
  fireEvent.click(document.querySelector<HTMLElement>(`[data-rule-offer="${id}"]`)!);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2027, 10, 12, 12) });
  host.site = siteOf('bakery');
  host.closed.mockClear();
});
afterEach(() => {
  cleanup();
  closeTimed();
  setAiOff(false);
  vi.useRealTimers();
});

describe('the Publish panel', () => {
  it('offers three under Let It Run Itself, the holidays first before Christmas', async () => {
    await show(<PublishOffers status={QUIET} />);
    const list = screen.getByRole('list', { name: 'Let It Run Itself' });
    expect(within(list).getAllByRole('button')).toHaveLength(3);
    expect(offered()).toEqual(['holidays', 'publish-friday', 'tell-me-live']);
  });

  it('starts with the site’s own first the rest of the year, and never repeats one', async () => {
    vi.setSystemTime(new Date(2027, 3, 12, 12));
    host.site = siteOf('boutique');
    await show(<PublishOffers status={QUIET} />);
    expect(offered()).toEqual(['sale', 'publish-friday', 'tell-me-live']);
    cleanup();
    host.site = siteOf();
    await show(<PublishOffers status={QUIET} />);
    expect(offered()).toEqual(['tell-me-live', 'publish-friday']);
    expect([9, 10, 11, 12].map((m) => holidaysAhead(new Date(2027, m - 1, 1)))).toEqual([
      false,
      true,
      true,
      true,
    ]);
  });

  it('leaves out what is on, and goes when all of them are', async () => {
    await show(<PublishOffers status={QUIET} />, [ruleOf('publish-friday')]);
    expect(offered()).toEqual(['holidays', 'tell-me-live']);
    cleanup();
    await show(
      <PublishOffers status={QUIET} />,
      ['holidays', 'publish-friday', 'tell-me-live'].map((id) => ruleOf(id)),
    );
    expect(screen.queryByText('Let It Run Itself')).toBeNull();
  });

  it.each<[string, Partial<PublishStatus>]>([
    ['edits wait', { changes: 2 }],
    ['the site is offline', { state: 'unpublished' }],
    ['something is on a date', { timed: [{} as never] }],
    ['a question waits', { asks: [{ state: 'waiting' } as never] }],
    ['a publish was stopped', { stopped: [{} as never] }],
    ['a page was left out', { skipped: [{} as never] }],
  ])('says nothing while %s', async (_, over) => {
    expect(allQuiet(liveStatus({ changes: 0, ...over }))).toBe(false);
    await show(<PublishOffers status={liveStatus({ changes: 0, ...over })} />);
    expect(offered()).toEqual([]);
  });

  it('says nothing while the site has something to fix', async () => {
    // A connected section with nothing in it yet, which every visitor sees.
    const s = siteOf('bakery');
    const section = buildSection('articles.connected');
    host.site = insertSection(s, s.pages[0]!.id, section);
    await show(<PublishOffers status={QUIET} />);
    expect(offered()).toEqual([]);
  });

  it('opens the template in its own window, the panel closed', async () => {
    const { world } = await show(<PublishOffers status={QUIET} />);
    press('publish-friday');
    expect(host.closed).toHaveBeenCalledTimes(1);
    expect(world.open).toHaveBeenCalledWith({
      view: 'templates',
      start: 'publish-friday',
      alone: true,
    });
    expect(world.track).toHaveBeenCalledWith('template_opened', 'publish-friday');
    press('holidays');
    expect(world.open).toHaveBeenCalledTimes(1);
    expect(opened).toMatchObject({
      kind: 'form',
      form: 'holidays',
      name: 'Closed for the Holidays',
      start: { from: { on: '2027-12-24' }, yearly: true, parts: [] },
    });
  });
});

describe('after a form, and after connecting', () => {
  it('each offers what comes next, and nothing that is on', async () => {
    await show(<FormOffers />);
    expect(offered()).toEqual(['enquiry-follow', 'enquiry-person']);
    expect(screen.getByRole('region', { name: 'More It Can Do' })).toBeTruthy();
    cleanup();
    await show(<ConnectOffers />, [ruleOf('update-from-plan')]);
    expect(offered()).toEqual(['share-news']);
    cleanup();
    await show(<FormOffers />, [ruleOf('enquiry-follow'), ruleOf('enquiry-person')]);
    expect(screen.queryByText('More It Can Do')).toBeNull();
  });
});

describe('the dashboard', () => {
  it('offers the site’s own three with their pictures', async () => {
    host.site = siteOf('bakery', true);
    const { world } = await show(<DashboardOffers />);
    expect(screen.getByRole('heading', { name: 'Let It Run Itself' })).toBeTruthy();
    expect(offered()).toEqual(['holidays', 'enquiry-email', 'update-from-plan']);
    expect(screen.getAllByRole('img')).toHaveLength(3);
    press('enquiry-email');
    expect(world.open).toHaveBeenCalledWith({
      view: 'templates',
      start: 'enquiry-email',
      alone: true,
    });
  });

  it('with all of its own on says how many look after it, and which is next', async () => {
    host.site = siteOf();
    const at = new Date(2027, 10, 13, 17).getTime();
    const stats = { lastRunAt: null, nextAt: at, runsThisWeek: 0, failuresInARow: 0 };
    const { world } = await show(<DashboardOffers />, [
      ruleOf('tell-me-live'),
      ruleOf('publish-friday', { stats }),
      ruleOf('weekly-summary', { stats: { ...stats, nextAt: at + 1 } }),
      ruleOf('thread-sorted', { enabled: false }),
    ]);
    expect(screen.getByText('3 rules look after this site')).toBeTruthy();
    expect(
      screen.getByText(/^Next: Publish Every Friday, tomorrow at (17:00|5:00.PM)$/),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'See Rules' }));
    expect(world.open).toHaveBeenCalledTimes(1);
  });

  it('knows nothing next from a rule that is off, or a time gone by', () => {
    const r = (enabled: boolean, nextAt: number | null) => ({
      name: 'R',
      enabled,
      stats: { lastRunAt: null, nextAt, runsThisWeek: 0, failuresInARow: 0 },
    });
    expect(nextRuleWords([r(false, 10), r(true, null), r(true, 4)], 5)).toBeNull();
  });
});

describe('who is offered them', () => {
  const PLACES: [string, ReactNode][] = [
    ['the Publish panel', <PublishOffers key="p" status={QUIET} />],
    ['a form', <FormOffers key="f" />],
    ['Connect Content', <ConnectOffers key="c" />],
    ['the dashboard', <DashboardOffers key="d" />],
  ];

  it.each(PLACES)('%s says nothing to anyone who can’t make rules', (_, place) => {
    // A Participant, a Viewer and a guest are given no access by the host (site-automations-roles.test.tsx).
    render(<>{place}</>);
    expect(offered()).toEqual([]);
  });

  it.each(PLACES)('%s says nothing while the rules can’t be read', async (_, place) => {
    const refused: RulesWorld = rulesWorld();
    refused.client.list.mockRejectedValue(
      new AutomationRefusal(403, { error: 'automations_need_editor' }),
    );
    await show(place, [], refused);
    expect(offered()).toEqual([]);
    cleanup();
    const offline: RulesWorld = rulesWorld();
    offline.client.list.mockRejectedValue(new Error('offline'));
    await show(place, [], offline);
    expect(offered()).toEqual([]);
  });

  it('with AI off, none that uses it', async () => {
    setAiOff(true);
    await show(<ConnectOffers />);
    expect(offered()).toEqual(['update-from-plan']);
  });
});
