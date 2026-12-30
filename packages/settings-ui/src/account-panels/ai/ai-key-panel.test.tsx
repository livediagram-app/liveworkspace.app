// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { withAccountHost } from '../../test/account-host';
import { AI_KEY_CHANGED_EVENT } from '../../ai-source/ai-source-model';
import { aiEnabledNow, setAiOff } from '../../ai-enabled';
import { AiKeyPanel } from './AiKeyPanel';
import { setProForTests } from '@liveworkspace/subscription-ui/testing';
import {
  aiKeyCheckPath,
  aiKeyPath,
  modelLabel,
  teamAiUsePath,
  type AiKeyHealthState,
  type AiKeysAnswer,
  type AiKeyState,
} from './ai-keys';

// Settings › AI (liveworkspace/docs/specs/003-accounts/ai-keys.md "Settings"; Work Tracker 2033, design A): what is in
// use now, the three choices as cards, a key set up step by step and written once, never shown again, its health
// checked, its model changed, replaced and removed asking first; each team with its key for its admins, a word of it
// for its members, and each member's own choice in the team's work.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const KEY = 'sk-ant-api03-planted-secret-key-4f2a';
const TEAM_KEY = 'sk-ant-api03-planted-team-secret-9c1d';
const PROVIDERS: AiKeysAnswer['providers'] = [
  {
    id: 'anthropic',
    label: 'Anthropic (Claude)',
    keyPrefix: 'sk-ant-',
    defaultModel: 'claude-fable-5-2',
    models: [
      { id: 'claude-fable-5-2', label: 'Claude Fable 5.2' },
      { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5' },
    ],
  },
  {
    id: 'openai',
    label: 'OpenAI',
    keyPrefix: 'sk-',
    defaultModel: 'gpt-6.2-astra',
    models: [{ id: 'gpt-6.2-astra', label: 'GPT-6.2 Astra' }],
  },
];
const SET: AiKeyState = {
  provider: 'anthropic',
  model: 'claude-fable-5-2',
  hint: '4f2a',
  setAt: 1_790_000_000_000,
};

let state: AiKeysAnswer;
let refusal: { status: number; error: string } | null;
let health: AiKeyHealthState;
let sent: { url: string; method: string; body: unknown }[];
let container: HTMLDivElement;
let root: Root;

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

beforeEach(() => {
  state = { available: true, key: null, teams: [], providers: PROVIDERS };
  refusal = null;
  health = 'working';
  sent = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET';
      const body =
        typeof init?.body === 'string'
          ? (JSON.parse(init.body) as Record<string, string>)
          : undefined;
      sent.push({ url, method, body });
      if (method === 'GET') return json(200, state);
      if (url.endsWith('/check'))
        return json(200, { health: { state: health, checkedAt: Date.now() } });
      if (refusal) return json(refusal.status, { error: refusal.error });
      const using = /teams\/([^/]+)\/ai-use/.exec(url)?.[1];
      if (using) {
        const use = (body as unknown as { use: 'own' | 'built-in' }).use;
        state = { ...state, teams: state.teams.map((t) => (t.id === using ? { ...t, use } : t)) };
        return json(200, state);
      }
      if (url.endsWith('/ai-off')) {
        state = { ...state, off: (body as unknown as { off: boolean }).off };
        return json(200, state);
      }
      const team = /teams\/([^/]+)\/ai-key/.exec(url)?.[1];
      const apply = (key: AiKeyState | null) => {
        if (team)
          state = { ...state, teams: state.teams.map((t) => (t.id === team ? { ...t, key } : t)) };
        else state = { ...state, key };
      };
      const current = team ? state.teams.find((t) => t.id === team)!.key : state.key;
      if (method === 'PUT')
        apply({
          provider: body!.provider as 'anthropic',
          model: body!.model!,
          hint: body!.key!.slice(-4),
          setAt: 1_790_000_000_000 + sent.length,
        });
      if (method === 'PATCH') apply({ ...current!, model: body!.model! });
      if (method === 'DELETE') apply(null);
      return json(200, state);
    }),
  );
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  setProForTests(null);
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

const settle = () => act(async () => new Promise((r) => setTimeout(r, 0)));
const buttons = (name: string) =>
  [...container.querySelectorAll('button')].filter((b) => b.textContent === name);
const press = async (name: string, nth = 0) => {
  await act(async () => buttons(name)[nth]!.click());
  await settle();
};
const field = () => container.querySelector<HTMLInputElement>('input[autocomplete=off]')!;
function type(input: HTMLInputElement, value: string) {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  act(() => {
    set.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
function choose(select: HTMLSelectElement, value: string) {
  act(() => {
    select.value = value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
}
const render = async () => {
  act(() => root.render(withAccountHost(<AiKeyPanel />)));
  await settle();
};
// What changed something: every call but the reads and the health checks.
const writes = () => sent.filter((s) => s.method !== 'GET' && !s.url.endsWith('/check'));
const checks = () => sent.filter((s) => s.url.endsWith('/check'));
const choice = (value: 'built-in' | 'key' | 'off') =>
  container.querySelector<HTMLButtonElement>(`[data-ai-choice="${value}"] [role=radio]`)!;
const pick = async (value: 'built-in' | 'key' | 'off') => {
  await act(async () => choice(value).click());
  await settle();
};
const text = (selector: string) => container.querySelector(selector)?.textContent ?? null;
const alert = () => container.querySelector('[role=alert]')?.textContent ?? null;
/** Through steps 1 and 2 to the field, on the company given. */
async function toField(company: 'Anthropic (Claude)' | 'OpenAI' = 'Anthropic (Claude)') {
  await pick('key');
  const card = [
    ...container.querySelectorAll<HTMLButtonElement>('[data-ai-step="1"] [role=radio]'),
  ].find((b) => b.textContent?.startsWith(company))!;
  await act(async () => card.click());
  await press('Continue');
  await press('I Have My Key');
}

describe('Settings › AI, what is in use and the choices', () => {
  it('starts on Built-In AI, in use and working, with the four answers on your own key', async () => {
    await render();
    expect(choice('built-in').getAttribute('aria-checked')).toBe('true');
    expect(container.querySelector('[role=radiogroup]')).not.toBeNull();
    expect(text('[data-ai-now-title]')).toBe('Built-In AI');
    expect(text('[data-ai-now-pill]')).toBe('Working');
    expect(text('[data-ai-choice="built-in"]')).toContain('In Use');
    expect(text('[data-ai-explainer]')).toContain('What does it cost?');
    expect(text('[data-ai-explainer]')).toContain('Who can see it?');
    // Pro off: daily limits, never credits.
    expect(text('[data-ai-choice="built-in"]')).toContain('with daily limits');
    expect(field()).toBeNull();
    expect(checks()).toHaveLength(0);
  });

  it('says built-in AI spends credits, read from the tiers, with Pro on', async () => {
    setProForTests(true);
    await render();
    expect(text('[data-ai-choice="built-in"]')).toContain(
      'Each AI answer spends AI credits: 50 a month on Free, 300 a member on Pro.',
    );
    expect(text('[data-ai-choice="key"]')).toContain('No AI credits spent');
  });

  it('moves and picks with the arrow keys, as a radio group does', async () => {
    await render();
    expect(choice('built-in').tabIndex).toBe(0);
    expect(choice('key').tabIndex).toBe(-1);
    await act(async () => {
      choice('built-in').dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }),
      );
    });
    await settle();
    expect(choice('key').getAttribute('aria-checked')).toBe('true');
    expect(document.activeElement).toBe(choice('key'));
    expect(container.querySelector('[data-ai-step="1"]')?.getAttribute('aria-current')).toBe(
      'step',
    );
  });

  it("says when keys can't be kept here, and when Settings couldn't be read", async () => {
    state = { ...state, available: false };
    await render();
    expect(container.textContent).toContain('AI keys can’t be kept here just now.');
    expect(choice('key').getAttribute('aria-disabled')).toBe('true');
    await pick('key');
    expect(choice('built-in').getAttribute('aria-checked')).toBe('true');
    act(() => root.unmount());
    root = createRoot(container);
    vi.mocked(fetch).mockImplementationOnce(() => json(500, { error: 'boom' }));
    await render();
    expect(alert()).toContain('Something went wrong');
    await press('Try Again');
    expect(text('[data-ai-now-title]')).toBe('Built-In AI');
  });

  it('holds the page’s shape while it reads', async () => {
    vi.mocked(fetch).mockImplementationOnce(() => new Promise(() => {}));
    act(() => root.render(withAccountHost(<AiKeyPanel />)));
    expect(container.querySelector('[aria-busy=true]')?.textContent).toContain('Loading');
  });
});

describe('Settings › AI, setting up your own key', () => {
  it('goes step by step, writes the key once and never shows it again', async () => {
    await render();
    await pick('key');
    expect(text('[data-ai-step="1"] h3')).toBe('Step 1: Choose a company');
    await press('Continue');
    // Step 2: where to go and what it costs, the console in a new tab.
    const console_ = container.querySelector<HTMLAnchorElement>(
      '[data-ai-step="2"] a[target=_blank]',
    )!;
    expect(console_.href).toBe('https://console.anthropic.com/settings/keys');
    expect(text('[data-ai-step="2"]')).toContain('Anthropic bills you for what Claude answers');
    expect(document.activeElement?.textContent).toBe('Step 2: Get a key');
    await press('I Have My Key');
    const input = field();
    expect(input.autocomplete).toBe('off');
    // Security review L2: masked text outside any form, so no browser offers to save the key as a password.
    expect(input.type).toBe('text');
    expect(input.closest('form')).toBeNull();
    expect(container.querySelector('input[type=password], form')).toBeNull();
    expect(input.className).toContain('[-webkit-text-security:disc]');
    expect(buttons('Check and Save')[0]!.disabled).toBe(true);
    type(input, KEY);
    const heard = vi.fn();
    window.addEventListener(AI_KEY_CHANGED_EVENT, heard);
    await press('Check and Save');
    window.removeEventListener(AI_KEY_CHANGED_EVENT, heard);
    expect(heard).toHaveBeenCalledTimes(1);
    expect(writes()).toEqual([
      {
        url: '/api/account/ai-key',
        method: 'PUT',
        body: { provider: 'anthropic', model: 'claude-fable-5-2', key: KEY },
      },
    ]);
    // Step 5, and In Use Now already says so; the save proved the key, so no second check.
    expect(text('[aria-current=step]')).toContain('Your key works');
    expect(text('[aria-current=step]')).toContain('We’ve emailed you that a key was added.');
    expect(text('[data-ai-now-title]')).toBe('Your Key');
    expect(text('[data-ai-now-pill]')).toBe('Working');
    expect(checks()).toHaveLength(0);
    expect(container.innerHTML).not.toContain(KEY);
    await press('Done');
    expect(text('[data-ai-key-state]')).toContain('Key ending');
    expect(text('[data-ai-key-state]')).toContain('4f2a');
    expect(text('[data-ai-health]')).toContain('Working · checked just now');
    expect(field()).toBeNull();
    expect(container.innerHTML).not.toContain(KEY);
  });

  it('saves on Enter in the field too, and lets a finished step be changed', async () => {
    await render();
    await toField();
    await press('Change', 0);
    expect(container.querySelector('[data-ai-step="1"]')?.getAttribute('aria-current')).toBe(
      'step',
    );
    await press('Continue');
    await press('I Have My Key');
    type(field(), KEY);
    await act(async () => {
      field().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    await settle();
    expect(writes()).toHaveLength(1);
  });

  it("sends the chosen company's model", async () => {
    await render();
    await toField('OpenAI');
    expect(field().placeholder).toBe('sk-…');
    type(field(), 'sk-proj-something-long-9c1d');
    await press('Check and Save');
    expect(writes()[0]!.body).toEqual({
      provider: 'openai',
      model: 'gpt-6.2-astra',
      key: 'sk-proj-something-long-9c1d',
    });
  });

  it('catches a key for the other company before anything is sent, and switches keeping it', async () => {
    await render();
    await toField();
    type(field(), 'sk-proj-something-long-9c1d');
    expect(container.querySelector('[data-ai-mismatch]')?.textContent).toContain(
      'This looks like an OpenAI key',
    );
    expect(buttons('Check and Save')[0]!.disabled).toBe(true);
    await press('Switch to OpenAI');
    expect(container.querySelector('[data-ai-mismatch]')).toBeNull();
    expect(field().value).toBe('sk-proj-something-long-9c1d');
    await press('Check and Save');
    expect(writes()[0]!.body).toMatchObject({ provider: 'openai', model: 'gpt-6.2-astra' });
  });

  it('says what a refusal means and how to fix it, back on step 3 with the field cleared', async () => {
    await render();
    await toField();
    for (const [error, words] of [
      ['key_rejected', 'Anthropic didn’t accept that key'],
      ['key_no_credit', 'That key works, but its account has no credit left'],
      ['key_model_unavailable', 'That key can’t use Claude Fable 5.2'],
      ['key_check_failed', 'Couldn’t reach Anthropic to check the key'],
      ['rate_limited', 'Too many tries just now.'],
    ] as const) {
      refusal = { status: 422, error };
      type(field(), KEY);
      await press('Check and Save');
      expect(alert()).toContain(words);
      expect(container.querySelector('[aria-current=step]')?.getAttribute('data-ai-step')).toBe(
        '3',
      );
      expect(field().value).toBe('');
      expect(document.activeElement).toBe(field());
    }
    expect(container.innerHTML).not.toContain(KEY);
  });

  it('pastes from the clipboard into the field alone, where the browser allows it', async () => {
    const readText = vi.fn(async () => `  ${KEY}  `);
    Object.defineProperty(navigator, 'clipboard', { value: { readText }, configurable: true });
    await render();
    await toField();
    await press('Paste');
    expect(field().value).toBe(KEY);
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
  });
});

describe('Settings › AI, a saved key', () => {
  it('is checked once as the page opens, and says what is wrong and how to fix it', async () => {
    state = { ...state, key: SET };
    health = 'no-credit';
    await render();
    expect(checks()).toEqual([
      { url: '/api/account/ai-key/check', method: 'POST', body: undefined },
    ]);
    expect(choice('key').getAttribute('aria-checked')).toBe('true');
    expect(text('[data-ai-now-title]')).toBe('Your Key Needs Attention');
    expect(text('[data-ai-now-pill]')).toBe('Not Working');
    const callout = container.querySelector('[data-ai-health-callout]')!;
    expect(callout.textContent).toContain('Your key has run out of credit');
    expect(callout.textContent).toContain('never switch to built-in AI by themselves');
    // Credit is added on the billing page, not the keys page.
    expect(callout.querySelector('a')?.getAttribute('href')).toBe(
      'https://console.anthropic.com/settings/billing',
    );
    health = 'working';
    await press('Check Again');
    expect(checks()).toHaveLength(2);
    expect(text('[data-ai-now-pill]')).toBe('Working');
    expect(text('[data-ai-health]')).toContain('Working · checked just now');
    expect(container.querySelector('[data-ai-health-callout]')).toBeNull();
  });

  it('says a key no longer accepted, one that cannot be read, and a check that could not run', async () => {
    state = { ...state, key: SET };
    health = 'rejected';
    await render();
    expect(text('[data-ai-health-callout]')).toContain('Anthropic no longer accepts this key');
    health = 'unreadable';
    await press('Check Again');
    expect(text('[data-ai-health-callout]')).toContain('This key can’t be read any more');
    health = 'unreachable';
    await press('Check Again');
    expect(text('[data-ai-now-pill]')).toBe('Couldn’t Check');
    expect(text('[data-ai-health]')).toContain('Couldn’t check');
  });

  it('changes the model in place, replaces the key keeping the old one until it passes, and removes it asking first', async () => {
    state = {
      ...state,
      key: SET,
      teams: [
        {
          id: 'team_1',
          name: 'Design',
          canManage: false,
          key: { ...SET, provider: 'openai', hint: '' },
        },
        { id: 'team_2', name: 'Docs', canManage: false, key: null },
      ],
    };
    await render();
    expect(text('[data-ai-key-provider]')).toBe('Anthropic (Claude)');
    choose(
      container.querySelector<HTMLSelectElement>('[data-ai-saved-key] select')!,
      'claude-haiku-5-5',
    );
    await settle();
    expect(writes().at(-1)).toEqual({
      url: '/api/account/ai-key',
      method: 'PATCH',
      body: { model: 'claude-haiku-5-5' },
    });
    // A new model is a new thing to check.
    expect(checks()).toHaveLength(2);

    await press('Replace Key');
    expect(container.textContent).toContain('Your current key keeps working');
    expect(container.querySelector('[data-ai-step="1"]')).toBeNull();
    await press('Cancel');
    await press('Replace Key');
    type(field(), 'sk-ant-api03-a-new-planted-key-7777');
    await press('Check and Save');
    expect(writes().at(-1)).toMatchObject({ method: 'PUT', body: { model: 'claude-haiku-5-5' } });
    expect(text('[aria-current=step]')).toContain('We’ve emailed you that a key was replaced.');
    await press('Done');
    expect(text('[data-ai-key-state]')).toContain('7777');

    await press('Remove Key');
    expect(writes().filter((w) => w.method === 'DELETE')).toHaveLength(0);
    const ask = container.querySelector('[data-ai-remove]')!;
    expect(ask.textContent).toContain('Remove your Anthropic key?');
    expect(ask.textContent).toContain('Your own work');
    expect(ask.textContent).toContain('Still the team’s OpenAI key');
    expect(ask.textContent).toContain('Built-in AI: the team has no key');
    expect(document.activeElement?.textContent).toBe('Keep');
    await press('Keep');
    expect(container.querySelector('[data-ai-remove]')).toBeNull();
    await press('Remove Key');
    await press('Remove Now');
    expect(writes().at(-1)).toMatchObject({ method: 'DELETE', url: '/api/account/ai-key' });
    expect(choice('built-in').getAttribute('aria-checked')).toBe('true');
    expect(text('[data-ai-removed]')).toContain('Every app now uses built-in AI for you.');
    expect(text('[data-ai-removed]')).toContain('Design’s work still uses the team’s key.');
    expect(text('[data-ai-now-title]')).toBe('Built-In AI');
  });

  it('asks to remove the key when Built-In AI is picked while one is saved, and Keep goes back', async () => {
    state = { ...state, key: SET };
    await render();
    await pick('built-in');
    // Still the key in use: nothing has changed yet.
    expect(text('[data-ai-now-title]')).toBe('Your Key');
    expect(text('[data-ai-choice="built-in"] [data-ai-remove]')).toContain(
      'Remove your Anthropic key to use built-in AI?',
    );
    await press('Keep');
    expect(choice('key').getAttribute('aria-checked')).toBe('true');
    await pick('built-in');
    await press('Remove Now');
    expect(writes()).toEqual([{ url: '/api/account/ai-key', method: 'DELETE', body: undefined }]);
    expect(choice('built-in').getAttribute('aria-checked')).toBe('true');
    expect(text('[data-ai-now-title]')).toBe('Built-In AI');
  });

  it('says why a change was refused and stays as it was', async () => {
    state = { ...state, key: SET };
    await render();
    refusal = { status: 429, error: 'rate_limited' };
    choose(
      container.querySelector<HTMLSelectElement>('[data-ai-saved-key] select')!,
      'claude-haiku-5-5',
    );
    await settle();
    expect(text('[data-ai-error]')).toContain('Too many tries just now.');
    await press('Remove Key');
    await press('Remove Now');
    expect(text('[data-ai-key-provider]')).toBe('Anthropic (Claude)');
  });
});

describe('Settings › AI, No AI', () => {
  afterEach(() => setAiOff(false));

  it('is saved at once when picked, and every AI feature on the page hides', async () => {
    await render();
    const heard = vi.fn();
    window.addEventListener(AI_KEY_CHANGED_EVENT, heard);
    await pick('off');
    window.removeEventListener(AI_KEY_CHANGED_EVENT, heard);
    expect(writes()).toEqual([{ url: '/api/account/ai-off', method: 'PUT', body: { off: true } }]);
    expect(choice('off').getAttribute('aria-checked')).toBe('true');
    expect(text('[data-ai-off]')).toContain(
      'Your teams and the people you share with keep their AI.',
    );
    expect(text('[data-ai-now-title]')).toBe('No AI');
    expect(text('[data-ai-now-pill]')).toBe('Off');
    expect(aiEnabledNow()).toBe(false);
    expect(heard).toHaveBeenCalledTimes(1);
    expect(container.querySelector('[data-ai-explainer]')).toBeNull();
  });

  it('turns AI back on when Built-In AI or Your Own Key is picked, the steps showing for a key', async () => {
    state = { ...state, off: true };
    await render();
    await pick('key');
    expect(writes()).toEqual([{ url: '/api/account/ai-off', method: 'PUT', body: { off: false } }]);
    expect(aiEnabledNow()).toBe(true);
    expect(container.querySelector('[data-ai-step="1"]')).not.toBeNull();
    await pick('off');
    await pick('built-in');
    expect(writes().map((w) => w.body)).toEqual([{ off: false }, { off: true }, { off: false }]);
    expect(choice('built-in').getAttribute('aria-checked')).toBe('true');
  });

  it('keeps a saved key while AI is off, unchecked, and stays put when No AI could not be saved', async () => {
    state = { ...state, key: SET, off: true };
    await render();
    expect(checks()).toHaveLength(0);
    expect(container.querySelector('[data-ai-key-state]')).toBeNull();
    act(() => root.unmount());
    root = createRoot(container);
    state = { ...state, key: null, off: false };
    await render();
    refusal = { status: 500, error: 'server_error' };
    await pick('off');
    expect(alert()).not.toBeNull();
    expect(choice('built-in').getAttribute('aria-checked')).toBe('true');
    expect(aiEnabledNow()).toBe(true);
  });
});

describe('Settings › AI, your teams', () => {
  const teams = (): AiKeysAnswer['teams'] => [
    { id: 'team_1', name: 'Design', canManage: true, key: null, use: 'own' },
    {
      id: 'team_2',
      name: 'Ops',
      canManage: false,
      key: { ...SET, provider: 'openai', model: 'gpt-6.2-astra', hint: '' },
      use: 'built-in',
    },
    { id: 'team_3', name: 'Docs', canManage: false, key: null, use: 'own' },
    { id: 'team_4', name: 'Legal', canManage: false, key: null, noAi: true },
  ];
  const row = (id: string) => container.querySelector(`[data-ai-team="${id}"]`)!;

  it('lists each team with its key, who you are in it, and what answers you in its work', async () => {
    state = { ...state, key: SET, teams: teams() };
    await render();
    expect(text('#ai-your-teams')).toBe('Your Teams');
    expect(row('team_1').textContent).toContain('You’re an Admin');
    expect(row('team_2').textContent).toContain('You’re a Member');
    expect(row('team_1').querySelector('[data-ai-team-now]')?.textContent).toContain(
      'Your Anthropic key · Claude Fable 5.2',
    );
    expect(row('team_2').querySelector('[data-ai-team-now]')?.textContent).toContain(
      'The team’s OpenAI key · GPT-6.2 Astra',
    );
    expect(row('team_2').querySelector('[data-ai-team-member]')?.textContent).toBe(
      'The team’s OpenAI key answers everyone in its work. Only its admins can change it.',
    );
    // A member never sees the team key's ending.
    expect(row('team_2').textContent).not.toContain('Key ending');
    expect(row('team_3').querySelector('[data-ai-team-member]')?.textContent).toBe(
      'No team key. Its admins can add one.',
    );
    expect(row('team_4').querySelector('[data-ai-team-now]')?.textContent).toContain(
      'No AI: its admins turned it off',
    );
    expect(row('team_4').querySelector('[data-ai-team-use]')).toBeNull();
    // The team's key wins, whatever the member picked: said so beside the choice.
    expect(row('team_2').querySelector('[data-ai-team-use]')?.textContent).toContain(
      'The team’s key is used here, whatever you pick.',
    );
  });

  it('lets each member pick their own key or built-in AI in a team’s work, saved as it is picked', async () => {
    state = { ...state, key: SET, teams: teams() };
    await render();
    const toggle = (label: string) =>
      [...row('team_3').querySelectorAll('button')].find((b) => b.textContent === label)!;
    await act(async () => toggle('Built-In AI').click());
    await settle();
    expect(writes()).toEqual([
      { url: `/api/account${teamAiUsePath('team_3')}`, method: 'PUT', body: { use: 'built-in' } },
    ]);
    expect(row('team_3').querySelector('[data-ai-team-now]')?.textContent).toContain(
      'Built-in AI, as you picked',
    );
    expect(
      row('team_3').querySelector('[data-ai-team-use]')?.getAttribute('data-ai-team-use'),
    ).toBe('built-in');
    // Removing their key then says what each team's work falls to.
    await press('Remove Key');
    expect(text('[data-ai-remove]')).toContain('Built-in AI, as you picked');
    expect(text('[data-ai-remove]')).toContain('No AI: it’s turned off there');
  });

  it('says a member with no key of their own gets built-in AI either way, and why a pick failed', async () => {
    state = { ...state, teams: teams() };
    await render();
    expect(row('team_3').querySelector('[data-ai-team-use]')?.textContent).toContain(
      'You have no key of your own yet, so built-in AI answers either way.',
    );
    refusal = { status: 404, error: 'not_found' };
    const builtIn = [...row('team_3').querySelectorAll('button')].find(
      (b) => b.textContent === 'Built-In AI',
    )!;
    await act(async () => builtIn.click());
    await settle();
    expect(row('team_3').querySelector('[role=alert]')).not.toBeNull();
  });

  it('lets an admin add, check and remove the team’s key, billed to the team', async () => {
    state = { ...state, teams: teams() };
    await render();
    await press('Add a Team Key');
    expect(row('team_1').querySelector('[data-ai-step="1"]')).not.toBeNull();
    await press('Continue');
    await press('I Have My Key');
    type(field(), TEAM_KEY);
    await press('Check and Save');
    expect(writes()).toEqual([
      {
        url: '/api/account/teams/team_1/ai-key',
        method: 'PUT',
        body: expect.objectContaining({ key: TEAM_KEY }),
      },
    ]);
    expect(row('team_1').textContent).toContain('The team’s key works');
    expect(row('team_1').textContent).toContain('We’ve emailed the team’s admins');
    await press('Done');
    expect(row('team_1').textContent).toContain('Anthropic bills the team Design');
    await press('Check Now');
    expect(checks().at(-1)?.url).toBe('/api/account/teams/team_1/ai-key/check');
    await press('Remove Key');
    expect(text('[data-ai-remove]')).toContain('Remove the team’s Anthropic key?');
    await press('Remove Now');
    expect(writes().at(-1)).toMatchObject({
      method: 'DELETE',
      url: '/api/account/teams/team_1/ai-key',
    });
    expect(container.innerHTML).not.toContain(TEAM_KEY);
  });

  it('turns AI off in a team’s work for its admins, and says it to its members', async () => {
    state = {
      ...state,
      teams: [
        { id: 'team_1', name: 'Design', canManage: true, key: null },
        { id: 'team_2', name: 'Ops', canManage: false, key: null, organisationNoAi: true },
      ],
    };
    await render();
    expect(row('team_2').querySelector('[data-ai-team-off]')?.textContent).toContain(
      'its organisation turned it off',
    );
    const toggle = row('team_1').querySelector<HTMLElement>('[role=switch]')!;
    await act(async () => toggle.click());
    await settle();
    expect(writes()).toEqual([
      { url: '/api/account/teams/team_1/ai-off', method: 'PUT', body: { off: true } },
    ]);
  });
});

describe('Settings › AI, a team with AI off', () => {
  it('still lets its admins reach a saved key to remove it, saying it is unused, and hides it from members', async () => {
    state = {
      ...state,
      teams: [
        { id: 'team_1', name: 'Design', canManage: true, key: SET, noAi: true },
        { id: 'team_2', name: 'Ops', canManage: false, key: SET, noAi: true },
      ],
    };
    await render();
    const admin = container.querySelector('[data-ai-team="team_1"]')!;
    expect(admin.querySelector('[data-ai-team-key-unused]')?.textContent).toContain(
      'The team’s key isn’t used while AI is off in its work.',
    );
    expect(admin.querySelector('[data-ai-team-use]')).toBeNull();
    const member = container.querySelector('[data-ai-team="team_2"]')!;
    expect(member.querySelector('[data-ai-team-key-unused]')).toBeNull();
    expect(member.textContent).not.toContain('Manage');
    await press('Manage');
    await press('Remove Key');
    await press('Remove Now');
    expect(writes().at(-1)).toMatchObject({
      method: 'DELETE',
      url: '/api/account/teams/team_1/ai-key',
    });
  });
});

describe('the helpers', () => {
  it('name a path, a model and a provider', () => {
    expect(aiKeyPath('a/b')).toBe('/teams/a%2Fb/ai-key');
    expect(aiKeyCheckPath('a/b')).toBe('/teams/a%2Fb/ai-key/check');
    expect(aiKeyCheckPath(null)).toBe('/ai-key/check');
    expect(teamAiUsePath('a/b')).toBe('/teams/a%2Fb/ai-use');
    expect(modelLabel(PROVIDERS, { ...SET, model: 'gone' })).toBe('gone');
    expect(modelLabel([], SET)).toBe('claude-fable-5-2');
  });
});
