// @vitest-environment jsdom
// A running Timer, stopwatch, Vote or Poll shows in the pinned bar until it ends (docs/specs/012-collaboration/
// session-tools.md "The Session strip"; liveworkspace/docs/specs/004-index/footer-tools-menu.md "A running tool shows
// until it ends"; Work Tracker 1966): in Diagram, where they wait in Tools unpinned, starting one shows it at once with
// its live face, for an Editor, a Participant and a Viewer alike, and it leaves when it ends; in Workshop, where they
// are pinned, they stay pins; Draw offers none. Clocks are fake throughout.
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetDialogSlot } from '@liveworkspace/ui';
import type { TabTimer } from '@livediagram/document';
import {
  __resetPinnedToolsHost,
  usePublishPinnedTools,
} from '@liveworkspace/workbench/components/chrome/pinned-tools-host';
import { PinnedToolsStrip } from '@liveworkspace/workbench/components/chrome/PinnedToolsStrip';
import {
  __resetRunningTools,
  TIME_UP_HOLD_MS,
} from '@liveworkspace/workbench/components/chrome/running-tools';
import {
  __resetToolsBarStore,
  usePublishToolsMode,
} from '@liveworkspace/workbench/components/chrome/tools-bar-store';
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
  mode?: string;
  role?: Role;
  timer?: TabTimer | null;
  vote?: boolean;
  poll?: boolean;
};

// The corner cluster's wiring (CanvasCornerCluster): the mode, the session tools it offers this person, the bar.
function Corner({
  mode = 'diagram',
  role = 'editor',
  timer = null,
  vote = false,
  poll = false,
}: Session) {
  usePublishToolsMode(mode);
  usePublishPinnedTools({ pins: stored.pinnedTools, read, write, ownerId: 'u1' });
  const tools = sessionStripTools(mode);
  usePublishSessionTools(
    tools
      ? {
          timer,
          voteRunning: vote,
          // A Participant casts too, so sees its dots left; a Viewer only watches.
          voteDotsLeft: vote && role !== 'viewer' ? 3 : null,
          pollRunning: poll,
          canStart: stripCanStart(role !== 'editor'),
          offersTimer: tools.timer,
          offersPoll: tools.poll,
          pinnedByDefault: tools.pinned,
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

describe.each<Role>(['editor', 'participant', 'viewer'])('in Diagram, for a %s', (role) => {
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
    expect(stored.pinnedTools).toBeUndefined();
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

  it('shows a poll whose results are theirs, then leaves as its host ends it', () => {
    const update = mount({ role });
    update({ poll: true });
    expect(bar()).toEqual(['session-poll*']);
    expect(screen.getByRole('button', { name: 'Open Poll' })).toBeTruthy();
    update({ poll: false });
    expect(bar()).toEqual([]);
  });
});

describe('a session tool the person pinned', () => {
  it('stays a pin in its place before, while and after it runs (Workshop)', () => {
    const update = mount({ mode: 'workshop' });
    expect(bar()).toEqual(['session-timer', 'session-vote', 'session-poll']);
    update({ vote: true, timer: countdown(60_000) });
    expect(bar()).toEqual(['session-timer', 'session-vote', 'session-poll']);
    act(() => {
      vi.advanceTimersByTime(60_000 + TIME_UP_HOLD_MS);
    });
    update({ vote: false });
    expect(bar()).toEqual(['session-timer', 'session-vote', 'session-poll']);
  });

  it('keeps a pinned Vote in Diagram a pin, beside an unpinned Timer that runs', () => {
    stored = { pinnedTools: { diagram: { on: ['session-vote'], off: [] } } };
    const update = mount({});
    update({ vote: true, timer: countdown(60_000) });
    expect(bar()).toEqual(['session-vote', 'session-timer*']);
    expect(stored.pinnedTools).toEqual({ diagram: { on: ['session-vote'], off: [] } });
  });
});

it('shows nothing in Draw, which offers no session tools, even while one runs', () => {
  mount({ mode: 'draw', vote: true, timer: countdown(60_000) });
  expect(bar()).toEqual([]);
});
