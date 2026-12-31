// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AiKeyFailure } from '@liveworkspace/ai/key-failure';
import type { AiKeysAnswer, AiKeyState } from '../account-panels/ai/ai-keys';
import type { SettingsApiResult, SettingsRequest } from '../request';
import { AiSource } from './AiSource';
import {
  AI_KEY_CHANGED_EVENT,
  aiSourceOf,
  announceAiKeyChanged,
  type AiSourceLine,
} from './ai-source-model';
import { useAiSource, type AiSourceEvent } from './useAiSource';

// The source line (liveworkspace/docs/specs/003-accounts/ai-keys.md "The source line (AiSource)"): which AI a feature
// runs on, in the order the servers follow, its action for those who may change it, a failing key said with a fix,
// and a fresh read each time Settings › AI changes something. Never any part of a key.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const PROVIDERS: AiKeysAnswer['providers'] = [
  {
    id: 'anthropic',
    label: 'Anthropic (Claude)',
    keyPrefix: 'sk-ant-',
    defaultModel: 'claude-fable-5-2',
    models: [{ id: 'claude-fable-5-2', label: 'Claude Fable 5.2' }],
  },
  {
    id: 'openai',
    label: 'OpenAI',
    keyPrefix: 'sk-',
    defaultModel: 'gpt-6.2-astra',
    models: [{ id: 'gpt-6.2-astra', label: 'GPT-6.2 Astra' }],
  },
];
const MINE: AiKeyState = {
  provider: 'anthropic',
  model: 'claude-fable-5-2',
  hint: '4f2a',
  setAt: 1,
};
const TEAMS: AiKeyState = { provider: 'openai', model: 'gpt-6.2-astra', hint: '9b9b', setAt: 2 };
const answer = (over: Partial<AiKeysAnswer> = {}): AiKeysAnswer => ({
  available: true,
  teams: [],
  providers: PROVIDERS,
  ...over,
});
const failed = (over: Partial<AiKeyFailure> = {}): AiKeyFailure => ({
  source: 'team',
  provider: 'anthropic',
  kind: 'bad-key',
  ...over,
});

const mine = (key: AiKeyState | null) => ({ id: 'my_ada', shared: false, key });
const spaces = [
  { id: 'team-1', name: 'Design', canManage: false, key: TEAMS },
  { id: 'team-2', name: 'Ops', canManage: true, key: null },
];

describe('which AI the line names', () => {
  it('is built-in AI with no key, with the action for the space’s admins where keys can be kept', () => {
    expect(aiSourceOf(answer({ myWork: mine(null) }), 'my_ada')).toEqual({
      kind: 'built-in',
      canChange: true,
    });
    expect(aiSourceOf(answer({ myWork: mine(null), available: false }), 'my_ada')).toEqual({
      kind: 'built-in',
      canChange: false,
    });
    expect(aiSourceOf(answer({ teams: [{ ...spaces[1]!, canManage: false }] }), 'team-2')).toEqual({
      kind: 'built-in',
      canChange: false,
    });
  });

  it('is the key of the space the item is in, by provider and model, for its admins to change', () => {
    expect(aiSourceOf(answer({ myWork: mine(MINE) }), 'my_ada')).toEqual({
      kind: 'key',
      owner: 'space',
      provider: 'anthropic',
      model: 'Claude Fable 5.2',
      canChange: true,
    });
    expect(aiSourceOf(answer({ myWork: mine(MINE), teams: spaces }), 'team-1')).toEqual({
      kind: 'key',
      owner: 'space',
      provider: 'openai',
      model: 'GPT-6.2 Astra',
      canChange: false,
    });
  });

  it('never carries My Work’s key anywhere else: a space with none, one they are not in, or no item', () => {
    const held = answer({ myWork: mine(MINE), teams: spaces });
    for (const space of ['team-2', 'team-9', 'my_bea', null])
      expect(aiSourceOf(held, space).kind).toBe('built-in');
  });

  it('says a failed key, whose it is, and who may fix it', () => {
    const held = answer({ myWork: mine(MINE), teams: spaces });
    expect(aiSourceOf(held, 'my_ada', failed())).toMatchObject({
      kind: 'failed',
      owner: 'space',
      provider: 'anthropic',
      canChange: true,
    });
    expect(aiSourceOf(held, 'team-1', failed())).toMatchObject({ canChange: false });
    expect(aiSourceOf(held, null, failed())).toMatchObject({ owner: 'space', canChange: false });
    expect(aiSourceOf(held, null, failed({ source: 'item', provider: null }))).toMatchObject({
      owner: 'item',
      provider: null,
      canChange: false,
    });
  });

  it('announces a change on the window, for every mounted line', () => {
    const heard = vi.fn();
    window.addEventListener(AI_KEY_CHANGED_EVENT, heard);
    announceAiKeyChanged();
    window.removeEventListener(AI_KEY_CHANGED_EVENT, heard);
    expect(heard).toHaveBeenCalledTimes(1);
  });
});

let root: Root;
let host: HTMLDivElement;
beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const render = (node: React.ReactNode) => act(() => root.render(node));
const button = () => host.querySelector('button');

describe('the line', () => {
  it('says built-in AI with its allowance, and Setup Key', () => {
    const act_ = vi.fn();
    render(
      <AiSource line={{ kind: 'built-in', canChange: true }} act={act_} allowance="10 a day." />,
    );
    expect(host.textContent).toContain('Built-in AI');
    expect(host.textContent).toContain('10 a day.');
    expect(button()?.textContent).toBe('Setup Key');
    expect(button()?.getAttribute('aria-label')).toBe('Setup Key, in Settings › AI');
    expect(button()?.className).toContain('cursor-pointer');
    act(() => button()!.click());
    expect(act_).toHaveBeenCalledTimes(1);
  });

  it('centres each mark’s ink in its tile, not its box', () => {
    const lines: AiSourceLine[] = [
      { kind: 'built-in', canChange: true },
      { kind: 'key', owner: 'space', provider: 'anthropic', model: 'm', canChange: true },
      { kind: 'failed', owner: 'space', provider: 'anthropic', words: 'Refused.', canChange: true },
    ];
    for (const line of lines) {
      render(<AiSource line={line} />);
      const style = host.querySelector('[data-ai-source] > span > svg')?.getAttribute('style');
      expect(style, line.kind).toContain('--glyph-ink-t');
      expect(style, line.kind).toContain(
        'calc((var(--glyph-ink-b, 0px) - var(--glyph-ink-t, 0px)) / 2)',
      );
    }
  });

  it('names a key by provider and model with Change, and a team’s for its members with no action', () => {
    const key: AiSourceLine = {
      kind: 'key',
      owner: 'space',
      provider: 'anthropic',
      model: 'Claude Fable 5.2',
      canChange: true,
    };
    render(<AiSource line={key} act={() => {}} />);
    expect(host.textContent).toContain('This Space’s Key');
    expect(host.textContent).toContain('Anthropic · Claude Fable 5.2 · No daily limits');
    expect(button()?.textContent).toBe('Change');
    render(
      <AiSource
        line={{ ...key, owner: 'space', provider: 'openai', canChange: false }}
        act={null}
      />,
    );
    expect(host.textContent).toContain('This Space’s Key');
    expect(host.textContent).toContain('OpenAI');
    expect(host.textContent).toContain('Only this space’s admins can change it.');
    expect(button()).toBeNull();
    render(
      <AiSource
        line={{ ...key, owner: 'item' }}
        act={null}
        itemKeyName="This Knowledgebase’s Key"
      />,
    );
    expect(host.textContent).toContain('This Knowledgebase’s Key');
  });

  it('says a failed key in its words, with Fix Key', () => {
    render(
      <AiSource
        line={{
          kind: 'failed',
          owner: 'space',
          provider: 'anthropic',
          words: 'Anthropic refused it.',
          canChange: true,
        }}
        act={() => {}}
        id="src"
      />,
    );
    expect(host.querySelector('#src')?.getAttribute('data-ai-source')).toBe('failed');
    expect(host.textContent).toContain('This Space’s Key Needs Attention');
    expect(host.textContent).toContain('Anthropic refused it.');
    expect(button()?.textContent).toBe('Fix Key');
  });

  it('takes back the focus Settings returns on closing without its tooltip, and shows it on the next focus', () => {
    const key: AiSourceLine = {
      kind: 'key',
      owner: 'space',
      provider: 'anthropic',
      model: 'Claude Fable 5.2',
      canChange: true,
    };
    vi.useFakeTimers();
    render(<AiSource line={key} act={() => {}} />);
    const tooltip = () => document.querySelector('[role="tooltip"]');
    // A blur closes it after the hint's grace.
    const leave = () => {
      act(() => button()!.blur());
      act(() => {
        vi.advanceTimersByTime(2000);
      });
    };
    // Keyboard focus (jsdom counts every focus as keyboard) shows it.
    act(() => button()!.focus());
    expect(tooltip()?.textContent).toBe('Change, in Settings › AI');
    leave();
    expect(tooltip()).toBeNull();
    // Opened Settings, which hands focus back as it closes: no tooltip.
    act(() => button()!.click());
    act(() => button()!.focus());
    expect(document.activeElement).toBe(button());
    expect(tooltip()).toBeNull();
    // The person's own next focus is theirs again.
    leave();
    act(() => button()!.focus());
    expect(tooltip()).not.toBeNull();
    vi.useRealTimers();
  });

  it('holds its place while it reads, and shows nothing with nothing to say', () => {
    render(<AiSource line={{ kind: 'loading' }} act={null} id="src" />);
    expect(host.querySelector('[aria-busy]')?.id).toBe('src');
    render(<AiSource line={null} act={null} />);
    expect(host.innerHTML).toBe('');
  });
});

// A stand-in for the account API: answers what it holds now, so a test can change it between reads.
function accountApi(first: AiKeysAnswer | 'error') {
  let held = first;
  const request = vi.fn(async (): Promise<SettingsApiResult<unknown>> =>
    held === 'error' ? { ok: false, status: 503, error: 'down' } : { ok: true, data: held },
  ) as unknown as SettingsRequest & ReturnType<typeof vi.fn>;
  return { request, hold: (next: AiKeysAnswer | 'error') => (held = next) };
}

function Line(props: {
  request: SettingsRequest | null;
  spaceId?: string | null;
  failure?: AiKeyFailure | null;
  openSettings: () => void;
  track?: (event: AiSourceEvent) => void;
}) {
  const { line, act: action } = useAiSource(props);
  return <AiSource line={line} act={action} />;
}

const settle = () => act(async () => {});

describe('the line as a feature shows it', () => {
  it('reads once, opens Settings, and reads the space’s key once a key is added and Settings closes, with no reload', async () => {
    const api = accountApi(answer({ myWork: mine(null) }));
    const openSettings = vi.fn();
    const track = vi.fn();
    render(
      <Line request={api.request} spaceId="my_ada" openSettings={openSettings} track={track} />,
    );
    expect(host.querySelector('[aria-busy]')).not.toBeNull();
    await settle();
    expect(host.textContent).toContain('Built-in AI');
    expect(api.request).toHaveBeenCalledTimes(1);
    expect(api.request).toHaveBeenCalledWith('/ai-key');

    act(() => button()!.click());
    expect(openSettings).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledWith('opened');

    api.hold(answer({ myWork: mine(MINE) }));
    await act(async () => announceAiKeyChanged());
    expect(host.textContent).toContain('This Space’s Key');
    expect(button()?.textContent).toBe('Change');
    expect(track).toHaveBeenCalledWith('key-added');
    expect(track).toHaveBeenCalledTimes(2);
    expect(host.textContent).not.toContain('4f2a');
  });

  it('counts no key added when Settings was opened from a key', async () => {
    const api = accountApi(answer({ myWork: mine(MINE) }));
    const track = vi.fn();
    render(<Line request={api.request} spaceId="my_ada" openSettings={() => {}} track={track} />);
    await settle();
    act(() => button()!.click());
    await act(async () => announceAiKeyChanged());
    expect(track).toHaveBeenCalledTimes(1);
  });

  it('says a failure until Settings changes something, then the fresh answer', async () => {
    const api = accountApi(answer({ myWork: mine(MINE) }));
    render(
      <Line request={api.request} spaceId="my_ada" openSettings={() => {}} failure={failed()} />,
    );
    await settle();
    expect(host.textContent).toContain('Needs Attention');
    await act(async () => announceAiKeyChanged());
    expect(host.textContent).not.toContain('Needs Attention');
    expect(host.textContent).toContain('This Space’s Key');
  });

  it('shows nothing for a guest, or where the settings could not be read', async () => {
    render(<Line request={null} openSettings={() => {}} />);
    await settle();
    expect(host.innerHTML).toBe('');
    const api = accountApi('error');
    render(<Line request={api.request} spaceId="my_ada" openSettings={() => {}} />);
    await settle();
    expect(host.innerHTML).toBe('');
  });

  it('offers no action to a member on the space’s key, nor where keys are not kept', async () => {
    const teams = [{ id: 'team-1', name: 'Design', canManage: false, key: TEAMS }];
    render(
      <Line
        request={accountApi(answer({ teams })).request}
        spaceId="team-1"
        openSettings={() => {}}
      />,
    );
    await settle();
    expect(host.textContent).toContain('This Space’s Key');
    expect(button()).toBeNull();
    render(
      <Line request={accountApi(answer({ available: false })).request} openSettings={() => {}} />,
    );
    await settle();
    expect(button()).toBeNull();
  });

  it('drops an answer that arrives after it is gone', async () => {
    let answerNow: (v: SettingsApiResult<unknown>) => void = () => {};
    const request = vi.fn(
      () => new Promise<SettingsApiResult<unknown>>((resolve) => (answerNow = resolve)),
    ) as unknown as SettingsRequest;
    render(<Line request={request} openSettings={() => {}} />);
    act(() => root.unmount());
    root = createRoot(host);
    await act(async () => answerNow({ ok: true, data: answer() }));
    expect(host.innerHTML).toBe('');
  });
});
