// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import {
  EXTENSION_ID,
  type ExtensionSettings,
  type ExtensionSettingValue,
} from '@liveworkspace/sites/extension';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ExtensionPanel } from './ExtensionPanel';
import {
  changeExtensionSetting,
  detectExtension,
  readExtensionSettings,
  type ExtensionPresence,
  type PageRuntime,
} from './extension-detect';

// Settings › Browser Extension's Extension Settings (liveworkspace/docs/specs/010-site/site.md "Settings", Browser
// Extension): drawn from the schema the installed extension sends, changed in place, and hidden for an older
// extension or one that gives no good answer (Work Tracker 1668).
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  delete (globalThis as { chrome?: unknown }).chrome;
});

const SETTINGS: ExtensionSettings = {
  type: 'settings',
  schema: [
    {
      key: 'newTab',
      kind: 'toggle',
      label: 'Your Day on the New Tab',
      description: 'Your day.',
    },
    {
      key: 'appearance',
      kind: 'choice',
      label: 'Look',
      description: 'Light or dark.',
      options: [
        { id: 'system', label: 'System' },
        { id: 'light', label: 'Light' },
        { id: 'dark', label: 'Dark' },
      ],
    },
  ],
  values: { newTab: false, appearance: 'system' },
};

const withValues = (values: Record<string, ExtensionSettingValue>): ExtensionSettings => ({
  ...SETTINGS,
  values: { ...SETTINGS.values, ...values },
});

const installed =
  (settings: boolean): (() => Promise<ExtensionPresence>) =>
  () =>
    Promise.resolve({ installed: true, version: '2.5.0', settings });

async function renderPanel(props: Parameters<typeof ExtensionPanel>[0]) {
  await act(async () => root.render(<ExtensionPanel browser="chromium" {...props} />));
}

const heading = () =>
  [...host.querySelectorAll('h3')].find((h) => h.textContent === 'Extension Settings');
const toggle = () => host.querySelector<HTMLButtonElement>('[role="switch"]')!;
const radio = (name: string) =>
  [...host.querySelectorAll<HTMLButtonElement>('[role="radio"]')].find(
    (r) => r.textContent === name,
  )!;

describe('Extension Settings in the panel', () => {
  it('lists the settings the extension sends, built from its schema', async () => {
    await renderPanel({
      detect: installed(true),
      readSettings: () => Promise.resolve(withValues({ newTab: true, appearance: 'dark' })),
      changeSetting: vi.fn(),
    });
    expect(heading()).toBeDefined();
    expect(host.textContent).toContain('Your Day on the New Tab');
    expect(host.textContent).toContain('Your day.');
    expect(toggle().getAttribute('aria-checked')).toBe('true');
    expect(host.querySelector('[role="radiogroup"]')?.getAttribute('aria-label')).toBe('Look');
    expect(radio('Dark').getAttribute('aria-checked')).toBe('true');
    expect(radio('System').getAttribute('aria-checked')).toBe('false');
    expect(host.textContent).toContain('Live links and keyboard shortcuts');
    // Its rows' ids can't meet the panel's own.
    expect(host.querySelector('#extension-setting-newTab-label')).not.toBeNull();
  });

  it('draws a setting a later extension adds, with no change to the panel', async () => {
    const later: ExtensionSettings = {
      type: 'settings',
      schema: [{ key: 'focusMode', kind: 'toggle', label: 'Focus Mode', description: 'Quiet.' }],
      values: { focusMode: true },
    };
    await renderPanel({
      detect: installed(true),
      readSettings: () => Promise.resolve(later),
      changeSetting: vi.fn(),
    });
    expect(host.textContent).toContain('Focus Mode');
    expect(host.textContent).not.toContain('Your Day on the New Tab');
  });

  it('sends a change at once, shows it, and keeps the extension’s answer', async () => {
    // A stand-in that keeps what it is told, as the extension's store does.
    let stored = SETTINGS;
    const changeSetting = vi.fn((key: string, value: ExtensionSettingValue) => {
      stored = { ...stored, values: { ...stored.values, [key]: value } };
      return Promise.resolve(stored);
    });
    await renderPanel({
      detect: installed(true),
      readSettings: () => Promise.resolve(SETTINGS),
      changeSetting,
    });
    await act(async () => toggle().click());
    expect(changeSetting).toHaveBeenCalledWith('newTab', true);
    expect(toggle().getAttribute('aria-checked')).toBe('true');
    await act(async () => radio('Light').click());
    expect(changeSetting).toHaveBeenLastCalledWith('appearance', 'light');
    expect(radio('Light').getAttribute('aria-checked')).toBe('true');
    expect(toggle().getAttribute('aria-checked')).toBe('true');
    expect(host.querySelector('[role="alert"]')).toBeNull();
  });

  it('shows the change before the extension answers', async () => {
    let answer: (s: ExtensionSettings | null) => void = () => {};
    await renderPanel({
      detect: installed(true),
      readSettings: () => Promise.resolve(SETTINGS),
      changeSetting: () => new Promise((resolve) => (answer = resolve)),
    });
    await act(async () => toggle().click());
    expect(toggle().getAttribute('aria-checked')).toBe('true');
    await act(async () => answer(withValues({ newTab: true })));
    expect(toggle().getAttribute('aria-checked')).toBe('true');
  });

  it('puts the old value back and says so when the extension refuses or doesn’t answer', async () => {
    await renderPanel({
      detect: installed(true),
      readSettings: () => Promise.resolve(SETTINGS),
      changeSetting: vi
        .fn<(key: string, value: ExtensionSettingValue) => Promise<ExtensionSettings | null>>()
        .mockResolvedValueOnce(null)
        .mockResolvedValue(withValues({ newTab: true })),
    });
    await act(async () => radio('Dark').click());
    expect(radio('System').getAttribute('aria-checked')).toBe('true');
    const alert = await vi.waitFor(() => host.querySelector('[role="alert"]')!);
    expect(alert.textContent).toContain('didn’t take that change');
    // The next change clears it.
    await act(async () => toggle().click());
    expect(host.querySelector('[role="alert"]')).toBeNull();
  });

  it('puts back every change when two on their way are both refused', async () => {
    const answers: ((s: ExtensionSettings | null) => void)[] = [];
    await renderPanel({
      detect: installed(true),
      readSettings: () => Promise.resolve(SETTINGS),
      changeSetting: () => new Promise((resolve) => answers.push(resolve)),
    });
    await act(async () => toggle().click());
    await act(async () => radio('Dark').click());
    await act(async () => answers[0]!(null));
    await act(async () => answers[1]!(null));
    expect(toggle().getAttribute('aria-checked')).toBe('false');
    expect(radio('System').getAttribute('aria-checked')).toBe('true');
    expect(host.querySelector('[role="alert"]')).not.toBeNull();
  });

  it('keeps a change the extension took when the one after it is refused', async () => {
    const answers: ((s: ExtensionSettings | null) => void)[] = [];
    await renderPanel({
      detect: installed(true),
      readSettings: () => Promise.resolve(SETTINGS),
      changeSetting: () => new Promise((resolve) => answers.push(resolve)),
    });
    await act(async () => toggle().click());
    await act(async () => radio('Dark').click());
    await act(async () => answers[0]!(withValues({ newTab: true })));
    await act(async () => answers[1]!(null));
    expect(toggle().getAttribute('aria-checked')).toBe('true');
    expect(radio('System').getAttribute('aria-checked')).toBe('true');
  });

  it('shows a change the extension took when its yes lands after a newer one was refused', async () => {
    const answers: ((s: ExtensionSettings | null) => void)[] = [];
    await renderPanel({
      detect: installed(true),
      readSettings: () => Promise.resolve(SETTINGS),
      changeSetting: () => new Promise((resolve) => answers.push(resolve)),
    });
    await act(async () => toggle().click());
    await act(async () => radio('Dark').click());
    await act(async () => answers[1]!(null));
    await act(async () => answers[0]!(withValues({ newTab: true })));
    expect(toggle().getAttribute('aria-checked')).toBe('true');
    expect(radio('System').getAttribute('aria-checked')).toBe('true');
    // The refusal is still said.
    expect(host.querySelector('[role="alert"]')).not.toBeNull();
  });

  it('keeps the newest change when an older answer lands after it', async () => {
    const answers: ((s: ExtensionSettings | null) => void)[] = [];
    await renderPanel({
      detect: installed(true),
      readSettings: () => Promise.resolve(SETTINGS),
      changeSetting: () => new Promise((resolve) => answers.push(resolve)),
    });
    await act(async () => radio('Light').click());
    await act(async () => radio('Dark').click());
    await act(async () => answers[0]!(withValues({ appearance: 'light' })));
    expect(radio('Dark').getAttribute('aria-checked')).toBe('true');
    await act(async () => answers[1]!(withValues({ appearance: 'dark' })));
    expect(radio('Dark').getAttribute('aria-checked')).toBe('true');
  });

  it('reads them again each time the panel opens, so a change made in the extension shows', async () => {
    let stored = SETTINGS;
    const readSettings = vi.fn(() => Promise.resolve(stored));
    await renderPanel({ detect: installed(true), readSettings, changeSetting: vi.fn() });
    expect(toggle().getAttribute('aria-checked')).toBe('false');
    act(() => root.unmount());
    stored = withValues({ newTab: true });
    root = createRoot(host);
    await renderPanel({ detect: installed(true), readSettings, changeSetting: vi.fn() });
    expect(readSettings).toHaveBeenCalledTimes(2);
    expect(toggle().getAttribute('aria-checked')).toBe('true');
  });

  it('is hidden for an older extension, which is never asked', async () => {
    const readSettings = vi.fn(() => Promise.resolve(SETTINGS));
    await renderPanel({ detect: installed(false), readSettings, changeSetting: vi.fn() });
    expect(host.textContent).toContain('Connected');
    expect(heading()).toBeUndefined();
    expect(readSettings).not.toHaveBeenCalled();
  });

  it('is hidden, with no error, when the extension isn’t installed', async () => {
    const readSettings = vi.fn(() => Promise.resolve(SETTINGS));
    await renderPanel({
      detect: () => Promise.resolve({ installed: false }),
      readSettings,
      changeSetting: vi.fn(),
    });
    expect(heading()).toBeUndefined();
    expect(readSettings).not.toHaveBeenCalled();
    expect(host.querySelector('[role="alert"]')).toBeNull();
  });

  it('is hidden, with no error, when the read gets no answer or no settings', async () => {
    for (const found of [null, { ...SETTINGS, schema: [], values: {} }]) {
      await renderPanel({
        detect: installed(true),
        readSettings: () => Promise.resolve(found),
        changeSetting: vi.fn(),
      });
      expect(host.textContent).toContain('Connected');
      expect(heading()).toBeUndefined();
      expect(host.querySelector('[role="alert"]')).toBeNull();
      act(() => root.unmount());
      root = createRoot(host);
    }
  });

  it('ignores answers that land after the panel closed', async () => {
    let read: (s: ExtensionSettings) => void = () => {};
    let changed: (s: ExtensionSettings | null) => void = () => {};
    await renderPanel({
      detect: installed(true),
      readSettings: () => Promise.resolve(SETTINGS),
      changeSetting: () => new Promise((resolve) => (changed = resolve)),
    });
    await act(async () => toggle().click());
    act(() => root.unmount());
    await act(async () => changed(null));
    root = createRoot(host);
    await renderPanel({
      detect: installed(true),
      readSettings: () => new Promise((resolve) => (read = resolve)),
      changeSetting: vi.fn(),
    });
    act(() => root.unmount());
    await act(async () => read(SETTINGS));
    root = createRoot(host);
    expect(host.textContent).toBe('');
  });
});

// The page's side of the calls, against a stand-in for the extension.
describe('the settings calls', () => {
  const runtime = (respond: (message: unknown, cb: (r: unknown) => void) => void) => {
    const rt: PageRuntime = {
      sendMessage: vi.fn((_id: string, message: unknown, cb: (r: unknown) => void) =>
        respond(message, cb),
      ),
    };
    return rt;
  };

  it('learns from hello whether the copy can be asked for its settings', async () => {
    const reply = (features?: unknown) =>
      detectExtension({
        runtime: runtime((_m, cb) => cb({ type: 'hello', version: '2', features })),
      });
    await expect(reply(['settings'])).resolves.toMatchObject({ installed: true, settings: true });
    await expect(reply(undefined)).resolves.toMatchObject({ installed: true, settings: false });
    await expect(reply(['other'])).resolves.toMatchObject({ settings: false });
    await expect(reply('settings')).resolves.toMatchObject({ settings: false });
  });

  it('reads the settings with get-settings, sent to the store item', async () => {
    const rt = runtime((_m, cb) => cb(SETTINGS));
    await expect(readExtensionSettings({ runtime: rt })).resolves.toEqual(SETTINGS);
    expect(rt.sendMessage).toHaveBeenCalledWith(
      EXTENSION_ID,
      { type: 'get-settings' },
      expect.any(Function),
    );
  });

  it('changes one with set-settings, and reads a refusal, an error or silence as null', async () => {
    const rt = runtime((_m, cb) => cb(withValues({ newTab: true })));
    await expect(changeExtensionSetting('newTab', true, { runtime: rt })).resolves.toEqual(
      withValues({ newTab: true }),
    );
    expect(rt.sendMessage).toHaveBeenCalledWith(
      EXTENSION_ID,
      { type: 'set-settings', key: 'newTab', value: true },
      expect.any(Function),
    );
    const refused = runtime((_m, cb) => cb({ type: 'error', reason: 'bad-value' }));
    await expect(changeExtensionSetting('newTab', true, { runtime: refused })).resolves.toBeNull();
    const gone = runtime((_m, cb) => cb(undefined));
    (gone as { lastError?: unknown }).lastError = { message: 'Receiving end does not exist.' };
    await expect(changeExtensionSetting('newTab', true, { runtime: gone })).resolves.toBeNull();
    await expect(
      changeExtensionSetting('newTab', true, { runtime: runtime(() => {}), timeoutMs: 5 }),
    ).resolves.toBeNull();
    await expect(readExtensionSettings({ runtime: undefined })).resolves.toBeNull();
  });
});
