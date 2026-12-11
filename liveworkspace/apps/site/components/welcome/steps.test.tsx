// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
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
import { StageArt, type ArtState } from './art';
import { CLI_INSTALL, ToolsStep, toolsLive } from './ToolsStep';

// The welcome's steps (liveworkspace/docs/specs/003-accounts/onboarding.md "The flow"), each on its own: what it reads,
// what its Continue does, and every state it shows (loading, refused, connected, empty).

let ctx: StepContext & { said: string[]; run: (() => Promise<boolean>) | null; art: unknown[] };
beforeEach(() => {
  const said: string[] = [];
  const art: unknown[] = [];
  ctx = {
    said,
    art,
    run: null,
    setContinue: (run) => {
      ctx.run = run;
    },
    setArt: (patch) => art.push(patch),
    announce: (text) => said.push(text),
  };
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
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
    data: { available, key, providers },
  });

  it('moves on with Built-in AI and keeps nothing', async () => {
    const request = requestOf(() => answer());
    inStep(<AiStep request={request} />);
    expect(await screen.findByText(/costs you nothing and keeps no key/)).toBeTruthy();
    expect(await press()).toBe(true);
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('sends a typed key once, clears the field, and says it was saved', async () => {
    const request = requestOf((_, method) =>
      method === 'PUT' ? answer({ provider: 'anthropic', hint: 'abcd' }) : answer(),
    );
    inStep(<AiStep request={request} />);
    fireEvent.click(await screen.findByRole('radio', { name: /Your own key/ }));
    const field = await screen.findByLabelText('Anthropic API key');
    fireEvent.change(field, { target: { value: ' sk-ant-secret ' } });
    expect(await press()).toBe(true);
    expect(request).toHaveBeenLastCalledWith('/ai-key', 'PUT', {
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
    fireEvent.click(await screen.findByRole('radio', { name: /Your own key/ }));
    const field = await screen.findByLabelText<HTMLInputElement>('Anthropic API key');
    fireEvent.change(field, { target: { value: 'sk-ant-bad' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Anthropic refused that key. Check you copied all of it. Nothing was saved.',
    );
    expect(field.value).toBe('');
  });

  it('words other refusals as the account API does', () => {
    expect(keyRefusal('rate_limited', 'OpenAI')).toMatch(/Nothing was saved\.$/);
  });

  it('shows a kept key, an unreachable read and a deployment without keys', async () => {
    inStep(<AiStep request={requestOf(() => answer({ provider: 'openai', hint: null }))} />);
    expect(await screen.findByText('OpenAI key')).toBeTruthy();
    expect(await press()).toBe(true);
    cleanup();
    inStep(<AiStep request={requestOf(() => ({ ok: false, status: 503, error: 'x' }))} />);
    fireEvent.click(await screen.findByRole('radio', { name: /Your own key/ }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/Couldn’t reach/);
    cleanup();
    inStep(<AiStep request={requestOf(() => answer(null, false))} />);
    fireEvent.click(await screen.findByRole('radio', { name: /Your own key/ }));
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
    expect(screen.getByText('Signed in')).toBeTruthy();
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

describe('Start', () => {
  it('picks an app, shows its starting point and offers each import', async () => {
    const onPick = vi.fn();
    inStep(
      <StartStep
        app="livediagram"
        onPick={onPick}
        importHref={(s) => (s.id === 'confluence' ? null : `/import/${s.id}`)}
      />,
    );
    const radios = await screen.findAllByRole('radio');
    expect(radios).toHaveLength(6);
    expect(radios[0]!.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(screen.getByRole('radio', { name: /in liveknowledge/ }));
    expect(onPick).toHaveBeenCalledWith('liveknowledge');
    expect(screen.getByRole('link', { name: 'Notion' }).getAttribute('href')).toBe(
      '/import/notion',
    );
    expect(screen.queryByRole('link', { name: 'Confluence' })).toBeNull();
    expect(startQuery('liveknowledge')).toBe('category=team');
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

  it('moves straight on with nothing typed', async () => {
    const teams = host();
    inStep(<TeamStep teams={teams} invitations={[]} memberOf={2} onJoined={() => {}} />);
    expect(await screen.findByText(/already in 2 teams/)).toBeTruthy();
    expect(await press()).toBe(true);
    expect(teams.create).not.toHaveBeenCalled();
  });

  it('refuses an address that is not one, before making anything', async () => {
    const teams = host();
    inStep(<TeamStep teams={teams} invitations={[]} memberOf={0} onJoined={() => {}} />);
    fireEvent.change(await screen.findByLabelText('Team name'), { target: { value: 'Ops' } });
    fireEvent.change(screen.getByLabelText('Invite by email'), { target: { value: 'maya' } });
    expect(await press()).toBe(false);
    expect((await screen.findByRole('alert')).textContent).toMatch(/“maya” doesn’t look/);
    expect(teams.create).not.toHaveBeenCalled();
  });

  it('makes the team, invites each address and stays to show the join link', async () => {
    const teams = host();
    inStep(<TeamStep teams={teams} invitations={[]} memberOf={0} onJoined={() => {}} />);
    fireEvent.change(await screen.findByLabelText('Team name'), { target: { value: ' Ops ' } });
    fireEvent.change(screen.getByLabelText('Invite by email'), {
      target: { value: 'maya@example.com, no@example.com' },
    });
    expect(await press()).toBe(false);
    expect(teams.create).toHaveBeenCalledWith({ name: 'Ops' });
    expect(await screen.findByText(/1 invite sent/)).toBeTruthy();
    expect(screen.getByText('https://x/join/abc')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toMatch(/Couldn’t invite no@example.com/);
    expect(await press()).toBe(true);
  });

  it('moves on at once without a link, and says why a team could not be made', async () => {
    const teams = host();
    inStep(<TeamStep teams={teams} invitations={[]} memberOf={0} onJoined={() => {}} />);
    fireEvent.change(await screen.findByLabelText('Team name'), { target: { value: 'Ops' } });
    fireEvent.click(screen.getByRole('switch', { name: 'Make a join link' }));
    expect(await press()).toBe(true);
    expect(teams.resetInviteLink).not.toHaveBeenCalled();
    cleanup();
    const refused = host({
      create: vi.fn(async () => ({ ok: false as const, error: 'rate_limited' })),
    });
    inStep(<TeamStep teams={refused} invitations={[]} memberOf={0} onJoined={() => {}} />);
    fireEvent.change(await screen.findByLabelText('Team name'), { target: { value: 'Ops' } });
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
    expect(await screen.findByLabelText('Or make your own team')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Join Product Design' }));
    await act(async () => {});
    expect(teams.answer).toHaveBeenCalledWith('i1', true);
    expect(onJoined).toHaveBeenCalledWith('t1');
  });
});

describe('Connect', () => {
  const phone = (publicKey: string | null = 'pk', devices: { id: string }[] = []) =>
    ({
      app: 'liveworkspace',
      request: vi.fn(async () => ({ ok: true, data: { publicKey, devices } })),
    }) as unknown as PhoneHost;
  const drive = (connected: boolean, enabled = true) =>
    ({
      workspaceOrigin: 'https://www.liveworkspace.app',
      client: { config: async () => ({ ok: true, data: { enabled, connected } }) },
    }) as never;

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
    expect(connects[0]!.getAttribute('href')).toContain('/drive/connect');
    expect(
      await screen.findByRole('switch', { name: 'Notifications in this browser' }),
    ).toBeTruthy();
    expect(
      screen.getByText('Drive and Google sign-in open Google, then bring you back to this step.'),
    ).toBeTruthy();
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
    fireEvent.click(await screen.findByRole('button', { name: 'Add to Home Screen' }));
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
    fireEvent.click(screen.getByRole('switch', { name: 'Show my Google picture' }));
    await act(async () => {});
    expect(host.save).toHaveBeenLastCalledWith({ showPicture: false });
    fireEvent.click(screen.getByRole('button', { name: 'Change…' }));
    fireEvent.change(await screen.findByLabelText('Time zone'), {
      target: { value: 'Asia/Tokyo' },
    });
    await act(async () => {});
    expect(host.save).toHaveBeenLastCalledWith({ timeZone: 'Asia/Tokyo' });
    fireEvent.change(screen.getByLabelText('Display name'), { target: { value: 'Sam R' } });
    expect(await press()).toBe(true);
    expect(host.save).toHaveBeenLastCalledWith({ name: 'Sam R' });
    expect(zoneChip('Asia/Tokyo', new Date(Date.UTC(2026, 0, 1, 0, 5)))).toBe('Tokyo · 09:05');
    expect(zoneChip(null)).toBeNull();
  });

  it('puts the colour back and keeps the person on the step when a save fails', async () => {
    const host = profileHost(false);
    inStep(<YouStep host={host as never} profile={null} accountName="Sam" picture={null} />);
    const automatic = await screen.findByRole('radio', { name: /^Automatic/ });
    fireEvent.click(screen.getAllByRole('radio')[2]!);
    expect((await screen.findByRole('alert')).textContent).toBe('Couldn’t save that.');
    expect(automatic.getAttribute('aria-checked')).toBe('true');
    fireEvent.change(screen.getByLabelText('Display name'), { target: { value: 'Jo' } });
    expect(await press()).toBe(false);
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
    ai: { own: true, saved: true },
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
});
