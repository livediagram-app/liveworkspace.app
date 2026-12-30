// @vitest-environment jsdom

// The Plan tour's way in (docs/specs/026-plan/plan-tour.md "Where it appears"): the footer's Learn button, once
// there is a board or Sheet on the open tab, until its tracks there are taken, naming the kind it offers; a press there
// (or the Settings row) opens Learn ("Starting a tour"), where a board's three tracks (the Practice Sprint, Card Types,
// Board Setup) and the Sheets one (Five Small Wins) are lessons, never beside another tour. Picking a track runs it and
// takes it; closing Learn records nothing. It never starts on its own.

import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { requestPlanTourRelaunch } from '@/lib/plan-tour';
import { setActiveTour } from '@liveworkspace/workbench/lib/tour-active';
import {
  resetTourOffersForTests,
  tourOffer,
} from '@liveworkspace/workbench/components/tour/tour-offer';
import {
  closeLearn,
  learnIsOpen,
  learnLessons,
  resetLearnForTests,
} from '@liveworkspace/workbench/components/tour/learn-store';
import { PlanTourHost } from './PlanTourHost';

const track = vi.hoisted(() => vi.fn());
vi.mock('@/lib/telemetry', () => ({ track }));
type End = (e: { outcome: 'completed' | 'skipped' }) => void;
const stage = vi.hoisted(() => ({
  sprint: null as { boardId: string; onEnd: End } | null,
  sheet: null as { onEnd: End } | null,
  types: null as { boardId: string; onEnd: (o: 'completed' | 'skipped') => void } | null,
  setup: null as { boardId: string; onEnd: (o: 'completed' | 'skipped') => void } | null,
}));
vi.mock('./CardTypesTrack', () => ({
  CardTypesTrack: (p: { boardId: string; onEnd: (o: 'completed' | 'skipped') => void }) => {
    stage.types = p;
    return <section aria-label="Card Types" />;
  },
}));
vi.mock('./BoardSetupTrack', () => ({
  BoardSetupTrack: (p: { boardId: string; onEnd: (o: 'completed' | 'skipped') => void }) => {
    stage.setup = p;
    return <section aria-label="Board Setup" />;
  },
}));
vi.mock('./PracticeSprint', () => ({
  PracticeSprint: (p: { boardId: string; onEnd: End }) => {
    stage.sprint = p;
    return null;
  },
}));
vi.mock('./PracticeSheetDialog', () => ({
  PracticeSheetDialog: (p: { onEnd: End }) => {
    stage.sheet = p;
    return null;
  },
}));
const ctx = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));
vi.mock('@/app/project/[id]/EditorContext', () => ({
  useEditorContext: () => ctx.current,
  useOptionalEditorContext: () => ctx.current,
}));

const setUserPreferences = vi.fn();
const writeUserPreferences = vi.fn();

// The person's own board and Sheet: the offer waits for one (docs/specs/026-plan/plan-tour.md).
const BOARD = { id: 'b0', type: 'shape', shape: 'plan-board' };
const BOARD2 = { id: 'b1', type: 'shape', shape: 'plan-board' };
const SHEET = { id: 's0', type: 'shape', shape: 'plan-sheet' };

const editor = (over: Record<string, unknown> = {}) => {
  ctx.current = {
    hydrated: true,
    anyWelcomeOpen: false,
    isReadOnly: false,
    embedMode: false,
    activeTab: { id: 'tab1', locked: false, elements: [BOARD] },
    userPreferences: {},
    setUserPreferences,
    writeUserPreferences,
    selfParticipant: { id: 'me' },
    ...over,
  };
};
const onTab = (...elements: unknown[]) => ({
  activeTab: { id: 'tab1', locked: false, elements },
});
const startedTour = () => track.mock.calls.some((c) => c[1] === 'Started' && c[2] === 'PlanTour');
const running = () =>
  stage.sprint !== null || stage.sheet !== null || stage.types !== null || stage.setup !== null;
// Learn, and a pick in it: Learn closes and the track's lesson starts, as LearnHost does.
const panel = () => (learnIsOpen() ? true : null);
const lesson = (id: string) => learnLessons().find((l) => l.id === id);
const pick = (id: 'boards' | 'card-types' | 'board-setup' | 'sheets') =>
  act(() => {
    closeLearn();
    lesson(id)!.start();
  });
// A press on the footer button, then a pick in Learn.
const startTrack = (id: Parameters<typeof pick>[0] = 'boards') => {
  act(() => tourOffer()!.start());
  pick(id);
};

beforeEach(() => {
  track.mockReset();
  stage.sprint = null;
  stage.sheet = null;
  stage.types = null;
  stage.setup = null;
  document.body.innerHTML = '<div data-plan-board="b0"></div>';
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  setActiveTour('form', false);
  setActiveTour('plan', false);
  document.body.innerHTML = '';
  resetTourOffersForTests();
  act(() => resetLearnForTests());
});

describe('PlanTourHost offer', () => {
  it('offers "Boards" on the footer button with a board on the tab, and never starts on its own', () => {
    editor();
    render(<PlanTourHost />);
    expect(tourOffer()?.name).toBe('Boards');
    expect(startedTour()).toBe(false);
    expect(running()).toBe(false);
  });

  it('opens Learn from the button, and starts nothing until a track is picked', () => {
    editor();
    render(<PlanTourHost />);
    act(() => tourOffer()!.start());
    expect(panel()).not.toBeNull();
    expect(track).toHaveBeenCalledWith('UI', 'Opened', 'PlanTourStart');
    expect(startedTour()).toBe(false);
    expect(running()).toBe(false);
    expect(writeUserPreferences).not.toHaveBeenCalled();
    pick('boards');
    expect(panel()).toBeNull();
    expect(startedTour()).toBe(true);
    expect(stage.sprint?.boardId).toBe('b0');
  });

  it('lists the four tracks in Learn, taken ones done, one with nothing on the tab to run on saying so', () => {
    editor({ userPreferences: { planTourTracks: ['card-types'] } });
    render(<PlanTourHost />);
    expect(
      learnLessons().map((l) => [l.id, l.title, l.length, l.done, l.unavailable ?? null]),
    ).toEqual([
      ['boards', 'Using a Board', '5 missions', false, null],
      ['card-types', 'Card Types', '3 missions', true, null],
      ['board-setup', 'Board Setup', '3 missions', false, null],
      ['sheets', 'Five Small Wins', '5 missions', false, 'Needs a Sheet on this tab'],
    ]);
    // Nothing runs for a track with nothing to run on.
    pick('sheets');
    expect(running()).toBe(false);
  });

  it('says a board track needs a board where the tab has only a Sheet', () => {
    editor(onTab(SHEET));
    render(<PlanTourHost />);
    expect(lesson('boards')?.unavailable).toBe('Needs a board on this tab');
    pick('boards');
    expect(running()).toBe(false);
  });

  it('closes, recording nothing and staying on offer', () => {
    editor();
    render(<PlanTourHost />);
    act(() => tourOffer()!.start());
    act(() => closeLearn());
    expect(panel()).toBeNull();
    expect(running()).toBe(false);
    expect(writeUserPreferences).not.toHaveBeenCalled();
    expect(track.mock.calls.some((c) => c[1] === 'Ended' || c[1] === 'Started')).toBe(false);
    expect(tourOffer()?.name).toBe('Boards');
    // And it opens again from the button.
    act(() => tourOffer()!.start());
    expect(panel()).not.toBeNull();
  });

  it('offers nothing on an empty tab, so a Settings rerun there places nothing', () => {
    editor(onTab());
    render(<PlanTourHost />);
    expect(tourOffer()).toBeNull();
    act(() => requestPlanTourRelaunch());
    expect(startedTour()).toBe(false);
    expect(running()).toBe(false);
  });

  it.each([
    ['read-only', { isReadOnly: true }],
    ['locked', { activeTab: { id: 'tab1', locked: true, elements: [BOARD] } }],
    ['not hydrated', { hydrated: false }],
    ['embedded', { embedMode: true }],
  ])('offers nothing when %s', (_why, over) => {
    editor(over);
    render(<PlanTourHost />);
    expect(tourOffer()).toBeNull();
  });

  // docs/specs/026-plan/item-types.md "The Card Types panel", Share roles: the Card Types track points at the Card
  // Types button, which only an Editor has. A Participant and a Viewer are both read-only here, so neither is ever
  // offered the Boards tour (and with it the track), from the footer or a Settings rerun.
  it.each(['Participant', 'Viewer'])('never offers the Card Types track to a %s', () => {
    editor({ isReadOnly: true });
    render(<PlanTourHost />);
    expect(tourOffer()).toBeNull();
    act(() => requestPlanTourRelaunch());
    expect(panel()).toBeNull();
    expect(lesson('card-types')).toBeUndefined();
    expect(stage.types).toBeNull();
  });

  it('offers an Editor the Card Types track', () => {
    editor();
    render(<PlanTourHost />);
    act(() => tourOffer()!.start());
    expect(lesson('card-types')).toBeTruthy();
  });

  it('starts nothing while the Form tour is on screen', () => {
    setActiveTour('form', true);
    editor();
    render(<PlanTourHost />);
    act(() => tourOffer()!.start());
    pick('boards');
    expect(startedTour()).toBe(false);
    expect(running()).toBe(false);
  });

  it('reruns from Settings with a board on the tab, through Learn', () => {
    editor({
      userPreferences: { planTourTracks: ['boards', 'card-types', 'board-setup', 'sheets'] },
    });
    render(<PlanTourHost />);
    act(() => requestPlanTourRelaunch());
    expect(panel()).not.toBeNull();
    expect(startedTour()).toBe(false);
    pick('boards');
    expect(startedTour()).toBe(true);
  });
});

describe('PlanTourHost tracks', () => {
  const start = (...elements: unknown[]) => {
    editor(onTab(...elements));
    const r = render(<PlanTourHost />);
    startTrack();
    return r;
  };

  it('a board alone runs the Practice Sprint on that board', () => {
    start(BOARD);
    expect(stage.sprint?.boardId).toBe('b0');
    expect(stage.sheet).toBeNull();
  });

  it('runs on the board drawn over the canvas when the tab has two', () => {
    document.body.innerHTML =
      '<div data-plan-board="b0"></div><div data-canvas-cover><div data-plan-board="b1"></div></div>';
    start(BOARD, BOARD2);
    expect(stage.sprint?.boardId).toBe('b1');
  });

  it('a Sheet alone offers and runs Five Small Wins', () => {
    editor(onTab(SHEET));
    render(<PlanTourHost />);
    expect(tourOffer()?.name).toBe('Sheets');
    act(() => tourOffer()!.start());
    expect(lesson('sheets')).toMatchObject({ title: 'Five Small Wins', length: '5 missions' });
    expect(stage.sheet).toBeNull();
    pick('sheets');
    expect(stage.sheet).not.toBeNull();
    expect(stage.sprint).toBeNull();
    expect(track).toHaveBeenCalledWith('UI', 'Started', 'PlanTour');
    expect(writeUserPreferences).toHaveBeenCalledWith({ planTourTracks: ['sheets'] }, 'me');
  });

  it('picking Card Types runs its track on the board, and takes it', () => {
    editor();
    render(<PlanTourHost />);
    startTrack('card-types');
    expect(stage.types?.boardId).toBe('b0');
    expect(screen.getByRole('region', { name: 'Card Types' })).toBeTruthy();
    expect(stage.sprint).toBeNull();
    expect(track).toHaveBeenCalledWith('UI', 'Started', 'PlanTourCardTypes');
    expect(writeUserPreferences).toHaveBeenCalledWith({ planTourTracks: ['card-types'] }, 'me');
    act(() => stage.types!.onEnd('completed'));
    expect(track).toHaveBeenCalledWith('UI', 'Ended', 'PlanTourCompleted');
  });

  it('picking Board Setup runs its track on the board, and takes it', () => {
    editor();
    render(<PlanTourHost />);
    startTrack('board-setup');
    expect(stage.setup?.boardId).toBe('b0');
    expect(screen.getByRole('region', { name: 'Board Setup' })).toBeTruthy();
    expect(track).toHaveBeenCalledWith('UI', 'Started', 'PlanTourBoardSetup');
    expect(writeUserPreferences).toHaveBeenCalledWith({ planTourTracks: ['board-setup'] }, 'me');
    act(() => stage.setup!.onEnd('skipped'));
    expect(track).toHaveBeenCalledWith('UI', 'Ended', 'PlanTourSkipped');
  });

  it('a board track ends as skipped when its board is deleted', () => {
    editor();
    const r = render(<PlanTourHost />);
    startTrack('board-setup');
    stage.setup = null;
    editor(onTab(SHEET));
    r.rerender(<PlanTourHost />);
    expect(track).toHaveBeenCalledWith('UI', 'Ended', 'PlanTourSkipped');
    expect(stage.setup).toBeNull();
  });

  it('a tab with both offers Boards first', () => {
    editor(onTab(BOARD, SHEET));
    render(<PlanTourHost />);
    expect(tourOffer()?.name).toBe('Boards');
  });

  it('does not start a second run while one is on screen', () => {
    start(BOARD);
    const calls = track.mock.calls.length;
    act(() => requestPlanTourRelaunch());
    pick('card-types');
    expect(track.mock.calls.length).toBe(calls);
    expect(stage.types).toBeNull();
  });
});

describe('PlanTourHost end', () => {
  const start = () => {
    editor();
    const r = render(<PlanTourHost />);
    startTrack();
    return r;
  };

  it('ending takes the track and ends as skipped', () => {
    start();
    const { onEnd } = stage.sprint!;
    stage.sprint = null;
    act(() => onEnd({ outcome: 'skipped' }));
    expect(writeUserPreferences).toHaveBeenCalledWith({ planTourTracks: ['boards'] }, 'me');
    expect(track).toHaveBeenCalledWith('UI', 'Ended', 'PlanTourSkipped');
    expect(stage.sprint).toBeNull();
  });

  it('a finish ends as completed, once even if it is called again', () => {
    start();
    const { onEnd } = stage.sprint!;
    act(() => onEnd({ outcome: 'completed' }));
    act(() => onEnd({ outcome: 'completed' }));
    const ends = track.mock.calls.filter((c) => c[1] === 'Ended');
    expect(ends).toEqual([['UI', 'Ended', 'PlanTourCompleted']]);
  });

  it('the practice sheet ends through the same path', () => {
    editor(onTab(SHEET));
    render(<PlanTourHost />);
    startTrack('sheets');
    act(() => stage.sheet!.onEnd({ outcome: 'completed' }));
    expect(track).toHaveBeenCalledWith('UI', 'Ended', 'PlanTourCompleted');
    expect(writeUserPreferences).toHaveBeenLastCalledWith({ planTourTracks: ['sheets'] }, 'me');
  });

  it('ends as skipped when the person opens another tab', () => {
    const r = start();
    stage.sprint = null;
    editor({ activeTab: { id: 'tab2', locked: false, elements: [BOARD] } });
    r.rerender(<PlanTourHost />);
    expect(track).toHaveBeenCalledWith('UI', 'Ended', 'PlanTourSkipped');
    expect(stage.sprint).toBeNull();
  });

  it('ends as skipped when its board is deleted', () => {
    const r = start();
    stage.sprint = null;
    editor({ activeTab: { id: 'tab1', locked: false, elements: [SHEET] } });
    r.rerender(<PlanTourHost />);
    expect(track).toHaveBeenCalledWith('UI', 'Ended', 'PlanTourSkipped');
    expect(stage.sprint).toBeNull();
  });

  it('ends as skipped when edit rights go', () => {
    const r = start();
    editor({ isReadOnly: true });
    r.rerender(<PlanTourHost />);
    expect(track).toHaveBeenCalledWith('UI', 'Ended', 'PlanTourSkipped');
  });
});

// docs/specs/026-plan/plan-tour.md "Where it appears": the button names the track not yet taken first.
describe('PlanTourHost per track', () => {
  it('offers Sheets beside a board once all three board tracks are taken', () => {
    editor({ ...onTab(BOARD, SHEET), userPreferences: { planTourTracks: ['boards'] } });
    const { rerender } = render(<PlanTourHost />);
    // One board track taken leaves the board's others on offer.
    expect(tourOffer()?.name).toBe('Boards');
    editor({
      ...onTab(BOARD, SHEET),
      userPreferences: { planTourTracks: ['boards', 'card-types', 'board-setup'] },
    });
    rerender(<PlanTourHost />);
    expect(tourOffer()?.name).toBe('Sheets');
  });

  // Work Tracker #177: once every track with work on the tab is taken the Plan tour leaves the button, and a track's
  // Settings row (clearing it from the record) brings it back.
  it('leaves the button once every track on the tab is taken, and comes back when a row is on again', () => {
    editor({
      userPreferences: {
        planTourTracks: ['boards', 'card-types', 'board-setup', 'sheets', 'dashboards'],
      },
    });
    const { rerender } = render(<PlanTourHost />);
    expect(tourOffer()).toBeNull();
    editor({
      userPreferences: { planTourTracks: ['boards', 'board-setup', 'sheets', 'dashboards'] },
    });
    rerender(<PlanTourHost />);
    expect(tourOffer()?.name).toBe('Boards');
  });

  it('takes a board and Sheet tab off the button only once both its tracks are taken', () => {
    editor({
      ...onTab(BOARD, SHEET),
      userPreferences: { planTourTracks: ['boards', 'card-types', 'board-setup'] },
    });
    const { rerender } = render(<PlanTourHost />);
    expect(tourOffer()?.name).toBe('Sheets');
    editor({
      ...onTab(BOARD, SHEET),
      userPreferences: { planTourTracks: ['boards', 'card-types', 'board-setup', 'sheets'] },
    });
    rerender(<PlanTourHost />);
    expect(tourOffer()).toBeNull();
  });

  it('records the track taken as a pick starts it', () => {
    editor();
    render(<PlanTourHost />);
    startTrack();
    expect(writeUserPreferences).toHaveBeenCalledTimes(1);
    expect(writeUserPreferences).toHaveBeenCalledWith({ planTourTracks: ['boards'] }, 'me');
  });
});
