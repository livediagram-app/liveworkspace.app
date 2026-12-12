import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { announceAiKeyChanged } from '../ai-source/ai-source-model';
import type { SettingsRequest } from '../request';
import {
  __resetAiEnabled,
  AI_OFF_PATH,
  AI_OFF_STORAGE_KEY,
  AiOnly,
  aiEnabledNow,
  setAiOff,
  useAiEnabled,
  watchAiEnabled,
} from './index';

// A door answering the account's choice as `answer()` says it now.
function door(answer: () => { ok: boolean; status?: number; off?: boolean }) {
  const asked: string[] = [];
  const request = (async (path: string) => {
    asked.push(path);
    const a = answer();
    return a.ok
      ? { ok: true, data: { off: a.off } }
      : { ok: false, status: a.status ?? 0, error: 'offline' };
  }) as SettingsRequest;
  return { request, asked };
}

function Probe() {
  return (
    <>
      <p data-testid="enabled">{String(useAiEnabled())}</p>
      <AiOnly>
        <button type="button">Ask AI</button>
      </AiOnly>
    </>
  );
}

beforeEach(() => __resetAiEnabled());
afterEach(() => {
  setAiOff(false);
  vi.useRealTimers();
});

describe('No AI in the page', () => {
  it('shows every AI entry point until the account says No AI, then hides them all at once', async () => {
    let off = false;
    const { request, asked } = door(() => ({ ok: true, off }));
    render(<Probe />);
    expect(screen.getByRole('button', { name: 'Ask AI' })).toBeTruthy();
    off = true;
    const stop = watchAiEnabled(request);
    await screen.findByText('false');
    expect(screen.queryByRole('button', { name: 'Ask AI' })).toBeNull();
    expect(aiEnabledNow()).toBe(false);
    expect(asked).toEqual([AI_OFF_PATH]);
    // Settings › AI turned it back on, on this page: every entry point returns with no reload.
    off = false;
    act(() => announceAiKeyChanged());
    expect(await screen.findByRole('button', { name: 'Ask AI' })).toBeTruthy();
    stop();
  });

  it('reads again when the page comes back into view, at most once in a quick switch', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    let off = false;
    const { request, asked } = door(() => ({ ok: true, off }));
    render(<Probe />);
    const stop = watchAiEnabled(request);
    await act(async () => {});
    expect(asked).toHaveLength(1);
    // Turned on in another app's tab: this one follows when it is looked at.
    off = true;
    vi.setSystemTime(Date.now() + 5_000);
    await act(async () => void window.dispatchEvent(new Event('focus')));
    expect(screen.getByTestId('enabled').textContent).toBe('false');
    await act(async () => void document.dispatchEvent(new Event('visibilitychange')));
    expect(asked).toHaveLength(2);
    stop();
    // Stopped: nothing more is read.
    vi.setSystemTime(Date.now() + 5_000);
    window.dispatchEvent(new Event('focus'));
    expect(asked).toHaveLength(2);
  });

  it('keeps the last answer in the browser, so a reload with No AI on starts hidden', () => {
    setAiOff(true);
    expect(localStorage.getItem(AI_OFF_STORAGE_KEY)).toBe('1');
    __resetAiEnabled();
    render(<Probe />);
    expect(screen.getByTestId('enabled').textContent).toBe('false');
    act(() => setAiOff(false));
    expect(localStorage.getItem(AI_OFF_STORAGE_KEY)).toBeNull();
    expect(screen.getByTestId('enabled').textContent).toBe('true');
  });

  it('turns AI on for no account or a signed-out door, and keeps what is known on any other failure', async () => {
    setAiOff(true);
    watchAiEnabled(null)();
    expect(aiEnabledNow()).toBe(true);

    setAiOff(true);
    const offline = door(() => ({ ok: false, status: 0 }));
    const stopOffline = watchAiEnabled(offline.request);
    await act(async () => {});
    expect(aiEnabledNow()).toBe(false);
    stopOffline();

    const signedOut = door(() => ({ ok: false, status: 401 }));
    const stopSignedOut = watchAiEnabled(signedOut.request);
    await act(async () => {});
    expect(aiEnabledNow()).toBe(true);
    stopSignedOut();
  });

  it('drops an answer that arrives after the watch stopped', async () => {
    let resolve: (value: unknown) => void = () => {};
    const request = (() =>
      new Promise((r) => {
        resolve = r;
      })) as unknown as SettingsRequest;
    const stop = watchAiEnabled(request);
    stop();
    await act(async () => resolve({ ok: true, data: { off: true } }));
    expect(aiEnabledNow()).toBe(true);
  });
});
