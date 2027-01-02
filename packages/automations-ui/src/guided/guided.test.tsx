// @vitest-environment jsdom
// The gallery that suggests (liveworkspace/docs/specs/018-automations/automations.md "A gallery that suggests"), on the
// whole screen over the fake kit: the first view, the groups, the search, one opened and answered, what isn't set up,
// the limit, No AI, an app's own window, and an app that gives none of it, which is as it always was.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { defineItemKinds, type ItemRuleBody } from '@liveworkspace/automations/item';
import { IndexError, type IndexClient } from '@liveworkspace/index-client';
import { setAiOff } from '@liveworkspace/settings-ui/ai-enabled';
import type { ToastActionSpec } from '@liveworkspace/ui/toast';
import type { AutomationsTarget } from '../AutomationsContext';
import { AutomationsDialog } from '../AutomationsDialog';
import { AutomationRefusal } from '../automations-client';
import { AutomationsKitProvider } from '../kit-context';
import { rulePicture } from '../item/rule-picture';
import { fakeClient, fakeKit, fakeRule, SCOPE, type FakeClient } from '../test/fake-kit';
import { forgetAutomations } from '../use-automations';
import { BoltIcon } from '../glyphs';
import { dropAnswers } from './kept-answers';
import type { GuidedTemplate, GuidedTemplates } from './types';

const toast = vi.hoisted(() => ({
  info: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  action: vi.fn<(spec: unknown) => void>(),
}));
vi.mock('@liveworkspace/workbench/hooks/ui/useToast', () => ({ useToast: () => toast }));
vi.mock('@liveworkspace/settings-ui/connections', () => ({
  Connections: ({ onAdded }: { onAdded?: (w: { kind: string }) => void }) => (
    <div data-testid="connections">
      <button type="button" onClick={() => onAdded?.({ kind: 'json' })}>
        Added a Tool
      </button>
      <button type="button" onClick={() => onAdded?.({ kind: 'slack' })}>
        Added Slack
      </button>
    </div>
  ),
}));

const KINDS = defineItemKinds({ itemWord: 'Space', collab: true, tabTemplates: false });
const PEOPLE = [
  { id: 'ana', name: 'Ana Costa' },
  { id: 'ben', name: 'Ben Ito' },
];
const OUTLINE = { item: { people: PEOPLE, tabs: [] }, tabs: [] };
const rule = (name: string, over: Partial<ItemRuleBody>): ItemRuleBody => ({
  name,
  trigger: { kind: 'comment_added' },
  conditions: [],
  steps: [],
  chain: false,
  timeZone: 'UTC',
  ...over,
});
const email = (to: object) => ({ kind: 'email', to, subject: 'S', body: 'B' });
type Made = GuidedTemplate & { body: ItemRuleBody };
const make = (
  id: string,
  name: string,
  category: string,
  over: Partial<ItemRuleBody>,
  more: Partial<GuidedTemplate> = {},
): Made => ({
  id,
  name,
  description: `What ${name} does.`,
  category,
  ...more,
  body: rule(name, over),
});
const LIST: readonly Made[] = [
  make(
    'friday',
    'Snapshot Every Friday',
    'safe',
    {
      trigger: { kind: 'scheduled', every: 'week', days: [5], at: '17:00' },
      steps: [{ kind: 'take_snapshot', name: 'Week' }],
    },
    {
      words: ['backup'],
      questions: [
        { id: 'when', kind: 'when', label: 'Which day?', at: 'trigger', sets: ['days', 'at'] },
      ],
    },
  ),
  make(
    'slack',
    'Feedback to Slack',
    'team',
    { steps: [{ kind: 'notify', via: 'slack', webhook: '', text: '{{comment}}' }] },
    {
      needs: ['connection'],
      questions: [
        {
          id: 'channel',
          kind: 'channel',
          label: 'Which channel?',
          at: 'steps.0',
          sets: ['via', 'webhook'],
        },
      ],
    },
  ),
  make(
    'person',
    'Tell One Person',
    'team',
    {
      trigger: { kind: 'joined' },
      conditions: [{ kind: 'who', who: [{ person: '' }] }],
      steps: [{ kind: 'wait', hours: 48 }, email({ person: '' })],
    },
    {
      questions: [
        {
          id: 'who',
          kind: 'approver',
          label: 'Whose?',
          at: 'conditions.0',
          sets: ['who'],
          optional: true,
        },
        { id: 'wait', kind: 'wait', label: 'After how long?', at: 'steps.0', sets: ['hours'] },
        { id: 'to', kind: 'mail_to', label: 'Who is told?', at: 'steps.1', sets: ['to'] },
      ],
    },
  ),
  make(
    'record',
    'Keep a Record',
    'team',
    {
      steps: [
        { kind: 'ai', task: 'summarise' },
        {
          kind: 'kb_page',
          target: { app: 'liveknowledge', item: '', title: '' },
          title: 'T',
          body: 'B',
        },
      ],
    },
    { ai: true, needs: ['knowledgebase'] },
  ),
  make('page', 'Needs a Page', 'team', { steps: [email({ owner: true })] }, { needs: ['page'] }),
];

const madePage = vi.fn();
const openOwn = vi.fn<(id: string) => boolean>(() => false);
const suggested = { ids: ['friday', 'slack'] as readonly string[] };
const seenOn = vi.fn<(on: string[]) => void>();
const GUIDED: GuidedTemplates = {
  here: 'For This Space',
  groups: { safe: { glyph: BoltIcon, tone: 'blue' }, team: { glyph: BoltIcon, tone: 'indigo' } },
  useSuggested: ({ on, offered }) => {
    seenOn([...on]);
    return {
      heading: 'Suggested for a Studio',
      line: 'Picked for this.',
      ids: suggested.ids.filter((id) => !on.has(id) && offered(id)),
    };
  },
  search: {
    placeholder: 'What would you like?',
    also: ['Backup', 'Slack'],
    cannot: { instagram: 'It can’t post to Instagram yet.' },
  },
  picture: (body) => rulePicture(body, KINDS),
  useNeeds: () => ({
    page: {
      ready: false,
      view: {
        badge: 'Needs a Page',
        title: 'There is no page yet',
        line: 'Add one.',
        action: { label: 'Add a Page', run: madePage },
      },
    },
  }),
  open: (id) => openOwn(id),
};

type Index = { listWebhooks: Mock; listItems: Mock };
let index: Index;
const hook = (id: string, kind = 'slack', name = id) => ({ id, name, kind, pausedAt: null });

function Screen({
  client,
  initial = { view: 'templates' },
  guided = true,
  onClose = () => {},
}: {
  client: FakeClient;
  initial?: AutomationsTarget;
  guided?: boolean;
  onClose?: () => void;
}) {
  const [kit] = useState(() => {
    const made = fakeKit(client).kit;
    return {
      ...made,
      useOutline: () => OUTLINE,
      connections: { ...made.connections, client: index as unknown as IndexClient },
      describe: {
        examples: [{ label: 'Friday', text: 'Every Friday', template: 'friday' }],
        placeholder: 'Say',
      },
      ...(guided
        ? {
            templates: {
              list: LIST,
              categories: [
                { id: 'safe', name: 'Keep It Safe' },
                { id: 'team', name: 'Teamwork' },
              ],
              build: (id: string, _outline: unknown, timeZone: string) => {
                const t = LIST.find((one) => one.id === id);
                return t ? { body: { ...structuredClone(t.body), timeZone }, picks: [] } : null;
              },
              scene: () => null,
              guided: GUIDED,
            },
          }
        : {}),
    };
  });
  const [target, setTarget] = useState(initial);
  return (
    <AutomationsKitProvider kit={kit}>
      <pre data-testid="target">{JSON.stringify(target)}</pre>
      <AutomationsDialog
        scope={SCOPE}
        target={target}
        onTarget={setTarget}
        onClose={onClose}
        signedIn
      />
    </AutomationsKitProvider>
  );
}
const at = () => JSON.parse(screen.getByTestId('target').textContent) as AutomationsTarget;
const card = (id: string) => document.querySelector<HTMLElement>(`[data-template="${id}"]`);
const names = (label: string) =>
  within(screen.getByRole('list', { name: label }))
    .getAllByRole('button')
    .map((b) => b.getAttribute('data-template'));
const gallery = () => screen.findByRole('heading', { name: 'Suggested for a Studio' });
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const openCard = async (id: string) => {
  await gallery();
  fireEvent.click(card(id)!);
  return screen.findByRole('dialog', { name: LIST.find((t) => t.id === id)!.name });
};
const turnOn = async () => {
  await act(async () => press('Turn On'));
};
const search = (words: string) =>
  fireEvent.change(screen.getByRole('textbox', { name: 'Find a template' }), {
    target: { value: words },
  });
const saved = (client: FakeClient) => client.create.mock.calls[0]![1] as ItemRuleBody;

const width = (wide: boolean) =>
  vi.stubGlobal(
    'matchMedia',
    (query: string) =>
      ({
        matches: wide && query.includes('min-width'),
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      }) as unknown as MediaQueryList,
  );

beforeEach(() => {
  forgetAutomations();
  vi.clearAllMocks();
  openOwn.mockReturnValue(false);
  for (const t of LIST) dropAnswers(SCOPE.itemId, t.id);
  suggested.ids = ['friday', 'slack'];
  index = {
    listWebhooks: vi.fn(async () => ({ webhooks: [] })),
    listItems: vi.fn(async () => ({ items: [], next: null })),
  };
  width(true);
});
afterEach(() => {
  cleanup();
  setAiOff(false);
  vi.unstubAllGlobals();
});

describe('the gallery', () => {
  it('opens on what suits this item, then every group, and the list counts them', async () => {
    render(<Screen client={fakeClient()} />);
    await gallery();
    expect(screen.getByText('Picked for this. All 5 are on the left.')).toBeTruthy();
    expect(names('Suggested for a Studio')).toEqual(['friday', 'slack']);
    expect(names('Keep It Safe')).toEqual(['friday']);
    expect(names('Teamwork')).toEqual(['slack', 'person', 'record', 'page']);
    const rail = screen.getByRole('navigation', { name: 'Template groups' });
    expect(
      within(rail)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['For This Space2', 'Keep It Safe1', 'Teamwork4', 'All5']);
    fireEvent.click(within(rail).getByRole('button', { name: /Keep It Safe/ }));
    expect(screen.queryByText('Suggested for a Studio')).toBeNull();
    expect(screen.queryByRole('list', { name: 'Teamwork' })).toBeNull();
    fireEvent.click(within(rail).getByRole('button', { name: /^All/ }));
    expect(names('Teamwork')).toHaveLength(4);
  });

  it('draws each card from its rule, and says what is not set up', async () => {
    index.listWebhooks.mockResolvedValue({ webhooks: [hook('w1', 'json')] });
    render(<Screen client={fakeClient()} />);
    await gallery();
    expect(within(card('person')!).getByRole('img').getAttribute('aria-label')).toBe(
      'Someone Joins, then 2 Days, then The Right Person, then Email One Person',
    );
    await waitFor(() =>
      expect(card('slack')!.querySelector('[data-template-needs]')?.textContent).toBe(
        'Needs Slack',
      ),
    );
    expect(card('record')!.textContent).toContain('Needs a Knowledgebase');
    expect(card('page')!.textContent).toContain('Needs a Page');
    expect(card('friday')!.querySelector('[data-template-needs]')).toBeNull();
    // One read of each, however many cards.
    expect(index.listWebhooks).toHaveBeenCalledTimes(1);
    expect(index.listItems).toHaveBeenCalledTimes(1);
  });

  it('calls nothing missing that it couldn’t read', async () => {
    index.listWebhooks.mockRejectedValue(new Error('offline'));
    index.listItems.mockRejectedValue(new Error('offline'));
    render(<Screen client={fakeClient()} />);
    await gallery();
    await act(async () => {});
    expect(card('slack')!.querySelector('[data-template-needs]')).toBeNull();
    expect(card('record')!.querySelector('[data-template-needs]')).toBeNull();
  });

  it('hands over the templates the rules do already', async () => {
    const on = fakeRule({
      id: 'r9',
      name: 'Mine',
      trigger: { kind: 'scheduled' },
      steps: [{ kind: 'take_snapshot', name: 'x' } as never],
    });
    render(<Screen client={fakeClient([on])} />);
    await gallery();
    expect(seenOn).toHaveBeenLastCalledWith(['friday']);
    expect(names('Suggested for a Studio')).toEqual(['slack']);
  });

  it('opens with no first view when there is nothing to suggest', async () => {
    suggested.ids = [];
    render(<Screen client={fakeClient()} />);
    expect(await screen.findByRole('heading', { name: 'Keep It Safe' })).toBeTruthy();
    expect(screen.queryByText('Suggested for a Studio')).toBeNull();
  });

  it('is a row of chips on a phone', async () => {
    width(false);
    render(<Screen client={fakeClient()} />);
    await gallery();
    expect(screen.getByText('Picked for this. All 5 are above.')).toBeTruthy();
    const chips = screen.getByRole('group', { name: 'Template groups' });
    fireEvent.click(within(chips).getByRole('button', { name: 'Teamwork 4' }));
    expect(
      within(chips).getByRole('button', { name: 'Teamwork 4' }).getAttribute('aria-pressed'),
    ).toBe('true');
    expect(screen.queryByRole('list', { name: 'Keep It Safe' })).toBeNull();
  });

  it('shows the suggestions alone to an item with no rules, with the way to them all', async () => {
    render(<Screen client={fakeClient([])} initial={{ view: 'rules' }} />);
    await gallery();
    expect(screen.queryByRole('textbox', { name: 'Find a template' })).toBeNull();
    expect(card('person')).toBeNull();
    press('See All 5 Templates');
    expect(at()).toEqual({ view: 'templates' });
  });
});

describe('searching', () => {
  it('finds by name, step and other words, in the groups’ place', async () => {
    render(<Screen client={fakeClient()} />);
    await gallery();
    search('backup');
    expect(await screen.findByRole('status', { name: '' }).then((h) => h.textContent)).toBe(
      '1 for “backup”',
    );
    expect(names('Templates for backup')).toEqual(['friday']);
    expect(screen.queryByRole('list', { name: 'Teamwork' })).toBeNull();
    // A step's word and a group's.
    search('joins');
    expect(await screen.findByText('1 for “joins”')).toBeTruthy();
    search('teamwork');
    expect(await screen.findByText('4 for “teamwork”')).toBeTruthy();
  });

  it('says what can’t be done yet, and takes the words to Describe a Rule', async () => {
    render(<Screen client={fakeClient()} />);
    await gallery();
    search('post to instagram');
    expect(await screen.findByText('No Template for “post to instagram”')).toBeTruthy();
    expect(screen.getByText(/It can’t post to Instagram yet. Say what you’d like/)).toBeTruthy();
    press('Describe a Rule');
    const box = await screen.findByRole<HTMLTextAreaElement>('textbox', {
      name: 'Describe the rule',
    });
    expect(box.value).toBe('post to instagram');
  });

  it('offers other words, and a way back', async () => {
    render(<Screen client={fakeClient()} />);
    await gallery();
    search('zebra');
    await screen.findByText('No Template for “zebra”');
    press('Backup');
    expect(await screen.findByText('1 for “Backup”')).toBeTruthy();
    search('zebra');
    await screen.findByText('No Template for “zebra”');
    const [clear] = screen.getAllByRole('button', { name: 'Clear Search' }).slice(-1);
    fireEvent.click(clear!);
    await gallery();
  });

  it('with AI off leaves out what uses it, and Describe a Rule', async () => {
    setAiOff(true);
    render(<Screen client={fakeClient()} />);
    await gallery();
    expect(card('record')).toBeNull();
    expect(screen.getByText('Picked for this. All 4 are on the left.')).toBeTruthy();
    search('zebra');
    await screen.findByText('No Template for “zebra”');
    expect(screen.queryByRole('button', { name: 'Describe a Rule' })).toBeNull();
    expect(screen.getByText('Try another word.')).toBeTruthy();
  });
});

describe('one opened', () => {
  it('is turned on as it stands, and can be undone or opened', async () => {
    const client = fakeClient();
    render(<Screen client={client} />);
    const box = await openCard('friday');
    expect(within(box).getByText('Uses 1 automation run each time.')).toBeTruthy();
    fireEvent.change(within(box).getByRole('combobox', { name: 'Every' }), {
      target: { value: '1' },
    });
    fireEvent.change(within(box).getByRole('combobox', { name: 'At' }), {
      target: { value: '09:15' },
    });
    await turnOn();
    expect(saved(client)).toMatchObject({
      name: 'Snapshot Every Friday',
      trigger: { days: [1], at: '09:15' },
    });
    expect(client.toggle).toHaveBeenCalledWith(SCOPE, 'r2', true);
    expect(at()).toEqual({ view: 'rules' });
    const spec = toast.action.mock.calls[0]![0] as ToastActionSpec;
    expect(spec.message).toMatch(/ is on\.$/);
    expect(spec.actions.map((a) => a.label)).toEqual(['Open Rule', 'Undo']);
    await act(async () => spec.actions[1]!.onSelect());
    expect(client.remove).toHaveBeenCalledWith(SCOPE, 'r2');
    act(() => spec.actions[0]!.onSelect());
    expect(at()).toEqual({ view: 'rule', ruleId: 'r2' });
  });

  it('holds Turn On for what nobody could guess, and leaves out what is optional', async () => {
    const client = fakeClient();
    render(<Screen client={client} />);
    const box = await openCard('person');
    expect(within(box).getByRole('button', { name: 'Turn On' })).toHaveProperty('disabled', true);
    fireEvent.change(within(box).getByRole('spinbutton', { name: 'After how long?' }), {
      target: { value: '3' },
    });
    fireEvent.change(within(box).getByRole('combobox', { name: 'Who is told?' }), {
      target: { value: 'ben' },
    });
    await turnOn();
    expect(saved(client)).toMatchObject({
      conditions: [],
      steps: [{ hours: 72 }, { to: { person: 'ben' } }],
    });
  });

  it('goes on to the builder as an ordinary rule, what was answered with it', async () => {
    render(<Screen client={fakeClient()} />);
    const box = await openCard('person');
    fireEvent.change(within(box).getByRole('combobox', { name: 'Whose?' }), {
      target: { value: 'ana' },
    });
    press('Open in Builder');
    expect(at()).toMatchObject({
      view: 'rule',
      ruleId: null,
      kept: {
        body: { conditions: [{ who: [{ person: 'ana' }] }] },
        picks: [{ path: 'steps.1', pick: 'person' }],
      },
    });
    expect(
      (await screen.findByRole<HTMLInputElement>('textbox', { name: 'Rule name' })).value,
    ).toBe('Tell One Person');
  });

  it('says why it was refused, and keeps what was set', async () => {
    const client = fakeClient();
    client.create.mockRejectedValueOnce(
      new AutomationRefusal(409, { error: 'automation_snapshots_full' }),
    );
    render(<Screen client={client} />);
    await openCard('friday');
    await turnOn();
    expect(screen.getByRole('alert').textContent).toContain('already keep 5 snapshots');
    client.create.mockRejectedValueOnce(new Error('offline'));
    await turnOn();
    expect(screen.getByRole('alert').textContent).toContain('Couldn’t turn this on');
    await turnOn();
    expect(at()).toEqual({ view: 'rules' });
  });

  it('reads at the item’s limit, and can’t be turned on', async () => {
    const many = Array.from({ length: 50 }, (_, i) => fakeRule({ id: `r${i}`, name: `R${i}` }));
    render(<Screen client={fakeClient(many)} />);
    const box = await openCard('friday');
    expect(
      within(box).getByText('This Space has all 50 rules it can hold. Delete one to add another.'),
    ).toBeTruthy();
    expect(within(box).getByRole('button', { name: 'Turn On' })).toHaveProperty('disabled', true);
  });

  it('closes back to the gallery', async () => {
    render(<Screen client={fakeClient()} />);
    const box = await openCard('friday');
    fireEvent.click(within(box).getByRole('button', { name: 'Close' }));
    expect(at()).toEqual({ view: 'templates' });
  });

  it('opens an app’s own window in its place, and the screen closes', async () => {
    openOwn.mockImplementation((id) => id === 'friday');
    const onClose = vi.fn();
    render(<Screen client={fakeClient()} onClose={onClose} />);
    await gallery();
    fireEvent.click(card('friday')!);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'Turn On' })).toBeNull();
  });

  it('opens alone, with nothing behind it, and closes the screen', async () => {
    const onClose = vi.fn();
    const client = fakeClient();
    render(
      <Screen
        client={client}
        initial={{ view: 'templates', start: 'friday', alone: true }}
        onClose={onClose}
      />,
    );
    await screen.findByRole('dialog', { name: 'Snapshot Every Friday' });
    expect(screen.queryByRole('heading', { name: 'Automations' })).toBeNull();
    await turnOn();
    expect(client.create).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('what isn’t set up', () => {
  it('takes the one channel there is without asking', async () => {
    index.listWebhooks.mockResolvedValue({ webhooks: [hook('w1', 'teams', 'Launch')] });
    const client = fakeClient();
    render(<Screen client={client} />);
    const box = await openCard('slack');
    expect(
      (await within(box).findByRole<HTMLSelectElement>('combobox', { name: 'Which channel?' }))
        .value,
    ).toBe('w1');
    expect(within(box).getByText(/Uses 2 automation runs each time/)).toBeTruthy();
    await turnOn();
    expect(saved(client).steps[0]).toMatchObject({ via: 'teams', webhook: 'w1', name: 'Launch' });
  });

  it('asks which of several', async () => {
    index.listWebhooks.mockResolvedValue({ webhooks: [hook('w1'), hook('w2', 'teams')] });
    render(<Screen client={fakeClient()} />);
    const box = await openCard('slack');
    const select = await within(box).findByRole('combobox', { name: 'Which channel?' });
    expect(within(box).getByRole('button', { name: 'Turn On' })).toHaveProperty('disabled', true);
    fireEvent.change(select, { target: { value: 'w2' } });
    expect(within(box).getByRole('button', { name: 'Turn On' })).toHaveProperty('disabled', false);
  });

  it('connects one and comes straight back, the answers kept', async () => {
    render(<Screen client={fakeClient()} />);
    const box = await openCard('slack');
    expect(await within(box).findByText('Slack isn’t connected yet')).toBeTruthy();
    press('Use Teams');
    press('Connect Teams');
    expect(at()).toEqual({ view: 'connections' });
    expect(screen.getByText(/“Feedback to Slack” is kept as you left it/)).toBeTruthy();
    await screen.findByTestId('connections');
    press('Added a Tool');
    expect(at()).toEqual({ view: 'connections' });
    index.listWebhooks.mockResolvedValue({ webhooks: [hook('w7')] });
    press('Added Slack');
    expect(at()).toEqual({ view: 'templates', start: 'slack' });
    const field = await screen.findByRole<HTMLSelectElement>('combobox', {
      name: 'Which channel?',
    });
    await waitFor(() => expect(field.value).toBe('w7'));
  });

  it('can be an email instead', async () => {
    const client = fakeClient();
    render(<Screen client={client} />);
    const box = await openCard('slack');
    await within(box).findByText('Slack isn’t connected yet');
    press('Use Email');
    expect(within(box).getByText(/goes to the owner by email instead/)).toBeTruthy();
    await turnOn();
    expect(saved(client).steps[0]).toMatchObject({
      kind: 'email',
      to: { owner: true },
      body: '{{comment}}',
    });
  });

  it('says who can connect one, to someone the index doesn’t let', async () => {
    index.listWebhooks.mockRejectedValue(new IndexError(403, 'forbidden'));
    render(<Screen client={fakeClient()} />);
    const box = await openCard('slack');
    expect(await within(box).findByText('Ask the owner to connect Slack.')).toBeTruthy();
    expect(within(box).queryByRole('button', { name: /Connect/ })).toBeNull();
  });

  it('reads the channels again after a failure', async () => {
    index.listWebhooks.mockRejectedValueOnce(new Error('offline'));
    render(<Screen client={fakeClient()} />);
    const box = await openCard('slack');
    await within(box).findByText(/Couldn’t read which channels/);
    index.listWebhooks.mockResolvedValue({ webhooks: [hook('w1')] });
    press('Try Again');
    expect(await within(box).findByRole('combobox', { name: 'Which channel?' })).toBeTruthy();
  });

  it('links to where a knowledgebase is made, and is ready once there is one', async () => {
    render(<Screen client={fakeClient()} />);
    const box = await openCard('record');
    const link = await within(box).findByRole('link', { name: 'Create a Knowledgebase' });
    expect(link.getAttribute('href')).toMatch(/\/new$/);
    expect(link.getAttribute('target')).toBe('_blank');
    expect(within(box).getByText(/It asks AI once each time/)).toBeTruthy();
    index.listItems.mockResolvedValue({
      items: [{ id: 'k1', app: 'liveknowledge', title: 'Wiki', access: 'edit' }],
      next: null,
    });
    cleanup();
    render(<Screen client={fakeClient()} />);
    const again = await openCard('record');
    await waitFor(() =>
      expect(within(again).getByRole('button', { name: 'Turn On' })).toHaveProperty(
        'disabled',
        false,
      ),
    );
  });

  it('goes to the app’s own place for what it lacks', async () => {
    const onClose = vi.fn();
    render(<Screen client={fakeClient()} onClose={onClose} />);
    const box = await openCard('page');
    expect(within(box).getByText('There is no page yet')).toBeTruthy();
    press('Add a Page');
    expect(madePage).toHaveBeenCalledTimes(1);
  });
});

describe('Describe a Rule’s examples', () => {
  const example = async (client: FakeClient, text: string) => {
    render(<Screen client={client} initial={{ view: 'rules' }} />);
    await screen.findByText('Nightly Snapshot');
    fireEvent.click(screen.getByRole('button', { name: /New Rule/ }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Describe a Rule' }));
    const box = await screen.findByRole('textbox', { name: 'Describe the rule' });
    press('Friday');
    fireEvent.change(box, { target: { value: text } });
    await act(async () => press('Draft Rule'));
  };

  it('open their template’s own rule, with no AI asked', async () => {
    const client = fakeClient();
    await example(client, 'Every Friday');
    expect(client.draft).not.toHaveBeenCalled();
    expect(
      (await screen.findByRole<HTMLInputElement>('textbox', { name: 'Rule name' })).value,
    ).toBe('Snapshot Every Friday');
  });

  it('are drafted once a word is changed', async () => {
    const client = fakeClient();
    await example(client, 'Every Friday at nine');
    expect(client.draft).toHaveBeenCalledWith(SCOPE, 'Every Friday at nine', expect.any(String));
  });
});

describe('an app that gives none of it', () => {
  it('has the gallery it always had: chips, tiles that open the builder, and nothing read', async () => {
    render(<Screen client={fakeClient()} guided={false} />);
    await screen.findByRole('group', { name: 'Template categories' });
    expect(document.querySelector('[data-guided-gallery]')).toBeNull();
    expect(document.querySelector('[data-template-scene="nightly"]')).toBeTruthy();
    expect(index.listWebhooks).not.toHaveBeenCalled();
    expect(index.listItems).not.toHaveBeenCalled();
    fireEvent.click(card('nightly')!);
    expect(at()).toEqual({ view: 'rule', ruleId: null, template: 'nightly' });
  });
});
