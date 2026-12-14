// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AskSend } from '../ui/ask-client';
import { askAiChoiceStore } from '../ui/ask-ai-choice';
import { SEARCH_ASK_WORDS, type SearchAskCandidate } from './find';
import { appAskSend, useFindDoor, useOnline, type FindDoorInput } from './use-find-door';

const sender = vi.hoisted(() => ({ made: [] as string[] }));
vi.mock('../ui/ask-client', () => ({
  askSender: (accountId: string) => {
    sender.made.push(accountId);
    return async () => ({ type: 'error', kind: 'x', message: 'From the route.' });
  },
}));

const thing = (key: string): SearchAskCandidate => ({
  key,
  label: key,
  kind: 'Tab',
  open: () => {},
});

const setOnline = (on: boolean) => {
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => on });
  window.dispatchEvent(new Event(on ? 'online' : 'offline'));
};

afterEach(() => {
  setOnline(true);
  askAiChoiceStore.reset();
  localStorage.clear();
});

describe('a panel’s door to Ask from Search', () => {
  it('is none without an input', () => {
    expect(renderHook(() => useFindDoor(null)).result.current).toBeNull();
  });

  it('says a guest must sign in, and that offline there is no AI', () => {
    const input: FindDoorInput = {
      signedIn: false,
      sources: { local: () => [] },
      loadSend: vi.fn(),
    };
    const { result, rerender } = renderHook(({ i }) => useFindDoor(i), {
      initialProps: { i: input },
    });
    expect(result.current?.unavailable).toBe(SEARCH_ASK_WORDS.signedOut);
    rerender({ i: { ...input, signedIn: true } });
    expect(result.current?.unavailable).toBeNull();
    act(() => setOnline(false));
    expect(result.current?.unavailable).toBe(SEARCH_ASK_WORDS.offline);
  });

  it('keeps its identity while the panel’s lists change, and reads the newest as it asks', async () => {
    const send = vi.fn<AskSend>(async () => ({ type: 'error', kind: 'k', message: 'm' }));
    const first: FindDoorInput = {
      signedIn: true,
      sources: { local: () => [thing('old')] },
      loadSend: async () => send,
    };
    const { result, rerender } = renderHook(({ i }) => useFindDoor(i), {
      initialProps: { i: first },
    });
    const door = result.current;
    const index = vi.fn(async () => [thing('i')]);
    rerender({ i: { ...first, sources: { local: () => [thing('new')], index } } });
    expect(result.current).toBe(door);
    askAiChoiceStore.set('built-in');
    await result.current!.ask('plan', { onDelta: () => {}, signal: new AbortController().signal });
    expect(send.mock.calls[0]![0]).toMatchObject({
      ai: 'built-in',
      passages: [{ id: 'new' }, { id: 'i' }],
    });
    // A host with no index asks none.
    rerender({ i: { ...first, sources: { local: () => [thing('only')] } } });
    await result.current!.ask('plan', { onDelta: () => {}, signal: new AbortController().signal });
    expect(send.mock.calls[1]![0].passages.map((p) => p.id)).toEqual(['only']);
  });

  it('loads the app’s route sender on the first question', async () => {
    const send = await appAskSend('acc_1')();
    expect(sender.made).toEqual(['acc_1']);
    expect(
      await send(
        { question: 'q', passages: [] },
        { onDelta: () => {}, signal: new AbortController().signal },
      ),
    ).toMatchObject({ message: 'From the route.' });
  });

  it('reads online as true when drawn on a server', () => {
    function Probe() {
      return <i>{String(useOnline())}</i>;
    }
    expect(renderToString(<Probe />)).toBe('<i>true</i>');
  });
});
