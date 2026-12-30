// @vitest-environment jsdom

// Watch It Built's way in (docs/specs/007-editor/watch-it-built.md "Where it appears", "Learn"): the footer's Learn
// button offers it in Diagram, Draw and Workshop while the mode has a topic not yet taken; a press (or the Settings
// rerun for that mode) opens Learn, where every mode's topics are lessons (the open mode's to play); a pick counts the
// start, marks that topic taken and plays it, a skip is remembered part-way, its end comes back to Learn, never beside
// another tour, and it never starts on its own.

import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { requestWatchRelaunch } from '@/lib/watch-relaunch';
import { setActiveTour, useActiveTour } from '@liveworkspace/workbench/lib/tour-active';
import { setStartPanelOpen } from '@liveworkspace/workbench/components/start/start-panel-open';
import {
  resetTourOffersForTests,
  tourOffer,
} from '@liveworkspace/workbench/components/tour/tour-offer';
import {
  closeLearn,
  learnIsOpen,
  resetLearnForTests,
  learnLessons,
} from '@liveworkspace/workbench/components/tour/learn-store';
import {
  LEARN_PROGRESS_KEY,
  parseLearnProgress,
} from '@liveworkspace/workbench/components/tour/learn-progress';
import type { ReplayEnd } from './WatchItBuiltPlayer';
import { WatchItBuiltHost } from './WatchItBuiltHost';

const track = vi.hoisted(() => vi.fn());
vi.mock('@/lib/telemetry', () => ({ track }));
vi.mock('@/lib/replay/curriculum', () => {
  const card = (id: string, mode: string, telemetry: string) => ({
    id,
    mode,
    title: telemetry,
    line: `${telemetry} line`,
    telemetry,
    seconds: 25,
  });
  const CURRICULUM = {
    diagram: [card('diagram-basics', 'diagram', 'Basics'), card('look', 'diagram', 'Look')],
    draw: [card('sketch', 'draw', 'Sketch')],
    workshop: [],
  };
  const all = [...CURRICULUM.diagram, ...CURRICULUM.draw];
  return {
    CURRICULUM,
    ALL_TOPIC_CARDS: all,
    topicCard: (id: string) => all.find((c) => c.id === id),
  };
});
type PlayerProps = {
  card: { id: string };
  hasMore: boolean;
  onEnded: (how: ReplayEnd, watchedMs: number) => void;
};
const shown = vi.hoisted(() => ({ player: null as PlayerProps | null }));
vi.mock('next/dynamic', () => ({
  default: () =>
    function Lazy(props: PlayerProps) {
      shown.player = props;
      return <div data-testid="player" />;
    },
}));
const ctx = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));
vi.mock('@/app/document/[id]/EditorContext', () => ({
  useEditorContext: () => ctx.current,
  useOptionalEditorContext: () => ctx.current,
}));

const writeUserPreferences = vi.fn();
const editor = (over: Record<string, unknown> = {}) => {
  ctx.current = {
    hydrated: true,
    anyWelcomeOpen: false,
    isReadOnly: false,
    embedMode: false,
    editorMode: { mode: 'diagram' },
    activeTab: { id: 'tab1' },
    userPreferences: {},
    setUserPreferences: vi.fn(),
    writeUserPreferences,
    selfParticipant: { id: 'me' },
    canvasMainRef: { current: null },
    ...over,
  };
};
const probe: { shownTour: string | null } = { shownTour: null };
const record = (tour: string | null) => {
  probe.shownTour = tour;
};
function ActiveProbe({ onRender }: { onRender: typeof record }) {
  onRender(useActiveTour());
  return null;
}
const lesson = (id: string) => learnLessons().find((l) => l.id === id)!;
const progress = () => parseLearnProgress(localStorage.getItem(LEARN_PROGRESS_KEY));
const mount = () =>
  render(
    <>
      <WatchItBuiltHost />
      <ActiveProbe onRender={record} />
    </>,
  );

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  shown.player = null;
  localStorage.clear();
  act(() => resetLearnForTests());
  setActiveTour('welcome', false);
  setActiveTour('show-me', false);
  setStartPanelOpen(false);
  resetTourOffersForTests();
});

describe('WatchItBuiltHost', () => {
  it('offers "Watch It Built" in Diagram and never starts on its own', () => {
    editor();
    const r = mount();
    expect(tourOffer()).toMatchObject({ name: 'Diagram', label: 'Watch It Built' });
    expect(r.queryByTestId('panel')).toBeNull();
    expect(r.queryByTestId('player')).toBeNull();
  });

  it('offers it in Draw too, by that name', () => {
    editor({ editorMode: { mode: 'draw' } });
    mount();
    expect(tourOffer()).toMatchObject({ name: 'Draw', label: 'Watch It Built' });
  });

  it.each([
    ['read-only', { isReadOnly: true }],
    ['locked', { activeTab: { id: 'tab1', locked: true } }],
    ['not hydrated', { hydrated: false }],
    ['embedded', { embedMode: true }],
    ['welcomed', { anyWelcomeOpen: true }],
    ['in a mode with no topics', { editorMode: { mode: 'workshop' } }],
    ['in a mode it does not teach', { editorMode: { mode: 'slides' } }],
  ])('offers nothing when %s', (_why, over) => {
    editor(over);
    mount();
    expect(tourOffer()).toBeNull();
  });

  it('offers nothing while a start panel is open', () => {
    editor();
    setStartPanelOpen(true);
    mount();
    expect(tourOffer()).toBeNull();
  });

  it('opens Learn on a press, every mode’s topics as lessons, the open mode’s to play', () => {
    editor({ userPreferences: { tourSeen: true } });
    mount();
    expect(learnIsOpen()).toBe(false);
    act(() => tourOffer()!.start());
    expect(track).toHaveBeenCalledWith('UI', 'Opened', 'WatchStart');
    expect(learnIsOpen()).toBe(true);
    expect(learnLessons().map((l) => [l.id, l.done, l.length, l.kind, l.unavailable])).toEqual([
      ['diagram-basics', true, '25 s', 'watch', undefined],
      ['look', false, '25 s', 'watch', undefined],
      ['sketch', false, '25 s', 'watch', 'Plays in a Draw tab'],
    ]);
    act(() => closeLearn());
    expect(writeUserPreferences).not.toHaveBeenCalled();
    expect(probe.shownTour).toBeNull();
  });

  it('publishes no lessons where it offers nothing', () => {
    editor({ isReadOnly: true });
    mount();
    expect(learnLessons()).toEqual([]);
  });

  it('on a pick counts the start, marks the topic taken and plays it until it ends', () => {
    editor();
    const r = mount();
    act(() => lesson('look').start());
    expect(track).toHaveBeenCalledWith('UI', 'Started', 'Tour');
    expect(track).toHaveBeenCalledWith('UI', 'View', 'WatchTopicLook');
    expect(writeUserPreferences).toHaveBeenCalledWith({ watchTopics: ['look'] }, 'me');
    expect(r.getByTestId('player')).toBeTruthy();
    expect(probe.shownTour).toBe('welcome');
    expect(shown.player).toMatchObject({ card: { id: 'look' }, hasMore: true });
    // Your Turn: the topic done, Learn comes back for the next one.
    act(() => shown.player!.onEnded('completed', 25000));
    expect(r.queryByTestId('player')).toBeNull();
    expect(learnIsOpen()).toBe(true);
    expect(progress()['watch:look']).toBeUndefined();
  });

  it('plays nothing for a topic of another mode, or while one plays', () => {
    editor();
    const r = mount();
    act(() => lesson('sketch').start());
    expect(r.queryByTestId('player')).toBeNull();
    act(() => lesson('look').start());
    act(() => lesson('diagram-basics').start());
    expect(shown.player).toMatchObject({ card: { id: 'look' } });
  });

  it('remembers how far a skipped topic got, and closes for good', () => {
    editor();
    const r = mount();
    act(() => lesson('look').start());
    act(() => shown.player!.onEnded('skipped', 6200));
    expect(r.queryByTestId('player')).toBeNull();
    expect(learnIsOpen()).toBe(false);
    expect(probe.shownTour).toBeNull();
    expect(progress()['watch:look']).toEqual({ value: 6 / 25, label: '6 s of 25 s watched' });
    // Watched to its end another time: no longer in progress.
    act(() => lesson('look').start());
    act(() => shown.player!.onEnded('completed', 25000));
    expect(progress()['watch:look']).toBeUndefined();
  });

  it('comes back to Learn on More Topics', () => {
    editor();
    const r = mount();
    act(() => lesson('diagram-basics').start());
    act(() => shown.player!.onEnded('more', 25000));
    expect(learnIsOpen()).toBe(true);
    expect(r.queryByTestId('player')).toBeNull();
  });

  it('plays a taken topic again without writing the record', () => {
    editor({ userPreferences: { watchTopics: ['look'] } });
    mount();
    act(() => lesson('look').start());
    expect(writeUserPreferences).not.toHaveBeenCalled();
    expect(shown.player).toMatchObject({ card: { id: 'look' } });
  });

  it('leaves the button once every topic is taken; the Settings rerun for its mode opens Learn', () => {
    editor({ userPreferences: { tourSeen: true, watchTopics: ['look'] } });
    mount();
    expect(tourOffer()).toBeNull();
    act(() => requestWatchRelaunch('draw'));
    expect(learnIsOpen()).toBe(false);
    act(() => requestWatchRelaunch('diagram'));
    expect(learnIsOpen()).toBe(true);
  });

  it('opens nothing beside another tour', () => {
    editor();
    mount();
    act(() => setActiveTour('show-me', true));
    act(() => tourOffer()?.start());
    act(() => requestWatchRelaunch('diagram'));
    act(() => lesson('look').start());
    expect(learnIsOpen()).toBe(false);
    expect(shown.player).toBeNull();
    act(() => setActiveTour('show-me', false));
    act(() => requestWatchRelaunch('diagram'));
    expect(learnIsOpen()).toBe(true);
  });

  it('says where each topic plays as the mode changes', () => {
    editor();
    const r = mount();
    editor({ editorMode: { mode: 'draw' } });
    r.rerender(
      <>
        <WatchItBuiltHost />
        <ActiveProbe onRender={record} />
      </>,
    );
    expect(lesson('look').unavailable).toBe('Plays in a Diagram tab');
    expect(lesson('sketch').unavailable).toBeUndefined();
  });
});
