// @vitest-environment jsdom
// Where the timed changes' windows open from (docs/specs/040-publishing/timed-changes.md "What people see", "Words
// from outside"): a notice pressed on the page opens its card and its words, and new words waiting for a yes are said
// once.
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultSiteTheme, type Site } from '@livesites/design/site';
import {
  acceptStatus,
  askCovered,
  bindPublishSite,
  getPublishState,
  resetPublishStore,
} from '@/components/publish/publish-store';
import { liveStatus } from '@/components/publish/publish-testing';
import { listedRule, rulesWorld } from '@/components/shortcuts/shortcut-testing';
import { openDrafted } from '@/components/automations/site-kit';
import { TimedHost } from './TimedHost';
import { closeTimed, openTimed } from './timed-store';
import { ask, change } from './timed-testing';

const toast = vi.hoisted(() => ({ info: vi.fn(), error: vi.fn(), success: vi.fn() }));
vi.mock('@liveworkspace/workbench/hooks/ui/useToast', () => ({ useToast: () => toast }));
vi.mock('@/lib/telemetry', () => ({ track: () => {} }));
const SITE = {
  v: 1,
  settings: { name: 'Bakery' },
  theme: defaultSiteTheme(),
  pages: [{ id: 'home', route: '/', title: 'Home' }],
  sections: [],
} as unknown as Site;
vi.mock('@/components/site/useSite', () => ({ useSite: () => ({ site: SITE }) }));

beforeEach(() => {
  resetPublishStore();
  toast.info.mockClear();
  bindPublishSite('site-1', { ownerId: 'user-1', shareCode: null });
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: true,
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json(getPublishState().status ?? {})),
  );
});
afterEach(() => {
  act(() => closeTimed());
  cleanup();
  vi.unstubAllGlobals();
});

const notice = (words: string) =>
  listedRule({
    id: 'r1',
    name: 'Closed for the Holidays',
    trigger: { kind: 'on_date', on: '2026-12-17', at: '09:00' },
    steps: [{ kind: 'show_notice', words }],
  });
async function host(words = 'We’re closed.') {
  const world = rulesWorld([notice(words)]);
  render(<>{world.wrap(<TimedHost />)}</>);
  await act(async () => {});
  return world;
}

describe('a notice pressed on the page', () => {
  it('opens its card, and changes its words through its own rule', async () => {
    const world = await host();
    act(() => acceptStatus('site-1', liveStatus({ timed: [change()] })));
    act(() => openTimed({ kind: 'card', rule: 'r1' }));
    const words = await screen.findByLabelText<HTMLTextAreaElement>('What It Says');
    expect(words.value).toBe('We’re closed.');
    expect(screen.getByRole('button', { name: 'Take Down Now' })).toBeTruthy();
    const save = screen.getByRole<HTMLButtonElement>('button', { name: 'Save' });
    expect(save.disabled).toBe(true);
    fireEvent.change(words, { target: { value: 'Back on the 2nd.' } });
    fireEvent.click(save);
    await waitFor(() => expect(world.client.update).toHaveBeenCalledOnce());
    expect(world.rules()[0]).toMatchObject({
      trigger: { kind: 'on_date', on: '2026-12-17', at: '09:00' },
      steps: [{ kind: 'show_notice', words: 'Back on the 2nd.' }],
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('leaves words a value fills in to the builder', async () => {
    await host('Closed {{now.date}}');
    act(() => acceptStatus('site-1', liveStatus({ timed: [change()] })));
    act(() => openTimed({ kind: 'card', rule: 'r1' }));
    await screen.findByRole('dialog', { name: 'Closed for the Holidays' });
    expect(screen.queryByLabelText('What It Says')).toBeNull();
  });

  it('opens nothing for a change that is gone', async () => {
    await host();
    act(() => acceptStatus('site-1', liveStatus({ timed: [] })));
    act(() => openTimed({ kind: 'card', rule: 'r1' }));
    await act(async () => {});
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('new words waiting for a yes', () => {
  it('are said once, and open the Publish panel', async () => {
    await host();
    act(() => acceptStatus('site-1', liveStatus({ asks: [ask()] })));
    act(() => acceptStatus('site-1', liveStatus({ asks: [ask()] })));
    expect(toast.info).toHaveBeenCalledOnce();
    const { action } = toast.info.mock.calls[0]![1] as {
      action: { label: string; onSelect: () => void };
    };
    expect(action.label).toBe('Review');
    act(() => action.onSelect());
    expect(getPublishState().open).toBe(true);
  });

  it('are not said once answered', async () => {
    await host();
    act(() => acceptStatus('site-1', liveStatus({ asks: [ask({ state: 'live' })] })));
    expect(toast.info).not.toHaveBeenCalled();
  });
});

describe('a drafted rule', () => {
  const drafted = (over: object = {}) => ({
    name: 'Closed Over Christmas',
    trigger: {
      kind: 'on_date',
      on: '2026-12-24',
      at: '12:00',
      until: { on: '2027-01-02', at: '07:00' },
    },
    conditions: [],
    steps: [{ kind: 'show_notice', words: 'We’re closed over Christmas.' }],
    timeZone: 'Europe/London',
    ...over,
  });

  it('that is a closure opens in the holidays window, filled in', async () => {
    await host();
    let opened = false;
    act(() => void (opened = openDrafted(drafted() as never)));
    expect(opened).toBe(true);
    expect(await screen.findByRole('dialog', { name: 'Closed for the Holidays' })).toBeTruthy();
    expect(screen.getByLabelText<HTMLTextAreaElement>('What It Says').value).toBe(
      'We’re closed over Christmas.',
    );
  });

  it('of any other kind is left to the builder', () => {
    expect(openDrafted(drafted({ steps: [{ kind: 'publish_site' }] }) as never)).toBe(false);
  });
});

it('asks about covered words before a publish goes', async () => {
  await host();
  act(() => acceptStatus('site-1', liveStatus({ timed: [change()] })));
  act(() =>
    askCovered({
      name: 'harbour-loaf',
      parts: [
        {
          key: 's1/t1/text',
          rule: 'r1',
          ruleName: 'Closed for the Holidays',
          name: 'Words · Tuesday to Sunday',
          until: null,
          timeZone: 'Europe/London',
          before: 'Tuesday to Sunday',
          showing: 'Closed',
          yours: 'Open late',
        },
      ],
    }),
  );
  expect(await screen.findByRole('dialog')).toBeTruthy();
});
