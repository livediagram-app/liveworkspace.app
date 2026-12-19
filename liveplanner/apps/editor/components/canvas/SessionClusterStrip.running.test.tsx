// @vitest-environment jsdom
// A running Timer, stopwatch or Vote shows in the pinned bar until it ends (docs/specs/012-collaboration/
// session-tools.md "The Session strip"; liveworkspace/docs/specs/004-index/footer-tools-menu.md "A running tool shows
// until it ends"; Work Tracker 1966): unpinned, starting one shows it at once with its live face, for an Editor, a
// Participant and a Viewer alike, and it leaves when it ends; pinned (the default), they stay pins; a tab without the
// strip offers none. Clocks are fake throughout.
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetDialogSlot } from '@liveworkspace/ui';
import type { TabTimer } from '@liveplanner/project';
import {
  __resetPinnedToolsHost,
  usePublishPinnedTools,
} from '@liveworkspace/workbench/components/chrome/pinned-tools-host';
import { PinnedToolsStrip } from '@liveworkspace/workbench/components/chrome/PinnedToolsStrip';
import {
  __resetRunningTools,
  TIME_UP_HOLD_MS,
} from '@liveworkspace/workbench/components/chrome/running-tools';
import { __resetToolsBarStore } from '@liveworkspace/workbench/components/chrome/tools-bar-store';
import { sessionStripTools, stripCanStart, usePublishSessionTools } from './SessionClusterStrip';

const T0 = Date.UTC(2026, 11, 19, 10, 0, 0);
type Prefs = { pinnedTools?: unknown };
let stored: Prefs = {};
const read = () => stored;
const write = (prefs: Prefs) => {
  stored = prefs;
};

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(T0);
  stored = {};
});
afterEach(() => {
  cleanup();
  resetDialogSlot();
  __resetToolsBarStore();
  __resetPinnedToolsHost();
  __resetRunningTools();
  vi.useRealTimers();
});

type Role = 'editor' | 'participant' | 'viewer';
type Session = {
  // The tab has the strip (a board made for voting, or a session running).
  voting?: boolean;
  role?: Role;
  timer?: TabTimer | null;
  vote?: boolean;
};

// The canvas chrome's wiring (CanvasChrome): the session tools the tab offers this person, the bar.
function Corner({ voting = true, role = 'editor', timer = null, vote = false }: Session) {
  usePublishPinnedTools({ pins: stored.pinnedTools, read, write, ownerId: 'u1' });
  const tools = sessionStripTools(voting || vote || !!timer);
  usePublishSessionTools(
    tools
      ? {
          timer,
          voteRunning: vote,
          // A Participant casts too, so sees its dots left; a Viewer only watches.
          voteDotsLeft: vote && role !== 'viewer' ? 3 : null,
          canStart: stripCanStart(role !== 'editor'),
          offersTimer: tools.timer,
        }
      : null,
  );
  return <PinnedToolsStrip />;
}

function mount(session: Session) {
  let current = session;
  const r = render(<Corner {...current} />);
  return (next: Partial<Session>) => {
    current = { ...current, ...next };
    r.rerender(<Corner {...current} />);
  };
}

const bar = () =>
  [...document.querySelectorAll('[data-pinned-tool]')].map(
    (n) => `${n.getAttribute('data-pinned-tool')}${n.hasAttribute('data-running-tool') ? '*' : ''}`,
  );
const countdown = (ms: number): TabTimer => ({
  mode: 'countdown',
  running: true,
  durationMs: ms,
  anchorAt: T0 + ms,
  startedAt: T0,
});

// Both start pinned here: a person who unpinned them.
const UNPINNED = { all: { on: [], off: ['session-timer', 'session-vote'] } };

describe.each<Role>(['editor', 'participant', 'viewer'])('unpinned, for a %s', (role) => {
  beforeEach(() => {
    stored = { pinnedTools: UNPINNED };
  });

  it('shows a countdown as it starts, its time left ticking, and drops it once time is up', () => {
    const update = mount({ role });
    expect(bar()).toEqual([]);
    update({ timer: countdown(5 * 60_000) });
    expect(bar()).toEqual(['session-timer*']);
    expect(screen.getByRole('button', { name: 'Timer 5:00' })).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(61_000);
    });
    expect(screen.getByRole('button', { name: 'Timer 3:59' })).toBeTruthy();
    // 0:00 pulses for the hold, then the entry leaves.
    act(() => {
      vi.advanceTimersByTime(4 * 60_000);
    });
    expect(screen.getByRole('button', { name: 'Timer 0:00' })).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(TIME_UP_HOLD_MS);
    });
    expect(bar()).toEqual([]);
    expect(stored.pinnedTools).toEqual(UNPINNED);
  });

  it('shows a stopwatch counting up until it is ended', () => {
    const update = mount({ role });
    update({ timer: { mode: 'stopwatch', running: true, anchorAt: T0 } });
    act(() => {
      vi.advanceTimersByTime(90_000);
    });
    expect(screen.getByRole('button', { name: 'Stopwatch 1:30' })).toBeTruthy();
    // Paused is not ended.
    update({ timer: { mode: 'stopwatch', running: false, frozenMs: 90_000 } });
    act(() => {
      vi.advanceTimersByTime(60 * 60_000);
    });
    expect(bar()).toEqual(['session-timer*']);
    update({ timer: null });
    expect(bar()).toEqual([]);
  });

  it('shows a vote while it runs, then leaves as it closes', () => {
    const update = mount({ role });
    update({ vote: true });
    expect(bar()).toEqual(['session-vote*']);
    expect(
      screen.getByRole('button', {
        name: role === 'viewer' ? 'Open Vote' : 'Open Vote (3 dots left)',
      }),
    ).toBeTruthy();
    update({ vote: false });
    expect(bar()).toEqual([]);
  });
});

describe('a session tool the person pinned', () => {
  it('stays a pin in its place before, while and after it runs (the default)', () => {
    const update = mount({});
    expect(bar()).toEqual(['session-timer', 'session-vote']);
    update({ vote: true, timer: countdown(60_000) });
    expect(bar()).toEqual(['session-timer', 'session-vote']);
    act(() => {
      vi.advanceTimersByTime(60_000 + TIME_UP_HOLD_MS);
    });
    update({ vote: false });
    expect(bar()).toEqual(['session-timer', 'session-vote']);
  });

  it('keeps a pinned Vote a pin, beside an unpinned Timer that runs', () => {
    stored = { pinnedTools: { all: { on: [], off: ['session-timer'] } } };
    const update = mount({});
    update({ vote: true, timer: countdown(60_000) });
    expect(bar()).toEqual(['session-vote', 'session-timer*']);
    expect(stored.pinnedTools).toEqual({ all: { on: [], off: ['session-timer'] } });
  });
});

it('shows a running tool on a tab whose strip shows only because it runs', () => {
  stored = { pinnedTools: UNPINNED };
  mount({ voting: false, vote: true });
  expect(bar()).toEqual(['session-vote*']);
});
