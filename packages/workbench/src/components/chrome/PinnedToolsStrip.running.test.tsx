// @vitest-environment jsdom
// A running tool shows until it ends (liveworkspace/docs/specs/004-index/footer-tools-menu.md; blueprint FM15; Work
// Tracker 1966): an unpinned tool that runs joins the pinned bar at once and leaves when it ends; a pinned one stays a
// pin and never shows twice; the entry is never saved as a pin unless Pin is chosen; it never folds; it stays while its
// tool is open from it; Zen and an app without pins. Clocks are fake throughout.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetDialogSlot } from '@liveworkspace/ui';

const viewport = vi.hoisted(() => ({ phone: false }));
vi.mock('../../hooks/ui/useIsMobileViewport', () => ({
  useIsMobileViewport: () => viewport.phone,
}));

import { ChromeToolsMenu, type ChromeToolsItem } from './ChromeToolsMenu';
import { __resetPinnedToolsHost, usePublishPinnedTools } from './pinned-tools-host';
import { PinnedToolsStrip, runningToolsShown } from './PinnedToolsStrip';
import { __resetRunningTools, usePublishRunningTools } from './running-tools';
import { __resetToolsBarStore } from './tools-bar-store';

type Prefs = { pinnedTools?: unknown };
let stored: Prefs = {};
const read = () => stored;
let rerender: (() => void) | null = null;
const write = (prefs: Prefs) => {
  stored = prefs;
  rerender?.();
};

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  stored = {};
  viewport.phone = false;
});
afterEach(() => {
  cleanup();
  resetDialogSlot();
  __resetToolsBarStore();
  __resetPinnedToolsHost();
  __resetRunningTools();
  rerender = null;
  vi.useRealTimers();
});

const tool = (
  id: string,
  label: string,
  extra: Partial<ChromeToolsItem> = {},
): ChromeToolsItem => ({
  id,
  group: 'collaborate',
  label,
  description: `${label}, its line.`,
  icon: <svg />,
  onSelect: vi.fn(),
  ...extra,
});

// The Timer as the session tools draw it: its own face, the live clock while it runs.
const timer = tool('session-timer', 'Timer', {
  keepInZen: true,
  view: () => <p>Timer pane</p>,
  pinnedButton: ({ divided, onPress }) => (
    <button
      type="button"
      data-divided={divided ? 'yes' : 'no'}
      onClick={(e) => onPress(e.currentTarget)}
    >
      Timer 4:59
    </button>
  ),
});
const vote = tool('session-vote', 'Vote', { keepInZen: true });
const poll = tool('session-poll', 'Poll', { keepInZen: true });
const search = tool('search', 'Search…', { group: 'find' });

type Props = {
  items: ChromeToolsItem[];
  running: string[];
  zen?: boolean;
  pins?: boolean;
};
function Editor({ items, running, zen = false, pins = true }: Props) {
  return (
    <>
      <ChromeToolsMenu app="livediagram" items={items} />
      {pins ? <Host /> : null}
      <Running ids={running} />
      <PinnedToolsStrip zen={zen} />
    </>
  );
}
function Host() {
  usePublishPinnedTools({ pins: stored.pinnedTools, read, write, ownerId: 'u1' });
  return null;
}
function Running({ ids }: { ids: string[] }) {
  usePublishRunningTools('session-tools', ids);
  return null;
}
function mount(props: Props) {
  let current = props;
  const r = render(<Editor {...current} />);
  rerender = () => r.rerender(<Editor {...current} />);
  return (next: Partial<Props>) => {
    current = { ...current, ...next };
    r.rerender(<Editor {...current} />);
  };
}
const bar = () =>
  [...document.querySelectorAll('[data-pinned-tool]')].map(
    (n) => `${n.getAttribute('data-pinned-tool')}${n.hasAttribute('data-running-tool') ? '*' : ''}`,
  );

describe('a running tool in the pinned bar', () => {
  it('shows an unpinned tool at once as it starts, with its own live face, and drops it as it ends', () => {
    const update = mount({ items: [timer, vote], running: [] });
    expect(bar()).toEqual([]);
    update({ running: ['session-timer'] });
    expect(bar()).toEqual(['session-timer*']);
    expect(screen.getByRole('button', { name: 'Timer 4:59' })).toBeTruthy();
    update({ running: ['session-timer', 'session-vote'] });
    expect(bar()).toEqual(['session-timer*', 'session-vote*']);
    update({ running: ['session-vote'] });
    expect(bar()).toEqual(['session-vote*']);
    update({ running: [] });
    expect(bar()).toEqual([]);
    // Never saved as a pin.
    expect(stored.pinnedTools).toBeUndefined();
  });

  it('keeps a pinned tool as a pin in its place before, during and after it runs, never twice', () => {
    stored = { pinnedTools: { all: { on: ['session-timer', 'search'], off: [] } } };
    const update = mount({ items: [timer, search], running: [] });
    expect(bar()).toEqual(['session-timer', 'search']);
    update({ running: ['session-timer'] });
    expect(bar()).toEqual(['session-timer', 'search']);
    update({ running: [] });
    expect(bar()).toEqual(['session-timer', 'search']);
    expect(stored.pinnedTools).toEqual({ all: { on: ['session-timer', 'search'], off: [] } });
  });

  it('puts running entries after the pins, a hairline before each', () => {
    stored = { pinnedTools: { all: { on: ['search'], off: [] } } };
    mount({ items: [search, timer], running: ['session-timer'] });
    expect(bar()).toEqual(['search', 'session-timer*']);
    expect(screen.getByRole('button', { name: 'Timer 4:59' }).getAttribute('data-divided')).toBe(
      'yes',
    );
  });

  it('draws the first entry with no hairline when nothing is pinned', () => {
    mount({ items: [timer], running: ['session-timer'] });
    expect(screen.getByRole('button', { name: 'Timer 4:59' }).getAttribute('data-divided')).toBe(
      'no',
    );
  });

  it('shows nothing for a running tool that Tools does not offer here', () => {
    mount({ items: [search], running: ['session-timer'] });
    expect(bar()).toEqual([]);
  });

  it('offers Pin from its menu, which keeps it for good where it sits', async () => {
    stored = { pinnedTools: { all: { on: ['search'], off: [] } } };
    const update = mount({ items: [search, vote], running: ['session-vote'] });
    fireEvent.contextMenu(screen.getByRole('button', { name: 'Open Vote' }));
    const menu = await screen.findByRole('menu');
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((r) => r.textContent),
    ).toEqual(['Open Vote', 'Pin Vote', 'Choose Pinned Tools…']);
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'Pin Vote' }));
    expect(stored.pinnedTools).toEqual({ all: { on: ['search', 'session-vote'], off: [] } });
    expect(bar()).toEqual(['search', 'session-vote']);
    update({ running: [] });
    expect(bar()).toEqual(['search', 'session-vote']);
  });

  it('opens its tool from its menu', async () => {
    mount({ items: [vote], running: ['session-vote'] });
    fireEvent.contextMenu(screen.getByRole('button', { name: 'Open Vote' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Open Vote' }));
    expect(vote.onSelect).toHaveBeenCalled();
  });

  it('never folds: the pins make room, so a desktop keeps four buttons', () => {
    const pins = ['a', 'b', 'c', 'd'].map((id) => tool(id, id.toUpperCase(), { group: 'find' }));
    stored = { pinnedTools: { all: { on: ['a', 'b', 'c', 'd'], off: [] } } };
    const update = mount({ items: [...pins, timer, vote], running: [] });
    expect(bar()).toEqual(['a', 'b', 'c', 'd']);
    update({ running: ['session-timer'] });
    expect(bar()).toEqual(['a', 'b', 'session-timer*']);
    expect(screen.getByRole('button', { name: '2 more pinned tools' })).toBeTruthy();
    update({ running: ['session-timer', 'session-vote'] });
    expect(bar()).toEqual(['a', 'session-timer*', 'session-vote*']);
  });

  it('keeps at least one pin beside many running entries on a phone', () => {
    viewport.phone = true;
    const pins = ['a', 'b'].map((id) => tool(id, id.toUpperCase(), { group: 'find' }));
    stored = { pinnedTools: { all: { on: ['a', 'b'], off: [] } } };
    mount({
      items: [...pins, timer, vote, poll],
      running: ['session-timer', 'session-vote', 'session-poll'],
    });
    expect(bar()).toEqual(['a', 'session-timer*', 'session-vote*', 'session-poll*']);
  });

  it('stays while its tool is open from it, and leaves as Tools closes', async () => {
    const update = mount({ items: [timer], running: ['session-timer'] });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Timer 4:59' })));
    expect(await screen.findByText('Timer pane')).toBeTruthy();
    // Time is up and held: the entry stays under its open tool.
    update({ running: [] });
    expect(bar()).toEqual(['session-timer*']);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Timer 4:59' })));
    expect(screen.queryByText('Timer pane')).toBeNull();
    expect(bar()).toEqual([]);
  });

  it('keeps only the tools that ask to stay in Zen', () => {
    const ask = tool('ask', 'Ask AI', { group: 'find' });
    mount({ items: [ask, timer], running: ['ask', 'session-timer'], zen: true });
    expect(bar()).toEqual(['session-timer*']);
  });

  it('draws nothing in an app with no pins', () => {
    mount({ items: [timer], running: ['session-timer'], pins: false });
    expect(bar()).toEqual([]);
  });
});

describe('runningToolsShown', () => {
  it('keeps the offered tools running or open from their entry, less the pinned', () => {
    const offered = [search, timer, vote, poll];
    expect(runningToolsShown(['session-vote'], [], offered, false).map((i) => i.id)).toEqual([
      'session-vote',
    ]);
    expect(
      runningToolsShown(['session-vote'], ['session-vote'], offered, false).map((i) => i.id),
    ).toEqual([]);
    expect(runningToolsShown([], [], offered, false, 'session-poll').map((i) => i.id)).toEqual([
      'session-poll',
    ]);
    expect(runningToolsShown(['search'], [], offered, true).map((i) => i.id)).toEqual([]);
  });
});
