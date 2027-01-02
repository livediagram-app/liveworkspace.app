// @vitest-environment jsdom
// What each press of a timed change's card does (docs/specs/040-publishing/timed-changes.md "What people see"): which
// door, switch or window, and a refusal said beside it.
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import type { TimedChange } from '@livesites/api-schema/publish';
import {
  acceptStatus,
  bindPublishSite,
  getPublishState,
  openPublish,
  resetPublishStore,
} from '@/components/publish/publish-store';
import { liveStatus } from '@/components/publish/publish-testing';
import { listedRule, rulesWorld } from '@/components/shortcuts/shortcut-testing';
import { closeTimed, useTimedOpen } from './timed-store';
import { useTimedActs } from './useTimedActs';
import { change } from './timed-testing';

vi.mock('@/lib/telemetry', () => ({ track: () => {} }));
vi.mock('@/app/site/[id]/EditorContext', () => ({
  useOptionalEditorContext: () => ({ siteId: 'site-1' }),
}));

let answer: () => Response;
const doors: string[] = [];
beforeEach(() => {
  // While the rule's dates are on: once they have passed it can't be turned on again.
  vi.setSystemTime(new Date('2026-12-20T12:00:00Z'));
  doors.length = 0;
  answer = () => Response.json(getPublishState().status);
  resetPublishStore();
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      if (init.method !== 'POST') return Response.json(getPublishState().status);
      doors.push(url.slice(url.indexOf('/publish')));
      return answer();
    }),
  );
  bindPublishSite('site-1', { ownerId: 'user-1', shareCode: null });
});
afterEach(() => {
  act(() => closeTimed());
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const rule = (steps: { kind: string }[]) =>
  listedRule({
    id: 'r1',
    name: 'Closed for the Holidays',
    trigger: {
      kind: 'on_date',
      on: '2026-12-17',
      at: '09:00',
      until: { on: '2027-01-02', at: '07:00' },
    },
    steps,
  });
const NOTICE = [{ kind: 'show_notice', words: 'We’re closed.' }];

async function acts(over: Partial<TimedChange> = {}, steps: { kind: string }[] = NOTICE) {
  const world = rulesWorld([rule(steps)]);
  act(() => acceptStatus('site-1', liveStatus({ timed: [change(over)] })));
  act(() => openPublish());
  const wrapper = ({ children }: { children: ReactNode }) => <>{world.wrap(children)}</>;
  const { result } = renderHook(() => ({ ...useTimedActs(change(over)), window: useTimedOpen() }), {
    wrapper,
  });
  await waitFor(() => expect(result.current.rule).not.toBeNull());
  return { world, result };
}

describe('a card’s presses', () => {
  it('go to the door each is for', async () => {
    const { result } = await acts();
    for (const what of ['down', 'up', 'try', 'right'] as const)
      await act(async () => result.current.act(what));
    expect(doors).toEqual([
      '/publish/timed/r1/down',
      '/publish/timed/r1/up',
      '/publish/timed/r1/up',
      '/publish/timed/r1/right',
    ]);
  });

  it('say why when the door refuses, in its own words', async () => {
    const { result } = await acts();
    answer = () =>
      Response.json({ error: 'publish_failed', message: 'Two links are broken.' }, { status: 502 });
    await act(async () => result.current.act('down'));
    expect(result.current.error).toBe('Two links are broken.');
  });

  it('turn the rule off and on with its own switch', async () => {
    const { world, result } = await acts();
    await act(async () => result.current.act('turnOff'));
    expect(world.client.toggle).toHaveBeenLastCalledWith(expect.anything(), 'r1', false);
    await act(async () => result.current.act('turnOn'));
    expect(world.client.toggle).toHaveBeenLastCalledWith(expect.anything(), 'r1', true);
  });

  it('open Preview on the day it shows', async () => {
    const open = vi.fn();
    vi.stubGlobal('open', open);
    const from = Date.parse('2027-12-17T09:00:00Z');
    const { result } = await acts({ state: 'coming', from });
    act(() => result.current.act('preview'));
    expect(open.mock.calls[0]![0]).toMatch(new RegExp(`/preview\\?at=${from + 60_000}$`));
  });

  it('open its window to change it, or the builder for a rule no window could write', async () => {
    const first = await acts();
    act(() => first.result.current.act('changeWords'));
    expect(first.result.current.window).toMatchObject({
      kind: 'form',
      form: 'holidays',
      rule: 'r1',
    });
    expect(getPublishState().open).toBe(false);
    cleanup();
    const other = await acts({}, [...NOTICE, { kind: 'publish_site' }]);
    act(() => other.result.current.act('pick'));
    expect(other.result.current.window).toBeNull();
    expect(other.world.open).toHaveBeenCalledOnce();
  });

  it('open the rule’s runs, or every rule where two cover one part', async () => {
    const { world, result } = await acts();
    act(() => result.current.act('run'));
    expect(world.open).toHaveBeenCalledOnce();
    act(() => result.current.act('both'));
    expect(world.open).toHaveBeenLastCalledWith({ view: 'rules' });
  });

  it('bring History into view', async () => {
    const { result } = await acts();
    const history = document.createElement('div');
    history.id = 'publish-history';
    history.tabIndex = -1;
    history.scrollIntoView = vi.fn();
    document.body.append(history);
    act(() => result.current.act('history'));
    expect(history.scrollIntoView).toHaveBeenCalled();
    expect(document.activeElement).toBe(history);
    history.remove();
  });
});
