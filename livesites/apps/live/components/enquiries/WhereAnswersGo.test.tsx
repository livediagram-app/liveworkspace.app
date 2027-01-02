// @vitest-environment jsdom
// docs/specs/040-publishing/enquiries.md "The form's settings: Where Answers Go": every state the table names, what
// each switch writes, and that a rule of the person's own is listed and never written.
import type { ReactNode } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { blankSite, buildSection } from '@livesites/templates/site';
import { insertSection } from '@livesites/design/site';
import {
  ANSWER,
  answerCardStep,
  answerEmail,
  answerMessage,
  formRule,
  ownerEmail,
} from '@livesites/design/automations';
import type { ItemPart } from '@liveworkspace/automations/item';
import { AutomationsDoorContext } from '@liveworkspace/automations-ui/AutomationsContext';
import type { ItemListedRule } from '@liveworkspace/automations-ui/item/plumbing';
import type { FormState } from '@livesites/api-schema/enquiries';
import { bindPublishSite, resetPublishStore } from '../publish/publish-store';
import { listedRule, rulesWorld, type RulesWorld } from '../shortcuts/shortcut-testing';

const api = vi.hoisted(() => ({ forms: vi.fn(), seen: vi.fn() }));
vi.mock('./enquiries-client', async (original) => ({
  ...(await original<typeof import('./enquiries-client')>()),
  enquiriesApi: api,
}));
const connected = vi.hoisted(() => ({
  items: vi.fn(),
  cardTargets: vi.fn(),
  contactPlan: vi.fn(),
}));
vi.mock('@/lib/api/connected', () => {
  class ConnectedError extends Error {}
  return { connectedApi: connected, ConnectedError };
});
vi.mock('@/app/site/[id]/EditorContext', () => ({
  useOptionalEditorContext: () => ({ selfParticipant: { id: 'user_1' }, can: { level: 'edit' } }),
}));
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
const hooks = vi.hoisted(() => ({ list: vi.fn() }));
vi.mock('@liveworkspace/workbench/lib/index-client', () => ({
  indexClient: { listWebhooks: hooks.list },
}));
const month = vi.hoisted(() => ({ now: null as { used: number; limit: number } | null }));
vi.mock('@liveworkspace/automations-ui/tier/automations-tier', async (original) => ({
  ...(await original<object>()),
  monthOfRuns: () => month.now,
}));
// The platform's own notice, which draws nothing with Pro off: what it is handed is what matters here.
vi.mock('@liveworkspace/subscription-ui', async (original) => ({
  ...(await original<object>()),
  LimitNotice: (p: { title: string; sentence: string; secondaryAction: ReactNode }) => (
    <div>
      <p>{p.title}</p>
      <p>{p.sentence}</p>
      {p.secondaryAction}
    </div>
  ),
}));

const { WhereAnswersGo, buildTarget } = await import('./WhereAnswersGo');
const { closeEnquiries, resetEnquiriesForTest, useEnquiriesOpen } =
  await import('./enquiries-store');

const base = blankSite('Bakery');
const built = buildSection('contact.split');
const site = insertSection(base, base.pages[0]!.id, built);
const section = site.sections.find((s) => s.id === built.id)!;
const PAGE = site.pages[0]!.title;

const TARGETS = [
  {
    id: 'type_1',
    label: 'Enquiry',
    columns: [
      { status: 'new', name: 'New' },
      { status: 'done', name: 'Done' },
    ],
  },
];
const toPlan = answerCardStep({
  planId: 'p1',
  planName: 'Orders',
  cardTypeId: 'type_1',
  status: 'new',
});
const rule = (steps: ItemPart[], over: Partial<ItemListedRule> = {}): ItemListedRule =>
  listedRule({
    ...formRule({ section: section.id, page: PAGE }, steps, { timeZone: 'UTC', rules: [] }),
    ...over,
  });
const formState = (over: Partial<FormState> = {}): FormState => ({
  section: section.id,
  page: PAGE,
  rule: 'r1',
  moved: false,
  places: [],
  sends: true,
  unsent: 0,
  total: 0,
  ...over,
});

let opened: unknown;
function Opened() {
  // What the store has open, for a test to read.
  opened = useEnquiriesOpen(); // oxlint-disable-line react/globals -- a probe
  return null;
}
async function show(
  rules: ItemListedRule[],
  form: Partial<FormState> = {},
  ownerEmail: string | null = 'rosa@bakery.example',
): Promise<RulesWorld> {
  const world = rulesWorld(rules);
  bindPublishSite(world.access.scope.itemId, { ownerId: 'user_1', shareCode: null });
  api.forms.mockResolvedValue({ forms: [formState(form)], ownerEmail });
  render(
    <>
      {world.wrap(<WhereAnswersGo site={site} section={section} />)}
      <Opened />
    </>,
  );
  await act(async () => {});
  await waitFor(() => expect(screen.queryByLabelText('Loading where answers go')).toBeNull());
  return world;
}
const sw = (name: string) => screen.getByRole('switch', { name });
const press = async (name: string | RegExp) => {
  fireEvent.click(await screen.findByRole('button', { name }));
  await act(async () => {});
};
const steps = (world: RulesWorld) => world.rules()[0]!.steps;

beforeEach(() => {
  resetPublishStore();
  resetEnquiriesForTest();
  month.now = null;
  api.seen.mockReset().mockResolvedValue(undefined);
  api.forms.mockReset();
  connected.items.mockReset().mockResolvedValue([
    { kind: 'form', app: 'liveplanner', itemId: 'p1', name: 'Orders' },
    { kind: 'form', app: 'liveplanner', itemId: 'p2', name: 'Classes' },
  ]);
  connected.cardTargets.mockReset().mockResolvedValue(TARGETS);
  connected.contactPlan.mockReset();
  hooks.list.mockReset().mockResolvedValue({ webhooks: [] });
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: true,
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
});
afterEach(() => {
  cleanup();
  closeEnquiries();
  vi.unstubAllGlobals();
});

describe('a form that emails its owner', () => {
  it('has Email on, says whose, and that a reply goes to the visitor', async () => {
    const world = await show([rule([ownerEmail()])]);
    expect(sw('Email').getAttribute('aria-checked')).toBe('true');
    expect(sw('Plan').getAttribute('aria-checked')).toBe('false');
    expect(
      screen.getByText('To rosa@bakery.example. Reply to it and the visitor gets your answer.'),
    ).toBeTruthy();
    await press('See Enquiries');
    expect(opened).toEqual({ form: section.id });
    await press('Open Rule');
    expect(world.open).toHaveBeenCalledWith({ view: 'rule', ruleId: 'r1' });
  });

  it('never shows the owner’s address to anyone else', async () => {
    await show([rule([ownerEmail()])], {}, null);
    expect(screen.getByText(/^To the site’s owner\./)).toBeTruthy();
  });

  it('gets its rule by being looked at, and waits for it rather than saying it has none', async () => {
    const world = rulesWorld([]);
    bindPublishSite(world.access.scope.itemId, { ownerId: 'user_1', shareCode: null });
    api.forms.mockImplementation(async () => {
      // The server makes it as it answers.
      world.client.list.mockResolvedValue({
        rules: [rule([ownerEmail()])],
        runsToday: 0,
        runsPerDay: 1000,
      });
      return { forms: [formState()], ownerEmail: null };
    });
    render(<>{world.wrap(<WhereAnswersGo site={site} section={section} />)}</>);
    expect(
      (await screen.findByRole('switch', { name: 'Email' })).getAttribute('aria-checked'),
    ).toBe('true');
    expect(screen.queryByText('Answers aren’t sent to anyone')).toBeNull();
    expect(api.forms).toHaveBeenCalledWith(expect.anything(), section.id);
  });

  it('turned off, its rule goes, and turned on again it has one', async () => {
    const world = await show([rule([ownerEmail()])]);
    fireEvent.click(sw('Email'));
    expect(await screen.findByText('Answers aren’t sent to anyone')).toBeTruthy();
    expect(world.client.remove).toHaveBeenCalledWith(expect.anything(), 'r1');
    expect(screen.getByText(/^They are kept in Enquiries for 90 days/)).toBeTruthy();
    await press('Send to My Email');
    await waitFor(() => expect(world.client.create).toHaveBeenCalledTimes(1));
    expect(world.client.create.mock.calls[0]![1]).toMatchObject({
      trigger: { kind: 'contact_answered', form: section.id },
      steps: [{ kind: 'email', to: { owner: true }, replyTo: 'visitor' }],
    });
  });

  it('goes back and says so when a change doesn’t save', async () => {
    const world = await show([rule([ownerEmail(), toPlan])]);
    world.client.update.mockRejectedValueOnce(new Error('offline'));
    fireEvent.click(sw('Email'));
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Couldn’t save that. Check your connection and try again.',
    );
    expect(sw('Email').getAttribute('aria-checked')).toBe('true');
    expect(steps(world)).toHaveLength(2);
  });
});

describe('a plan', () => {
  it('is one press and a pick: both places then share one rule', async () => {
    const world = await show([rule([ownerEmail()])]);
    fireEvent.click(sw('Plan'));
    fireEvent.change(await screen.findByRole('combobox', { name: 'Plan' }), {
      target: { value: 'p1' },
    });
    await waitFor(() => expect(world.client.update).toHaveBeenCalled());
    expect(steps(world)).toEqual([ownerEmail(), toPlan]);
    expect(world.rules()).toHaveLength(1);
    expect(
      await screen.findByText('Each answer becomes one card, every answer in its own field.'),
    ).toBeTruthy();
    expect(sw('Email').getAttribute('aria-checked')).toBe('true');
  });

  it('writes nothing until it has somewhere to land', async () => {
    const world = await show([rule([ownerEmail()])]);
    connected.cardTargets.mockResolvedValue([]);
    fireEvent.click(sw('Plan'));
    fireEvent.change(await screen.findByRole('combobox', { name: 'Plan' }), {
      target: { value: 'p2' },
    });
    expect(await screen.findByText('This plan has no board to put cards on.')).toBeTruthy();
    expect(world.client.update).not.toHaveBeenCalled();
  });

  it('changes its column in place', async () => {
    const world = await show([rule([toPlan, ownerEmail()])]);
    fireEvent.change(await screen.findByRole('combobox', { name: 'Status' }), {
      target: { value: 'done' },
    });
    await waitFor(() => expect(world.client.update).toHaveBeenCalled());
    expect(steps(world)).toEqual([{ ...toPlan, status: 'done' }, ownerEmail()]);
  });

  it('is made for the form when there are none', async () => {
    connected.items.mockResolvedValue([]);
    connected.contactPlan.mockResolvedValue({
      plan: { itemId: 'p_new', name: 'Bakery Enquiries' },
      cardTypeId: 'type_1',
      status: 'new',
    });
    const world = await show([rule([ownerEmail()])]);
    fireEvent.click(sw('Plan'));
    expect(await screen.findByText('No Plans Yet')).toBeTruthy();
    expect(
      screen.getByText(
        'Make one set up for this form: its fields, and a board of New, Replied and Done.',
      ),
    ).toBeTruthy();
    await press('Create a Plan for Answers');
    await waitFor(() => expect(world.client.update).toHaveBeenCalled());
    expect(connected.contactPlan.mock.calls[0]![1]).toMatchObject({ siteName: 'Bakery' });
    expect(steps(world)[1]).toMatchObject({ kind: 'answer_card', planId: 'p_new' });
  });

  it('that can’t be reached asks for another', async () => {
    connected.cardTargets.mockRejectedValue(new Error('403'));
    await show([rule([toPlan])], { unreached: ['p1'] });
    expect(await screen.findByText('This plan can’t be reached. Pick another.')).toBeTruthy();
    expect(screen.getByRole('combobox', { name: 'Plan' }).getAttribute('aria-invalid')).toBe(
      'true',
    );
  });
});

describe('Add Another Place', () => {
  const open = () => press('Add Another Place');
  const item = async (name: RegExp) => {
    fireEvent.click(await screen.findByRole('menuitem', { name }));
    await act(async () => {});
  };

  it('offers each place in its words', async () => {
    await show([rule([ownerEmail()])]);
    await open();
    expect((await screen.findAllByRole('menuitem')).map((m) => m.textContent)).toEqual([
      'SlackPost it in a channel',
      'TeamsPost it in a channel',
      'Another PersonEmail someone else too',
      'Another ToolSend it to a web address',
      'Build a RuleDifferent answers to different people',
    ]);
  });

  it('posts to a channel this site is connected to, and each message is a run more', async () => {
    hooks.list.mockResolvedValue({
      webhooks: [
        { id: 'w1', kind: 'slack', name: '#orders', pausedAt: null },
        { id: 'w2', kind: 'teams', name: 'Sales', pausedAt: null },
      ],
    });
    month.now = { used: 41, limit: 250 };
    const world = await show([rule([ownerEmail()])]);
    expect(screen.getByText('1 run for each answer. 41 of 250 used this month.')).toBeTruthy();
    await open();
    await item(/^Slack/);
    const channels = await screen.findByRole<HTMLSelectElement>('combobox', {
      name: 'Slack Channel',
    });
    await waitFor(() => expect(channels.disabled).toBe(false));
    expect(within(channels).queryByText('Sales')).toBeNull();
    fireEvent.change(channels, { target: { value: 'w1' } });
    await waitFor(() => expect(world.client.update).toHaveBeenCalled());
    expect(steps(world)[1]).toEqual(answerMessage('slack', { id: 'w1', name: '#orders' }));
    expect(
      await screen.findByText(
        '2 runs for each answer: 1 for the rule, 1 for Slack. 41 of 250 used this month.',
      ),
    ).toBeTruthy();
    await press('Stop Sending to #orders');
    await waitFor(() => expect(steps(world)).toEqual([ownerEmail()]));
  });

  it('leads to Connections when there are none', async () => {
    const world = await show([rule([ownerEmail()])]);
    await open();
    await item(/^Teams/);
    expect(await screen.findByText('This site isn’t connected to Teams yet.')).toBeTruthy();
    await press('Add a Connection');
    expect(world.open).toHaveBeenCalledWith({ view: 'connections' });
  });

  it('emails an address typed in, a second one joining the first', async () => {
    const world = await show([rule([ownerEmail()])]);
    for (const address of ['not an address', 'Sam@shop.example', 'kim@shop.example']) {
      if (address !== 'Sam@shop.example') {
        await open();
        await item(/^Another Person/);
      }
      fireEvent.change(await screen.findByRole('textbox', { name: 'Email address' }), {
        target: { value: address },
      });
      await press('Add');
      if (address === 'not an address') {
        expect(screen.getByText('That isn’t an email address.')).toBeTruthy();
        expect(world.client.update).not.toHaveBeenCalled();
      }
    }
    await waitFor(() =>
      expect(steps(world)[1]).toEqual(
        answerEmail({ addresses: ['sam@shop.example', 'kim@shop.example'] }),
      ),
    );
    expect(steps(world)).toHaveLength(2);
  });

  it('builds on the form’s own rule, so nothing is sent twice', async () => {
    const own = rule([ownerEmail()]);
    const world = await show([own]);
    await open();
    await item(/^Build a Rule/);
    const target = world.open.mock.calls[0]![0] as ReturnType<typeof buildTarget>;
    expect(target).toMatchObject({
      view: 'rule',
      ruleId: 'r1',
      kept: {
        ruleId: 'r1',
        body: { steps: [{ kind: 'if', conditions: [{ kind: ANSWER }], else: [ownerEmail()] }] },
      },
    });
    expect(world.client.update).not.toHaveBeenCalled();
    expect(buildTarget(null)).toEqual({ view: 'rule', ruleId: null, template: 'enquiry-person' });
  });
});

describe('More It Can Do', () => {
  beforeEach(async () => {
    await import('../offers/PlaceOffers');
  });

  it('offers what comes next once answers are going somewhere', async () => {
    const world = await show([rule([ownerEmail()])]);
    const offers = await screen.findByRole('region', { name: 'More It Can Do' });
    fireEvent.click(
      within(offers).getByRole('button', { name: /^Follow Up if Nobody Has Replied/ }),
    );
    expect(world.open).toHaveBeenCalledWith({
      view: 'templates',
      start: 'enquiry-follow',
      alone: true,
    });
  });

  it('says nothing while the rule is off: that is what needs them', async () => {
    await show([rule([ownerEmail()], { enabled: false })]);
    expect(screen.queryByRole('region', { name: 'More It Can Do' })).toBeNull();
  });
});

describe('a rule that isn’t sending', () => {
  it('off: says answers are kept and how many wait', async () => {
    const world = await show([rule([ownerEmail()], { enabled: false })], { unsent: 2 });
    expect(screen.getByText('Off. Answers are kept, not sent.')).toBeTruthy();
    expect(screen.getByText('2 are waiting in Enquiries.')).toBeTruthy();
    expect((sw('Email') as HTMLButtonElement).disabled).toBe(true);
    await press('Send 2 On');
    expect(opened).toEqual({ filter: 'unsent', form: section.id, send: true });
    await press('Turn On');
    expect(world.client.toggle).toHaveBeenCalledWith(expect.anything(), 'r1', true);
  });

  it('paused after failures: what failed, how many are kept, and Resume', async () => {
    const world = await show(
      [
        rule([toPlan], {
          enabled: false,
          paused: { reason: '“Orders” is in the Trash', at: 1 },
        }),
      ],
      { unsent: 10, unreached: ['p1'] },
    );
    expect(screen.getByText('Paused after 10 failures in a row')).toBeTruthy();
    expect(
      screen.getByText('“Orders” is in the Trash. 10 answers are kept and not sent.'),
    ).toBeTruthy();
    await press('See Why');
    expect(world.open).toHaveBeenCalledWith({ view: 'runs', ruleId: 'r1' });
    await press('Resume');
    expect(world.client.toggle).toHaveBeenCalledWith(expect.anything(), 'r1', true);
  });

  it('its author can’t edit the site: it can be taken over', async () => {
    const world = await show([
      rule([ownerEmail()], {
        enabled: false,
        paused: { reason: 'Stopped: no access to this site', at: 1 },
      }),
    ]);
    expect(screen.getByText('Paused: Priya can’t edit this site now')).toBeTruthy();
    expect(
      screen.getByText('A rule sends as whoever made it. Take it over and it runs as you.'),
    ).toBeTruthy();
    await press('Take Over Rule');
    await waitFor(() => expect(world.client.toggle).toHaveBeenCalled());
    expect(world.client.update).toHaveBeenCalled();
  });

  it('the month is used: says when it starts again, and offers to send by hand', async () => {
    month.now = { used: 250, limit: 250 };
    await show([rule([ownerEmail()])], { unsent: 3 });
    expect(screen.getByText('This month’s automation runs are used')).toBeTruthy();
    expect(
      screen.getByText(
        /^3 answers are kept and not sent\. New ones are kept too, and we email you once a day\. Sending starts again on /,
      ),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Send 3 On' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'See Enquiries' })).toBeTruthy();
  });
});

it('a rule of the person’s own is listed by where each answer goes, and never written', async () => {
  const world = await show([
    rule([
      {
        kind: 'if',
        conditions: [{ kind: ANSWER, field: 'all', op: 'contains', text: 'cake' }],
        then: [answerEmail({ addresses: ['cakes@bakery.example'] })],
        else: [ownerEmail()],
      },
    ]),
  ]);
  expect(screen.getByText('Your own rule sends these')).toBeTruthy();
  const places = screen.getAllByRole('listitem').filter((l) => !l.closest('[data-rule-offers]'));
  expect(places.map((l) => l.textContent)).toEqual([
    'cakes@bakery.exampleWhen it says “cake” · Email',
    'The Owner’s EmailEverything else · Email',
  ]);
  expect(screen.queryByRole('switch')).toBeNull();
  expect(screen.queryByRole('button', { name: /^Stop Sending/ })).toBeNull();
  await press('Open Rule');
  expect(world.open).toHaveBeenCalledWith({ view: 'rule', ruleId: 'r1' });
});

it('a form that was moved over says so once', async () => {
  await show([rule([ownerEmail()])], { moved: true });
  expect(screen.getByText('Your answers go where they did before')).toBeTruthy();
  expect(screen.getByRole('link', { name: /How Runs Work/ })).toBeTruthy();
  await press('Got It');
  expect(screen.queryByText('Your answers go where they did before')).toBeNull();
  expect(api.seen).toHaveBeenCalledWith(expect.anything(), section.id);
});

it('a form that now sends nowhere doesn’t say its answers go where they did', async () => {
  await show([], { moved: true, rule: null });
  expect(await screen.findByText('Answers aren’t sent to anyone')).toBeTruthy();
  expect(screen.queryByText('Your answers go where they did before')).toBeNull();
});

it('says so when the settings can’t be read, and that answers are kept', async () => {
  const world = rulesWorld([rule([ownerEmail()])]);
  bindPublishSite(world.access.scope.itemId, { ownerId: 'user_1', shareCode: null });
  api.forms.mockRejectedValue(new Error('offline'));
  render(<>{world.wrap(<WhereAnswersGo site={site} section={section} />)}</>);
  expect(await screen.findByText('Couldn’t read where this form’s answers go')).toBeTruthy();
  api.forms.mockResolvedValue({ forms: [formState()], ownerEmail: null });
  await press('Try Again');
  expect(await screen.findByRole('switch', { name: 'Email' })).toBeTruthy();
});

describe('someone who may not change it', () => {
  const gate = (badges: string[]) => {
    const open = vi.fn();
    render(
      <AutomationsDoorContext.Provider
        value={{ open, offline: true, badges, plumbing: {} as never }}
      >
        <WhereAnswersGo site={site} section={section} />
      </AutomationsDoorContext.Provider>,
    );
    return open;
  };
  it('a guest’s site in this browser asks for an account', async () => {
    const open = gate(['Sign In', 'Sync Site']);
    expect(screen.getByText('Sign In to Get Answers')).toBeTruthy();
    expect(
      screen.getByText('Visitors can’t send this form until the site is in your account.'),
    ).toBeTruthy();
    await press('Sign In');
    expect(open).toHaveBeenCalled();
  });
  it('a guest on a stored site isn’t told its form is broken', () => {
    gate(['Sign In']);
    expect(screen.getByText('Sign In to See Where Answers Go')).toBeTruthy();
    expect(screen.queryByText(/can’t send this form/)).toBeNull();
  });
  it('an Editor of one tab asks the server nothing', () => {
    render(<WhereAnswersGo site={site} section={section} />);
    expect(screen.getByText(/^Only people who can edit the whole site/)).toBeTruthy();
    expect(api.forms).not.toHaveBeenCalled();
  });
});
