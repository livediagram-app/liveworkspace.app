// @vitest-environment jsdom

// The source line in an editor (liveworkspace/docs/specs/003-accounts/ai-keys.md "The source line (AiSource)"): it
// reads the account's keys over the app's bearer door, only for a signed-in person, names the item's team's key, opens
// Settings on its AI category, follows a key added there with no reload, and counts both events. Never the key.
import { act, cleanup, render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { announceAiKeyChanged } from '@liveworkspace/settings-ui/ai-source';
import { aiEnabledNow, setAiOff } from '@liveworkspace/settings-ui/ai-enabled';

const hoisted = vi.hoisted(() => ({
  track: vi.fn(),
  open: vi.fn(),
  bearer: vi.fn(async (): Promise<string | null> => 'bearer-1'),
}));
vi.mock('../../bindings', () => ({
  workbench: { track: hoisted.track, api: { currentBearer: hoisted.bearer } },
}));
vi.mock('../../lib/open-settings', () => ({ requestOpenSettings: hoisted.open }));

import { WorkbenchAiSource } from './WorkbenchAiSource';
import { aiKeyApplies, editorAiTeamId, sayItemOwner, useAiSourceScope } from './ai-source-scope';

function Editor({
  teamId,
  ownerId = 'user_ada',
  signedIn,
  itemId = 'item_1',
  children,
}: {
  itemId?: string;
  teamId: string | null;
  ownerId?: string;
  signedIn: boolean;
  children: React.ReactNode;
}) {
  useAiSourceScope({
    itemId,
    teamId,
    own: ownerId === 'user_ada',
    accountId: signedIn ? 'user_ada' : null,
  });
  return <>{children}</>;
}

const KEY = { provider: 'anthropic', model: 'claude-fable-5-2', hint: '4f2a', setAt: 1 };
const PROVIDERS = [
  {
    id: 'anthropic',
    label: 'Anthropic (Claude)',
    keyPrefix: 'sk-ant-',
    defaultModel: 'claude-fable-5-2',
    models: [{ id: 'claude-fable-5-2', label: 'Claude Fable 5.2' }],
  },
];
const MY_WORK = { id: 'my_user_ada', shared: false, key: null };
let held: Record<string, unknown>;
let off = false;
const fetchSpy = vi.fn(async (url: string, _init?: RequestInit) =>
  Response.json(url.endsWith('/ai-off') ? { off } : held),
);
// The calls the source line made, apart from the page's No AI read.
const keyCalls = () => fetchSpy.mock.calls.filter(([url]) => !url.endsWith('/ai-off'));

beforeEach(() => {
  held = { available: true, myWork: MY_WORK, teams: [], providers: PROVIDERS };
  off = false;
  vi.stubGlobal('fetch', fetchSpy);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const settle = () => act(async () => {});

describe('WorkbenchAiSource', () => {
  it('shows nothing, and reads nothing, for a guest', async () => {
    render(
      <Editor teamId={null} signedIn={false}>
        <WorkbenchAiSource />
      </Editor>,
    );
    await settle();
    expect(document.querySelector('[data-ai-source]')).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('reads Your Key once a key is added in the Settings it opened, with no reload, counting both', async () => {
    render(
      <Editor teamId={null} signedIn>
        <WorkbenchAiSource allowance="10 a day." id="src" />
      </Editor>,
    );
    await settle();
    expect(keyCalls()).toHaveLength(1);
    const [url, init] = keyCalls()[0]!;
    expect(url).toBe('/api/workspace/account/ai-key');
    expect((init!.headers as Record<string, string>)['authorization']).toBe('Bearer bearer-1');
    expect(screen.getByText('Built-in AI')).toBeTruthy();
    expect(screen.getByText('10 a day.')).toBeTruthy();

    act(() => screen.getByRole('button', { name: 'Setup Key, in Settings › AI' }).click());
    expect(hoisted.open).toHaveBeenCalledWith('ai');
    expect(hoisted.track).toHaveBeenCalledWith('UI', 'Opened', 'AiSourceSettings');

    held = { ...held, myWork: { ...MY_WORK, key: KEY } };
    await act(async () => announceAiKeyChanged());
    expect(screen.getByText('This Space’s Key')).toBeTruthy();
    expect(screen.getByText('Anthropic · Claude Fable 5.2 · No daily limits')).toBeTruthy();
    expect(hoisted.track).toHaveBeenCalledWith('UI', 'Added', 'AiSourceKey');
    expect(document.body.textContent).not.toContain('4f2a');
  });

  it('tells a dialog which AI the line shows as it changes, loading for a guest with no line', async () => {
    const kinds: string[] = [];
    const onKind = (kind: string) => kinds.push(kind);
    const { unmount } = render(
      <Editor teamId={null} signedIn={false}>
        <WorkbenchAiSource onKind={onKind} />
      </Editor>,
    );
    await settle();
    expect(kinds).toEqual(['loading']);
    unmount();
    kinds.length = 0;
    render(
      <Editor teamId={null} signedIn>
        <WorkbenchAiSource onKind={onKind} />
      </Editor>,
    );
    await settle();
    expect(kinds.at(-1)).toBe('built-in');
    held = { ...held, myWork: { ...MY_WORK, key: KEY } };
    await act(async () => announceAiKeyChanged());
    expect(kinds.at(-1)).toBe('key');
  });

  it('renders nothing on the server, even for an item whose owner was said', () => {
    // Its own item: what a fetch said stays said for the page, which the tests below share.
    act(() => sayItemOwner('item_server', 'user_bea'));
    const html = renderToString(
      <Editor itemId="item_server" teamId={null} ownerId="user_bea" signedIn>
        <WorkbenchAiSource />
      </Editor>,
    );
    // The scope is said by an effect, so a server render draws no line.
    expect(html).toBe('');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('names the key of the item’s space from the scope, or the space a dialog says', async () => {
    held = {
      ...held,
      teams: [{ id: 't1', name: 'Design', canManage: false, key: KEY }],
    };
    render(
      <Editor teamId="t1" signedIn>
        <WorkbenchAiSource />
        <WorkbenchAiSource spaceId={null} />
      </Editor>,
    );
    await settle();
    expect(screen.getByText('This Space’s Key')).toBeTruthy();
    expect(screen.getByText('Built-in AI')).toBeTruthy();
  });

  it('says a failed key, with Fix Key, where the dialog says signed in itself', async () => {
    render(
      <WorkbenchAiSource
        signedIn
        spaceId="my_user_ada"
        failure={{ source: 'team', provider: 'anthropic', kind: 'no-credit' }}
      />,
    );
    await settle();
    expect(screen.getByText('This Space’s Key Needs Attention')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Fix Key, in Settings › AI' })).toBeTruthy();
  });
});

describe('aiKeyApplies', () => {
  const open = (teamId: string | null, ownerId = 'user_ada') =>
    render(
      <Editor teamId={teamId} ownerId={ownerId} signedIn>
        <p />
      </Editor>,
    );

  it('is whether My Work has a key for an item in it, false on any failure to read', async () => {
    open(null);
    expect(await aiKeyApplies()).toBe(false);
    held = { ...held, myWork: { ...MY_WORK, key: KEY } };
    expect(await aiKeyApplies()).toBe(true);
    hoisted.bearer.mockResolvedValueOnce(null);
    expect(await aiKeyApplies()).toBe(false);
  });

  it('is never My Work’s key for an item in someone else’s, or with nothing open', async () => {
    held = {
      ...held,
      myWork: { ...MY_WORK, key: KEY },
      teams: [{ id: 'my_user_bea', name: 'Bea’s My Work', canManage: false, key: KEY }],
    };
    expect(await aiKeyApplies()).toBe(false);
    // Someone else's item, before its fetch says whose; then in Bea's My Work, which has a key of its own.
    open(null, 'user_bea');
    expect(await aiKeyApplies()).toBe(false);
    act(() => sayItemOwner('item_1', 'user_bea'));
    expect(await aiKeyApplies()).toBe(true);
    act(() => sayItemOwner('item_1', 'user_cy'));
    expect(await aiKeyApplies()).toBe(false);
  });

  it('keeps the owner’s space when a fetch says the same owner again', async () => {
    held = {
      ...held,
      teams: [{ id: 'my_user_bea', name: 'Bea’s My Work', canManage: false, key: KEY }],
    };
    open(null, 'user_bea');
    act(() => sayItemOwner('item_1', 'user_bea'));
    act(() => sayItemOwner('item_1', 'user_bea'));
    expect(await aiKeyApplies()).toBe(true);
  });

  it('is no team and no key for a guest, even on a team’s item', async () => {
    held = { ...held, teams: [{ id: 'team_1', name: 'Payments', canManage: false, key: KEY }] };
    render(
      <Editor teamId="team_1" signedIn={false}>
        <p />
      </Editor>,
    );
    expect(editorAiTeamId()).toBeNull();
    expect(await aiKeyApplies()).toBe(false);
  });

  it('is false when the keys come back in a shape the line cannot read', async () => {
    held = { available: true };
    open('team_1');
    expect(await aiKeyApplies()).toBe(false);
  });

  it('counts the open item’s team’s key, and no other space’s', async () => {
    const team = { id: 'team_1', name: 'Payments', canManage: false, key: KEY };
    held = { ...held, teams: [team] };
    open('team_1');
    expect(editorAiTeamId()).toBe('team_1');
    expect(await aiKeyApplies()).toBe(true);
    held = { ...held, myWork: { ...MY_WORK, key: KEY }, teams: [{ ...team, key: null }] };
    expect(await aiKeyApplies()).toBe(false);
  });
});

describe('No AI in an editor', () => {
  it('reads the account’s choice for a signed-in person only, and follows it as Settings changes it', async () => {
    off = true;
    const { unmount } = render(
      <Editor teamId={null} signedIn>
        <p>{String(aiEnabledNow())}</p>
      </Editor>,
    );
    await settle();
    expect(fetchSpy.mock.calls.map(([url]) => url)).toContain('/api/workspace/account/ai-off');
    expect(aiEnabledNow()).toBe(false);
    off = false;
    await act(async () => announceAiKeyChanged());
    expect(aiEnabledNow()).toBe(true);
    unmount();
    // A guest's editor has no account choice: AI is on, and nothing is read.
    fetchSpy.mockClear();
    setAiOff(true);
    render(
      <Editor teamId={null} signedIn={false}>
        x
      </Editor>,
    );
    await settle();
    expect(aiEnabledNow()).toBe(true);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
