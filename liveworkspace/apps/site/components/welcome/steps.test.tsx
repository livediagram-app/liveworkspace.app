// @vitest-environment jsdom
import { act, cleanup, fireEvent, waitFor, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ApiToken } from '@liveworkspace/api-schema/api-tokens';
import type { PendingInvitation, TeamsHost } from '@liveworkspace/explorer/new-team';
import type { PhoneHost } from '@liveworkspace/settings-ui/welcome';
import type { SettingsRequest } from '@liveworkspace/settings-ui/request';
import { StepCtx, type StepContext } from './flow-context';
import { AiStep, keyRefusal } from './AiStep';
import { ConnectStep } from './ConnectStep';
import { StartStep, startQuery } from './StartStep';
import { TeamStep } from './TeamStep';
import { YouStep, zoneChip } from './YouStep';
import { StageArt, type ArtItems, type ArtState } from './art';
import { ReduceMotionCtx } from './art/orbit';
import { CLI_INSTALL, ToolsStep, toolsLive } from './ToolsStep';

// The welcome's steps (liveworkspace/docs/specs/003-accounts/onboarding.md "The flow"), each on its own: what it reads,
// what its Continue does, and every state it shows (loading, refused, connected, empty).

let ctx: StepContext & {
  said: string[];
  run: (() => Promise<boolean>) | null;
  art: unknown[];
  items: ArtItems | null;
};
beforeEach(() => {
  const said: string[] = [];
  const art: unknown[] = [];
  ctx = {
    said,
    art,
    run: null,
    items: null,
    setContinue: (run) => {
      ctx.run = run;
    },
    setArt: (patch) => art.push(patch),
    announce: (text) => said.push(text),
    setArtItems: (items) => {
      ctx.items = items;
    },
  };
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const inStep = (node: ReactNode) => render(<StepCtx.Provider value={ctx}>{node}</StepCtx.Provider>);
const press = async () => {
  let moved = false;
  await act(async () => {
    moved = await ctx.run!();
  });
  return moved;
};
type Answer = { ok: true; data: unknown } | { ok: false; status: number; error: string };
const requestOf = (route: (path: string, method?: string, body?: unknown) => Answer) =>
  vi.fn(async (path: string, method?: string, body?: unknown) =>
    route(path, method, body),
  ) as unknown as SettingsRequest & ReturnType<typeof vi.fn>;

describe('Your AI', () => {
  const providers = [
    { id: 'anthropic', label: 'Anthropic', defaultModel: 'm', keyPrefix: 'sk-ant-' },
    { id: 'openai', label: 'OpenAI', defaultModel: 'g', keyPrefix: 'sk-' },
  ];
  const answer = (key: unknown = null, available = true) => ({
    ok: true as const,
    data: { available, myWork: { id: 'my_user_a', shared: false, key }, teams: [], providers },
  });

  it('moves on with Built-In AI and keeps nothing', async () => {
    const request = requestOf(() => answer());
    inStep(<AiStep request={request} />);
    expect(await screen.findByText('Free with your account')).toBeTruthy();
    expect(await press()).toBe(true);
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('sends a typed key once, clears the field, and says it was saved', async () => {
    const request = requestOf((_, method) =>
      method === 'PUT' ? answer({ provider: 'anthropic', hint: 'abcd' }) : answer(),
    );
    inStep(<AiStep request={request} />);
    fireEvent.click(await screen.findByRole('radio', { name: /My Work’s Key/ }));
    const field = await screen.findByLabelText('Anthropic API key');
    // Said before it is saved.
    expect(screen.getByText(/Anyone you add later can use this key too/).textContent).toContain(
      'Anthropic bills the key’s owner for everything the key runs.',
    );
    fireEvent.change(field, { target: { value: ' sk-ant-secret ' } });
    expect(await press()).toBe(true);
    expect(request).toHaveBeenLastCalledWith('/teams/my_user_a/ai-key', 'PUT', {
      provider: 'anthropic',
      model: 'm',
      key: 'sk-ant-secret',
    });
    expect(await screen.findByText('Anthropic key ending abcd')).toBeTruthy();
    expect(ctx.said).toContain('Anthropic key saved.');
  });

  it('keeps the person on the step when the provider refuses the key', async () => {
    const request = requestOf((_, method) =>
      method === 'PUT' ? { ok: false, status: 400, error: 'key_rejected' } : answer(),
    );
    inStep(<AiStep request={request} />);
    fireEvent.click(await screen.findByRole('radio', { name: /My Work’s Key/ }));
    const field = await screen.findByLabelText<HTMLInputElement>('Anthropic API key');
    fireEvent.change(field, { target: { value: 'sk-ant-bad' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Anthropic refused that key. Check you copied all of it. Nothing was saved.',
    );
    expect(field.value).toBe('');
  });

  it.each([
    ['kept', true],
    ['refused', false],
  ])('waits on Continue for a key still being checked, then %s', async (_, taken) => {
    let land: (answer: unknown) => void = () => {};
    const request = vi.fn((_path: string, method?: string) =>
      method === 'PUT' ? new Promise((resolve) => (land = resolve)) : Promise.resolve(answer()),
    ) as unknown as SettingsRequest;
    inStep(<AiStep request={request} />);
    fireEvent.click(await screen.findByRole('radio', { name: /My Work’s Key/ }));
    const field = await screen.findByLabelText('Anthropic API key');
    fireEvent.change(field, { target: { value: 'sk-ant-x' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    let moved: boolean | null = null;
    await act(async () => {
      void ctx.run!().then((ok) => (moved = ok));
    });
    expect(moved).toBeNull();
    await act(async () =>
      land(
        taken
          ? answer({ provider: 'anthropic', hint: 'abcd' })
          : { ok: false, status: 422, error: 'key_rejected' },
      ),
    );
    expect(moved).toBe(taken);
    // The one press sent the key, once.
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('offers its two choices in the picture, each picking as its option does', async () => {
    inStep(<AiStep request={requestOf(() => answer())} />);
    const own = await screen.findByRole('radio', { name: /My Work’s Key/ });
    expect(ctx.items?.['built-in']).toMatchObject({ label: 'Choose Built-In AI', pressed: true });
    await act(async () => ctx.items!.own!.run());
    expect(own.getAttribute('aria-checked')).toBe('true');
    expect(ctx.items?.own?.pressed).toBe(true);
  });

  it('links My Work’s Key to how to get each provider’s key, and the picked console, in new tabs', async () => {
    inStep(<AiStep request={requestOf(() => answer())} />);
    expect(screen.queryByText('Don’t have a key?')).toBeNull();
    fireEvent.click(await screen.findByRole('radio', { name: /My Work’s Key/ }));
    expect(await screen.findByText('Don’t have a key?')).toBeTruthy();
    const anthropic = screen.getByRole('link', { name: /How to get an Anthropic key/ });
    expect(anthropic.getAttribute('href')).toBe(
      '/help/account-and-data/ai-keys/#get-an-anthropic-key',
    );
    expect(
      screen.getByRole('link', { name: /How to get an OpenAI key/ }).getAttribute('href'),
    ).toBe('/help/account-and-data/ai-keys/#get-an-openai-key');
    const console = screen.getByRole('link', { name: /Open the Anthropic Console/ });
    for (const link of [anthropic, console]) {
      expect(link.getAttribute('target')).toBe('_blank');
      expect(link.getAttribute('rel')).toBe('noopener noreferrer');
    }
    fireEvent.change(screen.getByLabelText('Provider'), { target: { value: 'openai' } });
    expect(await screen.findByRole('link', { name: /Open the OpenAI dashboard/ })).toBeTruthy();
  });

  it('words other refusals as the account API does', () => {
    expect(keyRefusal('rate_limited', 'OpenAI')).toMatch(/Nothing was saved\.$/);
  });

  it('offers No AI under My Work’s Key, saved as the step is left, in the picture too', async () => {
    let off = false;
    const request = requestOf((path, method, body) => {
      if (path === '/ai-off' && method === 'PUT') off = (body as { off: boolean }).off;
      return { ok: true, data: { available: true, key: null, providers, off } };
    });
    inStep(<AiStep request={request} />);
    const radios = await screen.findAllByRole('radio');
    expect(
      radios.map((r) => r.textContent?.match(/^(Built-In AI|My Work’s Key|No AI)/)?.[1]),
    ).toEqual(['Built-In AI', 'My Work’s Key', 'No AI']);
    expect(ctx.items?.off).toMatchObject({ label: 'Choose No AI', pressed: false });
    await act(async () => ctx.items!.off!.run());
    expect(radios[2]!.getAttribute('aria-checked')).toBe('true');
    expect(await screen.findByText('Hidden in every app')).toBeTruthy();
    expect(ctx.art.at(-1)).toEqual({ ai: { own: false, saved: false, off: true } });
    expect(await press()).toBe(true);
    expect(request).toHaveBeenLastCalledWith('/ai-off', 'PUT', { off: true });
    // Back on the step with No AI kept: it starts there, and Built-In AI turns AI back on.
    cleanup();
    inStep(<AiStep request={request} />);
    const again = await screen.findByRole('radio', { name: /No AI/ });
    await vi.waitFor(() => expect(again.getAttribute('aria-checked')).toBe('true'));
    fireEvent.click(screen.getByRole('radio', { name: /Built-In AI/ }));
    expect(await press()).toBe(true);
    expect(request).toHaveBeenLastCalledWith('/ai-off', 'PUT', { off: false });
    expect(off).toBe(false);
  });

  it('keeps the person on the step when No AI could not be saved', async () => {
    const request = requestOf((path, method) =>
      path === '/ai-off' && method === 'PUT'
        ? { ok: false, status: 500, error: 'server_error' }
        : answer(),
    );
    inStep(<AiStep request={request} />);
    fireEvent.click(await screen.findByRole('radio', { name: /No AI/ }));
    expect(await press()).toBe(false);
    expect((await screen.findByRole('alert')).textContent).toMatch(/Settings › AI\.$/);
  });

  it('shows a kept key, an unreachable read and a deployment without keys', async () => {
    inStep(<AiStep request={requestOf(() => answer({ provider: 'openai', hint: null }))} />);
    expect(await screen.findByText('OpenAI key')).toBeTruthy();
    expect(await press()).toBe(true);
    cleanup();
    inStep(<AiStep request={requestOf(() => ({ ok: false, status: 503, error: 'x' }))} />);
    fireEvent.click(await screen.findByRole('radio', { name: /My Work’s Key/ }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/Couldn’t reach/);
    cleanup();
    inStep(<AiStep request={requestOf(() => answer(null, false))} />);
    fireEvent.click(await screen.findByRole('radio', { name: /My Work’s Key/ }));
    expect(await screen.findByText(/can’t be kept here/)).toBeTruthy();
  });
});

describe('Assistant and CLI', () => {
  const token = (source: ApiToken['source'], name: string | null, createdAt: number) =>
    ({ id: name ?? source, name, source, createdAt }) as ApiToken;

  it('reads which tools are connected from the tokens’ sources', () => {
    expect(toolsLive([])).toEqual({ mcp: null, cli: false });
    expect(
      toolsLive([
        token('mcp', 'Cursor', 1),
        token('mcp', 'Claude', 2),
        token('manual', 'Script', 3),
        token('cli', null, 4),
      ]),
    ).toEqual({ mcp: 'Claude', cli: true });
    expect(toolsLive([token('mcp', ' ', 1)]).mcp).toBe('your assistant');
  });

  it('shows Waiting, then Connected and Signed in as the tokens arrive, reading only while shown', async () => {
    vi.useFakeTimers();
    let tokens: ApiToken[] = [];
    const request = requestOf(() => ({ ok: true, data: { tokens } }));
    const onLive = vi.fn();
    inStep(<ToolsStep request={request} onLive={onLive} />);
    await act(async () => {});
    expect(screen.getAllByText('Waiting')).toHaveLength(2);
    expect(screen.getByText(CLI_INSTALL)).toBeTruthy();
    tokens = [token('mcp', 'Claude', 1), token('cli', null, 2)];
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });
    expect(screen.getByText('Connected · Claude')).toBeTruthy();
    expect(screen.getByText('Signed In')).toBeTruthy();
    expect(onLive).toHaveBeenLastCalledWith(true);
    expect(ctx.said).toEqual(['Connected: Claude.', 'The CLI is signed in.']);

    const calls = request.mock.calls.length;
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(9000);
    });
    expect(request.mock.calls.length).toBe(calls);
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(request.mock.calls.length).toBe(calls + 1);
    cleanup();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(9000);
    });
    expect(request.mock.calls.length).toBe(calls + 1);
  });
});

describe('Assistant and CLI’s links', () => {
  it('opens Other Assistants in a new tab, so the step stays', async () => {
    const request = requestOf(() => ({ ok: true, data: { tokens: [] } }));
    inStep(<ToolsStep request={request} onLive={() => {}} />);
    const link = await screen.findByRole('link', { name: /Other Assistants/ });
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noopener noreferrer');
  });
});

describe('Start', () => {
  it('with no app chosen: two of each app’s templates, none picked, and every import', async () => {
    const onPick = vi.fn();
    const onFilter = vi.fn();
    inStep(
      <StartStep
        app="livediagram"
        template={null}
        onPick={onPick}
        filter={null}
        onFilter={onFilter}
        onAllTemplates={vi.fn()}
        importHref={(s) => (s.id === 'confluence' ? null : `/import/${s.id}`)}
      />,
    );
    await waitFor(() => expect(screen.getAllByRole('radio')).toHaveLength(14));
    const radios = screen.getAllByRole('radio');
    expect(radios.some((r) => r.getAttribute('aria-checked') === 'true')).toBe(false);
    fireEvent.click(radios[1]!);
    expect(onPick).toHaveBeenCalledWith(
      'liveplanner',
      expect.objectContaining({ href: expect.any(String) }),
    );
    expect(onFilter).not.toHaveBeenCalled();
    const notion = screen.getByRole('link', { name: /Notion/ });
    expect(notion.getAttribute('href')).toBe('/import/notion');
    expect(notion.getAttribute('target')).toBe('_blank');
    expect(notion.getAttribute('rel')).toBe('noopener noreferrer');
    expect(screen.queryByRole('link', { name: /Confluence/ })).toBeNull();
  });

  it('with an app chosen: its Blank then top templates, up to ten, none picked for the person, and only its own imports', async () => {
    const onPick = vi.fn();
    inStep(
      <StartStep
        app="livediagram"
        template={null}
        onPick={onPick}
        filter="livediagram"
        onFilter={vi.fn()}
        onAllTemplates={vi.fn()}
        importHref={(s) => `/import/${s.id}`}
      />,
    );
    await waitFor(() => expect(screen.getAllByRole('radio').length).toBeGreaterThan(1));
    const radios = screen.getAllByRole('radio');
    expect(radios.length).toBeLessThanOrEqual(10);
    // Its own Blank first.
    expect(radios[0]!.textContent).toMatch(/^Blank /);
    expect(screen.getByRole('button', { name: 'All Apps' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /All Templates/ })).toBeTruthy();
    expect(onPick).not.toHaveBeenCalled();
    expect(screen.getByRole('link', { name: /draw\.io/ })).toBeTruthy();
    expect(screen.queryByRole('link', { name: /Notion/ })).toBeNull();
  });

  it('opens every app making the named template at once, as each app’s /new reads it', () => {
    expect(startQuery('livediagram')).toBe('template=flowchart');
    expect(startQuery('liveplanner')).toBe('template=kanban');
    expect(startQuery('livedocuments')).toBe('template=slide-deck');
    expect(startQuery('livedesign')).toBe('template=logo-design');
    expect(startQuery('livehuddle')).toBe('template=virtual-office');
    expect(startQuery('liveknowledge')).toBe('structure=company-knowledgebase');
    expect(startQuery('livesites')).toBe('template=blank-wireframe-browser');
  });

  it('offers each app in the picture, none chosen at first; the chosen one again shows every app', async () => {
    const onFilter = vi.fn();
    const { rerender } = inStep(
      <StartStep
        app="livediagram"
        template={null}
        onPick={vi.fn()}
        filter={null}
        onFilter={onFilter}
        onAllTemplates={vi.fn()}
        importHref={() => null}
      />,
    );
    await screen.findAllByRole('radio');
    expect(ctx.items?.livediagram).toMatchObject({
      label: 'Show livediagram’s templates',
      pressed: false,
    });
    // A name ending in s takes the apostrophe alone, so a screen reader doesn't say "livedocuments's".
    expect(ctx.items?.livedocuments?.label).toBe('Show livedocuments’ templates');
    ctx.items!.livedocuments!.run();
    expect(onFilter).toHaveBeenCalledWith('livedocuments');
    rerender(
      <StepCtx.Provider value={ctx}>
        <StartStep
          app="livediagram"
          template={null}
          onPick={vi.fn()}
          filter="livedocuments"
          onFilter={onFilter}
          onAllTemplates={vi.fn()}
          importHref={() => null}
        />
      </StepCtx.Provider>,
    );
    await waitFor(() => expect(ctx.items?.livedocuments?.pressed).toBe(true));
    ctx.items!.livedocuments!.run();
    expect(onFilter).toHaveBeenLastCalledWith(null);
  });
});

describe('Team', () => {
  const invitation: PendingInvitation = {
    id: 'i1',
    teamId: 't1',
    teamName: 'Product Design',
    organisation: null,
    role: 'member',
    invitedByName: 'Maya Chen',
    memberCount: 6,
    createdAt: 0,
  };
  const host = (over: Partial<TeamsHost> = {}) =>
    ({
      answer: vi.fn(async () => ({ ok: true, value: { teamId: 't1' } })),
      create: vi.fn(async ({ name }: { name: string }) => ({
        ok: true,
        value: { id: 'n1', name },
      })),
      invite: vi.fn(async (_: string, { email }: { email: string }) =>
        email.startsWith('no') ? { ok: false, error: 'x' } : { ok: true, value: {} },
      ),
      resetInviteLink: vi.fn(async () => ({ ok: true, value: { url: 'https://x/join/abc' } })),
      ...over,
    }) as unknown as TeamsHost;

  const yes = async () =>
    fireEvent.click(await screen.findByRole('button', { name: /Yes, make a team/ }));

  it('asks first, and moves straight on from the question or with nothing typed', async () => {
    const teams = host();
    inStep(<TeamStep teams={teams} invitations={[]} memberOf={2} onJoined={() => {}} />);
    expect(
      await screen.findByRole('group', { name: 'Do you want to create a team?' }),
    ).toBeTruthy();
    expect(screen.getByText(/already in 2 teams/)).toBeTruthy();
    expect(screen.queryByLabelText('Team Name')).toBeNull();
    expect(await press()).toBe(true);
    await yes();
    expect(await screen.findByLabelText('Team Name')).toBeTruthy();
    expect(await press()).toBe(true);
    expect(teams.create).not.toHaveBeenCalled();
  });

  it('No skips the step, Yes opens the fields and Not now asks again; arrows move between the two', async () => {
    const onNo = vi.fn();
    inStep(
      <TeamStep teams={host()} invitations={[]} memberOf={0} onJoined={() => {}} onNo={onNo} />,
    );
    const yesTile = await screen.findByRole('button', { name: /Yes, make a team/ });
    const noTile = screen.getByRole('button', { name: /No, just me/ });
    yesTile.focus();
    fireEvent.keyDown(yesTile, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(noTile);
    fireEvent.keyDown(noTile, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(yesTile);
    fireEvent.keyDown(yesTile, { key: 'a' });
    expect(document.activeElement).toBe(yesTile);
    fireEvent.click(noTile);
    expect(onNo).toHaveBeenCalledTimes(1);
    fireEvent.click(yesTile);
    const field = await screen.findByLabelText('Team Name');
    expect(document.activeElement).toBe(field);
    fireEvent.click(screen.getByRole('button', { name: 'Not Now' }));
    expect(await screen.findByRole('button', { name: /Yes, make a team/ })).toBe(
      document.activeElement,
    );
  });

  it('refuses an address that is not one, before making anything', async () => {
    const teams = host();
    inStep(<TeamStep teams={teams} invitations={[]} memberOf={0} onJoined={() => {}} />);
    await yes();
    fireEvent.change(await screen.findByLabelText('Team Name'), { target: { value: 'Ops' } });
    fireEvent.change(screen.getByLabelText('Invite by Email'), { target: { value: 'maya' } });
    expect(await press()).toBe(false);
    const field = screen.getByLabelText('Invite by Email');
    await waitFor(() => expect(field.getAttribute('aria-invalid')).toBe('true'));
    expect(screen.getByText(/“maya” doesn’t look/)).toBeTruthy();
    expect((field as HTMLInputElement).value).toBe('maya');
    expect(teams.create).not.toHaveBeenCalled();
  });

  it('makes the team in a new organisation named after it, invites each address and stays to show the join link', async () => {
    const teams = host();
    const onMade = vi.fn();
    inStep(
      <TeamStep teams={teams} invitations={[]} memberOf={0} onJoined={() => {}} onMade={onMade} />,
    );
    await yes();
    fireEvent.change(await screen.findByLabelText('Team Name'), { target: { value: ' Ops ' } });
    expect(screen.getByLabelText('Organisation (Optional)')).toBeTruthy();
    expect(
      screen.getByText(/Leave it empty to keep the team on its own, beside your own space/),
    ).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Invite by Email'), {
      target: { value: 'maya@example.com, no@example.com' },
    });
    expect(await press()).toBe(false);
    expect(teams.create).toHaveBeenCalledWith({ name: 'Ops', onItsOwn: true });
    expect(await screen.findByText(/1 invite sent/)).toBeTruthy();
    expect(screen.getByText('https://x/join/abc')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toMatch(/Couldn’t invite no@example.com/);
    expect(onMade).toHaveBeenCalledWith(expect.objectContaining({ id: 'n1', name: 'Ops' }));
    expect(await press()).toBe(true);
  });

  it('names the new organisation, or makes the team in one the person runs', async () => {
    const teams = host();
    const organisations = [
      { id: 'o1', name: 'Harbour Lane', role: 'admin' as const },
      { id: 'o2', name: 'Elsewhere', role: 'member' as const },
    ];
    inStep(
      <TeamStep
        teams={teams}
        invitations={[]}
        memberOf={1}
        organisations={organisations}
        onJoined={() => {}}
      />,
    );
    await yes();
    fireEvent.change(await screen.findByLabelText('Team Name'), { target: { value: 'Ops' } });
    const choice = screen.getByLabelText<HTMLSelectElement>('Organisation');
    expect([...choice.options].map((o) => o.textContent)).toEqual([
      'A New Organisation',
      'Harbour Lane',
    ]);
    fireEvent.change(screen.getByLabelText('New Organisation’s Name (Optional)'), {
      target: { value: ' Northwind ' },
    });
    fireEvent.click(screen.getByRole('switch', { name: 'Make a Join Link' }));
    expect(await press()).toBe(true);
    expect(teams.create).toHaveBeenLastCalledWith({ name: 'Ops', organisation: 'Northwind' });
    cleanup();
    const inside = host();
    inStep(
      <TeamStep
        teams={inside}
        invitations={[]}
        memberOf={1}
        organisations={organisations}
        onJoined={() => {}}
      />,
    );
    await yes();
    fireEvent.change(await screen.findByLabelText('Team Name'), { target: { value: 'Ops' } });
    fireEvent.change(screen.getByLabelText('Organisation'), { target: { value: 'o1' } });
    expect(screen.queryByLabelText('New Organisation’s Name (Optional)')).toBeNull();
    fireEvent.click(screen.getByRole('switch', { name: 'Make a Join Link' }));
    expect(await press()).toBe(true);
    expect(inside.create).toHaveBeenLastCalledWith({ name: 'Ops', organisationId: 'o1' });
  });

  it('asks to join an organisation whose name is taken, as New Team does', async () => {
    const teams = host({
      searchOrganisations: vi.fn(async (q: string) => ({
        exact:
          q.toLowerCase() === 'just eat takeaway' ? { id: 'o9', name: 'Just Eat Takeaway' } : null,
        matches: [],
      })),
    });
    inStep(<TeamStep teams={teams} invitations={[]} memberOf={0} onJoined={() => {}} />);
    await yes();
    fireEvent.change(await screen.findByLabelText('Team Name'), { target: { value: 'Riders' } });
    fireEvent.change(screen.getByLabelText('Organisation (Optional)'), {
      target: { value: 'just eat takeaway' },
    });
    expect(
      await screen.findByText(
        'An organisation with this name already exists. Ask its admins to add this team. Continue asks to join it.',
      ),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('switch', { name: 'Make a Join Link' }));
    expect(await press()).toBe(true);
    expect(teams.create).toHaveBeenLastCalledWith({ name: 'Riders', joinOrganisationId: 'o9' });
  });

  it('takes a refusal naming a taken organisation, and stays to say so', async () => {
    const teams = host({
      create: vi.fn().mockResolvedValueOnce({
        ok: false,
        error: 'organisation_name_taken',
        organisation: { id: 'o9', name: 'Just Eat Takeaway' },
      }),
    });
    inStep(<TeamStep teams={teams} invitations={[]} memberOf={0} onJoined={() => {}} />);
    await yes();
    fireEvent.change(await screen.findByLabelText('Team Name'), { target: { value: 'Riders' } });
    fireEvent.change(screen.getByLabelText('Organisation (Optional)'), {
      target: { value: 'JET' },
    });
    expect(await press()).toBe(false);
    expect(await screen.findByText(/An organisation with this name already exists\./)).toBeTruthy();
  });

  it('shows a team made here again on coming back, rather than asking', async () => {
    inStep(
      <TeamStep
        teams={host()}
        invitations={[]}
        memberOf={0}
        onJoined={() => {}}
        made={{ id: 'n1', name: 'Ops', invited: [], link: 'https://x/join/abc' }}
      />,
    );
    expect(await screen.findByText(/Ops is ready/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Yes, make a team/ })).toBeNull();
    expect(await press()).toBe(true);
  });

  it('moves on at once without a link, and says why a team could not be made', async () => {
    const teams = host();
    inStep(<TeamStep teams={teams} invitations={[]} memberOf={0} onJoined={() => {}} />);
    await yes();
    fireEvent.change(await screen.findByLabelText('Team Name'), { target: { value: 'Ops' } });
    fireEvent.click(screen.getByRole('switch', { name: 'Make a Join Link' }));
    expect(await press()).toBe(true);
    expect(teams.resetInviteLink).not.toHaveBeenCalled();
    cleanup();
    const refused = host({
      create: vi.fn(async () => ({ ok: false as const, error: 'rate_limited' })),
    });
    inStep(<TeamStep teams={refused} invitations={[]} memberOf={0} onJoined={() => {}} />);
    await yes();
    fireEvent.change(await screen.findByLabelText('Team Name'), { target: { value: 'Ops' } });
    expect(await press()).toBe(false);
    expect(await screen.findByRole('alert')).toBeTruthy();
  });

  it('shows invitations first and joins one in a click', async () => {
    const onJoined = vi.fn();
    const teams = host();
    inStep(
      <TeamStep
        teams={teams}
        invitations={[invitation]}
        memberOf={0}
        onJoined={onJoined}
        now={0}
      />,
    );
    expect(await screen.findByText('Or Make Your Own Team')).toBeTruthy();
    // Invitations keep today's path: no question first.
    expect(screen.queryByRole('button', { name: /Yes, make a team/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Join Product Design' }));
    await act(async () => {});
    expect(teams.answer).toHaveBeenCalledWith('i1', true);
    // Joined in the welcome: it carries on, told which invitation and team (no leaving for the team).
    expect(onJoined).toHaveBeenCalledWith({ invitationId: 'i1', teamName: 'Product Design' });
  });
});

describe('Connect', () => {
  const phone = (publicKey: string | null = 'pk', devices: { id: string }[] = []) =>
    ({
      app: 'liveworkspace',
      request: vi.fn(async () => ({ ok: true, data: { publicKey, devices } })),
    }) as unknown as PhoneHost;
  const drive = (connected: boolean, enabled = true, included = true) =>
    ({
      workspaceOrigin: 'https://www.liveworkspace.app',
      myWork: async () => 'my_user_1',
      client: {
        // A team of theirs has a sync whatever My Work has: the config alone never says My Work is on.
        config: async () => ({ ok: true, data: { enabled, connected: true } }),
        teamConnection: async () => ({ ok: true, data: { connected, included } }),
      },
    }) as never;

  it('shows Google Drive as Pro’s on a Free My Work, with nothing to press', async () => {
    inStep(
      <ConnectStep
        drive={drive(false, true, false)}
        signInMethods={async () => ({ google: 'linked' }) as never}
        connectGoogle={async () => true}
        phone={phone()}
        support="ready"
        here={() => 'https://www.liveworkspace.app/welcome'}
      />,
    );
    expect(
      await screen.findByText(/Comes with Pro: connect it on My Work’s People tab/),
    ).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Connect' })).toBeNull();
  });

  it('offers each connection that is not made yet', async () => {
    inStep(
      <ConnectStep
        drive={drive(false)}
        signInMethods={async () => ({ google: 'available' }) as never}
        connectGoogle={async () => true}
        phone={phone()}
        support="ready"
        here={() => 'https://www.liveworkspace.app/welcome'}
      />,
    );
    const connects = await screen.findAllByRole('link', { name: 'Connect' });
    const connect = new URL(connects[0]!.getAttribute('href')!);
    expect(connect.pathname).toBe('/drive/connect');
    expect(connect.searchParams.get('team')).toBe('my_user_1');
    expect(connect.searchParams.get('folder')).toBe('My Work (liveworkspace)');
    expect(
      await screen.findByRole('switch', { name: 'Notifications in This Browser' }),
    ).toBeTruthy();
    expect(
      screen.getByText(
        'Drive and Google Sign-In open Google, then bring you back to this step. Signing in with Google needs the Google account with your liveworkspace email; Drive can use any.',
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(
        'Keep a copy of everything in My Work in your Drive. Any Google account works.',
      ),
    ).toBeTruthy();
    expect(
      screen.getByText('One-click sign-in with the Google account for your liveworkspace email'),
    ).toBeTruthy();
  });

  // Work Tracker 1776: Google Sign-In needs the account's own address; Drive takes any Google account; a refusal or
  // a Drive failure comes back here and is said in place.
  it('names the address Google Sign-In needs, and says a refusal Google’s way back brought, once', async () => {
    window.history.replaceState(null, '', '/welcome?step=connect&error=email_does_not_match');
    inStep(
      <ConnectStep
        drive={null}
        email="ada@example.com"
        signInMethods={async () => ({ google: 'available' }) as never}
        connectGoogle={async () => true}
        phone={phone(null)}
        support="unsupported"
      />,
    );
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toMatch(/That Google account uses a different email address/);
    expect(window.location.search).toBe('?step=connect');
    // "for" stays with the address (a no-break space), never alone on a phone's line.
    // The address sits on a line of its own, so "for" is never left alone on a phone's line.
    const address = await screen.findByText('ada@example.com');
    expect(address.className).toContain('block');
    expect(address.parentElement!.className).toContain('hidden lg:inline');
    // A phone's narrower tile says which account in words.
    expect(
      screen.getByText('One-click sign-in with the Google account for your liveworkspace email')
        .className,
    ).toBe('lg:hidden');
    expect(address.parentElement!.textContent).toBe(
      'One-click sign-in with the Google account for ada@example.com',
    );
    // The alert says the same-email rule, so the note doesn't say it again.
    expect(
      screen.getByText('Google Sign-In opens Google, then brings you back to this step.'),
    ).toBeTruthy();
    expect(
      screen.queryByText(/It needs the Google account with your liveworkspace email/),
    ).toBeNull();
    window.history.replaceState(null, '', '/');
  });

  it('keeps the same-email rule in the note while no refusal shows', async () => {
    inStep(
      <ConnectStep
        drive={null}
        signInMethods={async () => ({ google: 'available' }) as never}
        connectGoogle={async () => true}
        phone={phone(null)}
        support="unsupported"
      />,
    );
    expect(
      await screen.findByText(
        'Google Sign-In opens Google, then brings you back to this step. It needs the Google account with your liveworkspace email.',
      ),
    ).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('says a Drive connect that was cancelled or failed, and takes it off the address', async () => {
    for (const [outcome, words] of [
      ['cancelled', 'Google Drive wasn’t connected. Connect whenever you’re ready.'],
      ['failed', 'Google Drive couldn’t be connected. Try again in a moment.'],
    ] as const) {
      window.history.replaceState(null, '', `/welcome?step=connect&drive=${outcome}`);
      inStep(
        <ConnectStep
          drive={drive(false)}
          signInMethods={async () => null}
          connectGoogle={async () => true}
          phone={phone(null)}
          support="unsupported"
          here={() => 'https://www.liveworkspace.app/welcome?step=connect'}
        />,
      );
      expect((await screen.findByRole('alert')).textContent).toBe(words);
      expect(window.location.search).toBe('?step=connect');
      expect(
        screen.getByText(
          'Drive opens Google, then brings you back to this step. Any Google account works.',
        ),
      ).toBeTruthy();
      cleanup();
    }
    window.history.replaceState(null, '', '/');
  });

  it('still says a failed Drive connect when its effect runs again as the step opens', async () => {
    // As React's development double run does (the welcome on next dev said nothing, Work Tracker 1776): the second
    // run must not find the address already cleaned and drop the words.
    window.history.replaceState(null, '', '/welcome?step=connect&drive=failed');
    const step = () => (
      <ConnectStep
        drive={drive(false)}
        signInMethods={async () => null}
        connectGoogle={async () => true}
        phone={phone(null)}
        support="unsupported"
        here={() => 'https://www.liveworkspace.app/welcome?step=connect'}
      />
    );
    const { rerender } = inStep(step());
    rerender(<StepCtx.Provider value={ctx}>{step()}</StepCtx.Provider>);
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Google Drive couldn’t be connected. Try again in a moment.',
    );
    expect(window.location.search).toBe('?step=connect');
    window.history.replaceState(null, '', '/');
  });

  it('gives each its own tile, the note apart, and offers each in the picture as its tile’s action', async () => {
    const connectGoogle = vi.fn(async () => true);
    const assign = vi.fn();
    const real = window.location;
    const live = { assign } as unknown as Location;
    for (const key of [
      'href',
      'origin',
      'host',
      'hostname',
      'pathname',
      'search',
      'protocol',
    ] as const)
      Object.defineProperty(live, key, { get: () => real[key] });
    vi.spyOn(window, 'location', 'get').mockReturnValue(live);
    const { container } = inStep(
      <ConnectStep
        drive={drive(false)}
        signInMethods={async () => ({ google: 'available' }) as never}
        connectGoogle={connectGoogle}
        phone={phone()}
        support="ready"
        here={() => 'https://www.liveworkspace.app/welcome'}
      />,
    );
    await screen.findByRole('switch', { name: 'Notifications in This Browser' });
    await screen.findAllByRole('link', { name: 'Connect' });
    const tiles = container.querySelectorAll('[data-connect-tile]');
    expect(tiles).toHaveLength(3);
    const note = screen.getByText(/open Google, then bring you back/);
    expect(note.closest('[data-connect-tile]')).toBeNull();
    // The step hands its items up in an effect, after its tiles are drawn.
    await waitFor(() => expect(ctx.items?.drive?.label).toBe('Connect Google Drive'));
    expect(ctx.items?.google?.label).toBe('Connect Google Sign-In');
    expect(ctx.items?.push?.label).toBe('Turn On Notifications');
    await act(async () => ctx.items!.google!.run());
    expect(connectGoogle).toHaveBeenCalledTimes(1);
    ctx.items!.drive!.run();
    expect(assign).toHaveBeenCalledWith(expect.stringContaining('/drive/connect'));
  });

  it('shows what is connected, and nothing to connect when nothing is offered', async () => {
    inStep(
      <ConnectStep
        drive={drive(true)}
        signInMethods={async () => ({ google: 'connected' }) as never}
        connectGoogle={async () => true}
        phone={phone()}
        support="ready"
      />,
    );
    expect(await screen.findByText('Syncing')).toBeTruthy();
    expect(await screen.findByText('Connected')).toBeTruthy();
    await waitFor(() => {
      expect(ctx.items?.drive).toMatchObject({ label: 'Google Drive is syncing', disabled: true });
      expect(ctx.items?.google).toMatchObject({
        label: 'Google Sign-In connected',
        disabled: true,
      });
    });
    cleanup();
    inStep(
      <ConnectStep
        drive={drive(false, false)}
        signInMethods={async () => null}
        connectGoogle={async () => true}
        phone={phone(null)}
        support="unsupported"
      />,
    );
    expect(await screen.findByText(/Nothing to connect in this browser/)).toBeTruthy();
  });

  it('says when Google cannot be reached, and shows Blocked and the Home Screen guide', async () => {
    inStep(
      <ConnectStep
        drive={null}
        signInMethods={async () => ({ google: 'available' }) as never}
        connectGoogle={async () => false}
        phone={phone()}
        support="blocked"
      />,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Connect' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/Couldn’t reach Google/);
    expect(screen.getByText('Blocked')).toBeTruthy();
    cleanup();
    inStep(
      <ConnectStep
        drive={null}
        signInMethods={async () => null}
        connectGoogle={async () => true}
        phone={phone()}
        support="needs-install"
      />,
    );
    await screen.findByRole('button', { name: 'Add to Home Screen' });
    expect(ctx.items?.push?.label).toBe('Add to Home Screen for Notifications');
    act(() => ctx.items!.push!.run());
    expect(await screen.findByRole('dialog')).toBeTruthy();
  });
});

describe('You', () => {
  const profileHost = (ok = true) => ({
    load: vi.fn(),
    save: vi.fn(async () => (ok ? { ok: true, data: {} } : { ok: false, error: 'server_error' })),
    onColour: vi.fn(),
    errorMessage: () => 'Couldn’t save that.',
  });
  const profile = {
    name: 'Sam Rivera',
    color: null,
    showPicture: true,
    googlePicture: 'https://example.com/p.png',
    timeZone: 'Europe/London',
  };

  it('saves a colour at once, the picture choice, a time zone and a changed name on Continue', async () => {
    const host = profileHost();
    inStep(
      <YouStep host={host as never} profile={profile as never} accountName="Sam" picture={null} />,
    );
    expect(await press()).toBe(true);
    expect(host.save).not.toHaveBeenCalled();
    fireEvent.click(screen.getAllByRole('radio')[1]!);
    await act(async () => {});
    expect(host.save).toHaveBeenLastCalledWith({ color: expect.any(String) });
    expect(ctx.said.at(-1)).toMatch(/saved\.$/);
    fireEvent.click(screen.getByRole('switch', { name: 'Show My Google Picture' }));
    await act(async () => {});
    expect(host.save).toHaveBeenLastCalledWith({ showPicture: false });
    fireEvent.change(await screen.findByLabelText('Time Zone'), {
      target: { value: 'Asia/Tokyo' },
    });
    await act(async () => {});
    expect(host.save).toHaveBeenLastCalledWith({ timeZone: 'Asia/Tokyo' });
    fireEvent.change(screen.getByLabelText('Display Name'), { target: { value: 'Sam R' } });
    expect(await press()).toBe(true);
    expect(host.save).toHaveBeenLastCalledWith({ name: 'Sam R' });
    const at = new Date(Date.UTC(2026, 0, 1, 0, 5));
    expect(zoneChip('Asia/Tokyo', at, 'en-GB')).toBe('Tokyo · 09:05');
    expect(zoneChip('Asia/Tokyo', at, 'en-US')).toMatch(/^Tokyo · 9:05\sAM$/);
    expect(zoneChip(null)).toBeNull();
  });

  it('picks a colour from the picture as its swatch does', async () => {
    const host = profileHost();
    inStep(<YouStep host={host as never} profile={null} accountName="Sam" picture={null} />);
    await screen.findByRole('radio', { name: /^Automatic/ });
    const [value, item] = Object.entries(ctx.items ?? {})[3]!;
    expect(item.label).toMatch(/^Choose /);
    expect(item.pressed).toBe(false);
    await act(async () => item.run());
    expect(host.save).toHaveBeenLastCalledWith({ color: value });
    expect(ctx.items?.[value]?.pressed).toBe(true);
  });

  it('puts the colour back and keeps the person on the step when a save fails', async () => {
    const host = profileHost(false);
    inStep(<YouStep host={host as never} profile={null} accountName="Sam" picture={null} />);
    const automatic = await screen.findByRole('radio', { name: /^Automatic/ });
    fireEvent.click(screen.getAllByRole('radio')[2]!);
    expect((await screen.findByRole('alert')).textContent).toBe('Couldn’t save that.');
    expect(automatic.getAttribute('aria-checked')).toBe('true');
    fireEvent.change(screen.getByLabelText('Display Name'), { target: { value: 'Jo' } });
    expect(await press()).toBe(false);
  });

  it('puts the time zone back when its save is refused', async () => {
    const host = profileHost(false);
    inStep(
      <YouStep host={host as never} profile={profile as never} accountName="Sam" picture={null} />,
    );
    const zone = await screen.findByLabelText<HTMLSelectElement>('Time Zone');
    fireEvent.change(zone, { target: { value: 'Asia/Tokyo' } });
    expect((await screen.findByRole('alert')).textContent).toBe('Couldn’t save that.');
    expect(zone.value).toBe('Europe/London');
  });

  it('shows the colour the server kept when an earlier pick is refused after a later one saved', async () => {
    const answers: ((ok: boolean) => void)[] = [];
    const host = {
      ...profileHost(),
      save: vi.fn(
        () =>
          new Promise((resolve) => {
            answers.push((ok) =>
              resolve(ok ? { ok: true, data: {} } : { ok: false, error: 'rate_limited' }),
            );
          }),
      ),
    };
    inStep(<YouStep host={host as never} profile={null} accountName="Sam" picture={null} />);
    await screen.findByRole('radio', { name: /^Automatic/ });
    const first = screen.getAllByRole('radio')[1]!;
    const second = screen.getAllByRole('radio')[2]!;
    fireEvent.click(first);
    fireEvent.click(second);
    await act(async () => answers[1]!(true));
    await act(async () => answers[0]!(false));
    expect(second.getAttribute('aria-checked')).toBe('true');
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('The stage', () => {
  const me: ArtState = {
    initials: 'SR',
    displayName: 'Sam Rivera',
    colour: { value: 'sky', deep: '#0369a1', name: 'Sky' },
    timeLabel: 'London · 09:00',
    teamName: 'Ops',
    invitees: ['maya@example.com'],
    invitation: { teamName: 'Product Design', inviter: 'Maya Chen', memberCount: 6, joined: false },
    connect: { drive: true, google: false, push: true },
    ai: { own: true, saved: true, off: false },
    tools: { mcp: true, cli: false },
    start: { app: 'livediagram', label: 'Flowchart' },
  };
  const screens = [
    'welcome',
    'you',
    'team',
    'invited',
    'connect',
    'ai',
    'tools',
    'start',
    'finish',
  ] as const;

  it.each(screens)(
    'draws %s for the desktop and the phone, hidden from screen readers',
    (screen) => {
      for (const phone of [false, true]) {
        const { container } = render(<StageArt screen={screen} me={me} phone={phone} />);
        expect(container.firstElementChild).toBeTruthy();
        expect(container.textContent).not.toMatch(/undefined|NaN/);
        cleanup();
      }
      const quiet = { ...me, invitees: [], teamName: '', timeLabel: null, invitation: null };
      const { container } = render(<StageArt screen={screen} me={quiet} phone={false} />);
      expect(container.textContent).not.toMatch(/undefined|NaN/);
    },
  );

  it('makes an offered item a named button doing its row’s work, and leaves the rest a picture', () => {
    const run = vi.fn();
    const items: ArtItems = {
      'built-in': { label: 'Choose Built-In AI', pressed: false, run },
      own: { label: 'Choose My Work’s Key', pressed: true, run: () => {} },
    };
    const { container } = render(<StageArt screen="ai" me={me} phone={false} items={items} />);
    const group = screen.getByRole('group', { name: 'Your AI, in the picture' });
    const button = screen.getByRole('button', { name: 'Choose Built-In AI' });
    expect(group.contains(button)).toBe(true);
    expect(button.getAttribute('aria-pressed')).toBe('false');
    expect(
      screen.getByRole('button', { name: 'Choose My Work’s Key' }).getAttribute('aria-pressed'),
    ).toBe('true');
    button.focus();
    expect(document.activeElement).toBe(button);
    fireEvent.click(button);
    expect(run).toHaveBeenCalledTimes(1);
    expect(Number.parseFloat(button.style.width)).toBeGreaterThanOrEqual(44);
    cleanup();
    render(<StageArt screen="ai" me={me} phone={false} />);
    expect(screen.queryByRole('button')).toBeNull();
    void container;
  });

  it('draws No AI as a third item under the prism, lit when picked, a button at least 44 px on a phone', () => {
    const run = vi.fn();
    const items: ArtItems = {
      'built-in': { label: 'Choose Built-In AI', pressed: false, run: () => {} },
      own: { label: 'Choose My Work’s Key', pressed: false, run: () => {} },
      off: { label: 'Choose No AI', pressed: true, run },
    };
    const offMe = { ...me, ai: { own: false, saved: false, off: true } };
    for (const phone of [false, true]) {
      render(<StageArt screen="ai" me={offMe} phone={phone} items={items} />);
      const off = screen.getByRole('button', { name: 'Choose No AI' });
      expect(off.getAttribute('aria-pressed')).toBe('true');
      expect(Number.parseFloat(off.style.width)).toBeGreaterThanOrEqual(44);
      fireEvent.click(off);
      cleanup();
    }
    expect(run).toHaveBeenCalledTimes(2);
    render(<StageArt screen="ai" me={offMe} phone={false} />);
    expect(screen.getByText('No AI')).toBeTruthy();
    expect(screen.getByText('Hidden in every app')).toBeTruthy();
  });

  it('offers Connect’s items as they orbit, disabled once done, each at least 44 px on a phone', () => {
    const run = vi.fn();
    render(
      <StageArt
        screen="connect"
        me={me}
        phone
        items={{
          drive: { label: 'Google Drive is syncing', run: () => {}, disabled: true },
          google: { label: 'Connect Google Sign-In', run },
        }}
      />,
    );
    const google = screen.getByRole('button', { name: 'Connect Google Sign-In' });
    fireEvent.click(google);
    expect(run).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Google Drive is syncing' }).disabled,
    ).toBe(true);
    expect(Number.parseFloat(google.style.width)).toBeGreaterThanOrEqual(44);
    expect(google.closest('[data-orbiter]')).toBeTruthy();
  });

  it('holds the orbits still where they start under reduced motion', () => {
    const draw = () =>
      [...document.querySelectorAll<HTMLElement>('[data-orbiter]')].map((el) => el.style.transform);
    render(
      <ReduceMotionCtx.Provider value>
        <StageArt screen="connect" me={me} phone={false} />
      </ReduceMotionCtx.Provider>,
    );
    const still = draw();
    expect(still).toHaveLength(3);
    cleanup();
    render(
      <ReduceMotionCtx.Provider value>
        <StageArt screen="connect" me={me} phone={false} />
      </ReduceMotionCtx.Provider>,
    );
    expect(draw()).toEqual(still);
  });
});
