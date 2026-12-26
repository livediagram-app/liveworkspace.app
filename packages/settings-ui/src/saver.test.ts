// A refused write puts its key back to what the server last took, not to what was shown before the change:
// with an earlier change still on its way, that was the earlier change's value, which the server may never store.
import { describe, expect, it, vi } from 'vitest';
import { createScopesSaver, type PanelScopes } from './saver';
import type { SettingsStore } from './store';

type Answer = (ok: boolean) => void;

function fakeStore() {
  const answers: Answer[] = [];
  const sent: Record<string, unknown>[] = [];
  const options: unknown[] = [];
  const store = {
    remember: () => {},
    rememberShared: () => {},
    patchShared: (patch: Record<string, unknown>, how?: unknown) =>
      new Promise((resolve) => {
        sent.push(patch);
        options.push(how);
        answers.push((ok) =>
          resolve(ok ? { ok: true, data: { all: patch } } : { ok: false, error: 'offline' }),
        );
      }),
  } as unknown as SettingsStore;
  return { store, answers, sent, options };
}

const tick = () => new Promise((r) => setTimeout(r, 0));

function setup() {
  const { store, answers, sent, options } = fakeStore();
  let shown: PanelScopes = { all: { telemetry: false }, apps: {} };
  const errors: (string | null)[] = [];
  const saver = createScopesSaver({ store, initial: shown });
  saver.connect({
    show: (next) => (shown = next),
    error: (e) => errors.push(e),
    saved: () => {},
  });
  return { saver, answers, sent, options, errors, shown: () => shown.all.telemetry };
}

describe('createScopesSaver', () => {
  it('puts back the stored value when two changes to one key are both refused', async () => {
    const { saver, answers, errors, shown } = setup();
    saver.changeShared('telemetry', true);
    saver.changeShared('telemetry', false);
    answers[0]!(false);
    await tick();
    answers[1]!(false);
    await tick();
    expect(shown()).toBe(false);
    expect(errors.at(-1)).toBe('offline');
  });

  it('puts back the earlier change once the server took it', async () => {
    const { saver, answers, shown } = setup();
    saver.changeShared('telemetry', true);
    saver.changeShared('telemetry', false);
    answers[0]!(true);
    await tick();
    answers[1]!(false);
    await tick();
    expect(shown()).toBe(true);
  });

  it('keeps a change whose answer lands before an older one that never saw it', async () => {
    const answers: ((all: Record<string, unknown>) => void)[] = [];
    const store = {
      rememberShared: () => {},
      patchShared: () =>
        new Promise((resolve) => {
          answers.push((all) => resolve({ ok: true, data: { all } }));
        }),
    } as unknown as SettingsStore;
    let shown: PanelScopes = { all: { theme: 'light', telemetry: false }, apps: {} };
    const saver = createScopesSaver({ store, initial: shown });
    saver.connect({ show: (next) => (shown = next), error: () => {}, saved: () => {} });
    saver.changeShared('theme', 'dark');
    saver.changeShared('telemetry', true);
    // The server took the theme first, then telemetry; the theme's answer is the slower one home.
    answers[1]!({ theme: 'dark', telemetry: true });
    await tick();
    answers[0]!({ theme: 'dark', telemetry: false });
    await tick();
    expect(shown.all).toEqual({ theme: 'dark', telemetry: true });
    // Alone again, a write shows the server's copy.
    saver.changeShared('theme', 'light');
    answers[2]!({ theme: 'light', telemetry: true, other: 1 });
    await tick();
    expect(shown.all).toEqual({ theme: 'light', telemetry: true, other: 1 });
  });

  it('sends one write to a key at a time, and only the newest of those that waited', async () => {
    const { saver, answers, sent, shown } = setup();
    saver.changeShared('telemetry', true);
    saver.changeShared('telemetry', false);
    saver.changeShared('telemetry', 'some');
    saver.changeShared('theme', 'dark');
    await tick();
    expect(sent).toEqual([{ telemetry: true }, { theme: 'dark' }]);
    expect(shown()).toBe('some');
    answers[0]!(true);
    await tick();
    expect(sent.slice(2)).toEqual([{ telemetry: 'some' }]);
    answers[2]!(false);
    await tick();
    // Refused, it goes back to what the server took, not to the change never sent.
    expect(shown()).toBe(true);
  });

  it('sends what waits as the page goes, to outlive it', async () => {
    const listeners = new Map<string, () => void>();
    vi.stubGlobal('window', {
      addEventListener: (type: string, fn: () => void) => listeners.set(type, fn),
      removeEventListener: (type: string) => listeners.delete(type),
    });
    try {
      const { saver, sent, options } = setup();
      saver.changeShared('telemetry', true);
      expect(listeners.size).toBe(0);
      saver.changeShared('telemetry', false);
      await tick();
      expect(sent).toEqual([{ telemetry: true }]);
      listeners.get('pagehide')!();
      await tick();
      expect(sent[1]).toEqual({ telemetry: false });
      expect(options).toEqual([undefined, { keepalive: true }]);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
