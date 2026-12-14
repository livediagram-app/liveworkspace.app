// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { holdTourPlayer, useTourPlayerOpen } from '../../lib/tour-player';
import { STALLED_AFTER_MS } from './TourDialog';
import { TourPoster } from './TourPoster';
import { TourTrigger } from './TourTrigger';
import { TourTelemetryProvider, type TourTelemetry } from './tour-telemetry';

// liveworkspace/docs/specs/006-media/tours.md "The player" and "The tour card".
beforeAll(() => {
  // jsdom has no media playback.
  HTMLMediaElement.prototype.play = vi.fn(() => Promise.resolve());
  HTMLMediaElement.prototype.pause = vi.fn();
  HTMLMediaElement.prototype.load = vi.fn();
});

async function openTour() {
  render(
    <TourTrigger site="livediagram">
      <TourPoster site="livediagram" />
      Watch the tour
    </TourTrigger>,
  );
  const button = screen.getByRole('button', { name: 'Watch the livediagram tour, 4:53' });
  await act(async () => fireEvent.click(button));
  await screen.findByRole('dialog');
  return button;
}

describe('TourTrigger', () => {
  it('is a button that says what it plays and that it opens a dialog, with nothing of the video loaded', () => {
    const { container } = render(
      <TourTrigger site="livedesign">
        <TourPoster site="livedesign" />
      </TourTrigger>,
    );
    const button = screen.getByRole('button', { name: 'Watch the livedesign tour, 5:21' });
    expect(button.getAttribute('aria-haspopup')).toBe('dialog');
    expect(container.querySelector('video')).toBeNull();
    expect(container.querySelector('img')?.getAttribute('loading')).toBe('lazy');
    expect(container.textContent).toContain('5:21');
  });

  it('opens the player with the tour, its length and its chapters', async () => {
    await openTour();
    expect(screen.getByRole('heading', { name: 'livediagram tour' })).toBeTruthy();
    expect(screen.getByText('4:53 · Sound on')).toBeTruthy();
    const video = document.querySelector('video')!;
    expect(video.getAttribute('src')).toMatch(/\/api\/media\/tours\/livediagram-intro-6\.mp4$/);
    expect(video.getAttribute('poster')).toBe('/tour-poster.webp');
    const chapters = screen.getByRole('navigation', { name: 'Chapters' });
    expect(chapters.querySelectorAll('button')).toHaveLength(14);
  });

  it('shows the poster it is given, as liveworkspace.app’s apps section gives each app’s', async () => {
    render(
      <TourTrigger site="livediagram" poster="/tour-posters/livediagram.webp">
        Watch the tour
      </TourTrigger>,
    );
    await act(async () =>
      fireEvent.click(screen.getByRole('button', { name: 'Watch the livediagram tour, 4:53' })),
    );
    await screen.findByRole('dialog');
    expect(document.querySelector('video')!.getAttribute('poster')).toBe(
      '/tour-posters/livediagram.webp',
    );
  });

  it('jumps to a chapter and marks the one playing', async () => {
    await openTour();
    const video = document.querySelector('video')!;
    fireEvent.click(screen.getByRole('button', { name: /Shape Pen/ }));
    expect(video.currentTime).toBe(49);
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled();
    fireEvent.timeUpdate(video);
    expect(screen.getByRole('button', { name: /Shape Pen/ }).getAttribute('aria-current')).toBe(
      'true',
    );
  });

  it('says when the tour cannot play, and tries again', async () => {
    await openTour();
    const video = document.querySelector('video')!;
    fireEvent.error(video);
    expect(screen.getByRole('alert').textContent).toContain('This tour won’t play right now');
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(HTMLMediaElement.prototype.load).toHaveBeenCalled();
  });

  it('opens at a chapter when the card names one', async () => {
    render(
      <TourTrigger site="livediagram" at={44}>
        Share
      </TourTrigger>,
    );
    const button = screen.getByRole('button', {
      name: 'Watch the livediagram tour, 4:53, from 0:44',
    });
    await act(async () => fireEvent.click(button));
    await screen.findByRole('dialog');
    const video = document.querySelector('video')!;
    fireEvent.loadedMetadata(video);
    expect(video.currentTime).toBe(44);
  });

  it('notices a video that failed without an error event, while it loads', async () => {
    await openTour();
    const video = document.querySelector('video')!;
    Object.defineProperty(video, 'error', { value: { code: 4 }, configurable: true });
    const alert = await screen.findByRole('alert', undefined, { timeout: 1500 });
    expect(alert.textContent).toContain('This tour won’t play right now');
  });

  // Work Tracker 1690: the tour's words as captions, off until the viewer turns them on.
  it('gives the video an English captions track made from the tour’s transcript', async () => {
    const made: Blob[] = [];
    URL.createObjectURL = vi.fn((blob: Blob) => {
      made.push(blob);
      return 'blob:captions';
    });
    URL.revokeObjectURL = vi.fn();
    await openTour();
    await vi.waitFor(() => expect(document.querySelector('video track')).not.toBeNull());
    const track = document.querySelector('video track')!;
    expect(track.getAttribute('kind')).toBe('captions');
    expect(track.getAttribute('srclang')).toBe('en');
    expect(track.getAttribute('src')).toBe('blob:captions');
    expect(track.hasAttribute('default')).toBe(false);
    const vtt = await made[0]!.text();
    expect(vtt.startsWith('WEBVTT')).toBe(true);
    expect(vtt).toContain('Start from a template.');
  });

  it('closes, pausing the video, and gives focus back to the card', async () => {
    const button = await openTour();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Close' })));
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(button);
  });
});

// Work Tracker 1761: the second tour opened never loaded until a refresh. A closed player lets its file go, the page
// knows a player is open (so the previews let theirs go), a tour carries on where it was closed, and a wait that never
// gets going offers Try Again.
describe('one tour after another', () => {
  function PlayerOpen() {
    return <output aria-label="Player open">{useTourPlayerOpen() ? 'yes' : 'no'}</output>;
  }

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('lets each closed player’s file go and gives the next its own, in any order', async () => {
    render(
      <>
        <PlayerOpen />
        <TourTrigger site="livediagram">Diagram</TourTrigger>
        <TourTrigger site="liveplanner">Planner</TourTrigger>
        <TourTrigger site="livedocuments">Documents</TourTrigger>
        <TourTrigger site="livedesign">Design</TourTrigger>
      </>,
    );
    const open = screen.getByRole('status', { name: 'Player open' });
    expect(open.textContent).toBe('no');
    const order = [
      ['liveplanner', /liveplanner-intro-2\.mp4$/],
      ['livediagram', /livediagram-intro-6\.mp4$/],
      ['livedesign', /livedesign-intro-2\.mp4$/],
      ['livedocuments', /livedocuments-intro-3\.mp4$/],
    ] as const;
    for (const [site, file] of order) {
      vi.mocked(HTMLMediaElement.prototype.load).mockClear();
      await act(async () =>
        fireEvent.click(screen.getByRole('button', { name: new RegExp(`Watch the ${site} tour`) })),
      );
      await screen.findByRole('dialog');
      const videos = document.querySelectorAll('video');
      expect(videos).toHaveLength(1);
      const video = videos[0]!;
      expect(video.getAttribute('src')).toMatch(file);
      expect(open.textContent).toBe('yes');
      await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Close' })));
      expect(video.hasAttribute('src')).toBe(false);
      expect(HTMLMediaElement.prototype.load).toHaveBeenCalled();
      expect(document.querySelectorAll('video')).toHaveLength(0);
      expect(open.textContent).toBe('no');
    }
  });

  it('carries on where it was closed, and from the start once it had ended', async () => {
    render(<TourTrigger site="livehuddle">Huddle</TourTrigger>);
    const button = screen.getByRole('button', { name: /Watch the livehuddle tour/ });
    await act(async () => fireEvent.click(button));
    await screen.findByRole('dialog');
    document.querySelector('video')!.currentTime = 95;
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Close' })));

    await act(async () => fireEvent.click(button));
    await screen.findByRole('dialog');
    let video = document.querySelector('video')!;
    fireEvent.loadedMetadata(video);
    expect(video.currentTime).toBe(95);
    Object.defineProperty(video, 'ended', { value: true, configurable: true });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Close' })));

    await act(async () => fireEvent.click(button));
    await screen.findByRole('dialog');
    video = document.querySelector('video')!;
    fireEvent.loadedMetadata(video);
    expect(video.currentTime).toBe(0);
  });

  it('offers Try Again when the video has not started after a while, and clears on its first frame', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await openTour();
    expect(screen.queryByText('This tour is taking a while to start')).toBeNull();
    await act(async () => vi.advanceTimersByTime(STALLED_AFTER_MS));
    const notice = await screen.findByText('This tour is taking a while to start');
    expect(notice.closest('[role="status"]')).not.toBeNull();
    // Trying again loads it again and starts the wait over.
    vi.mocked(HTMLMediaElement.prototype.load).mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(HTMLMediaElement.prototype.load).toHaveBeenCalled();
    expect(screen.queryByText('This tour is taking a while to start')).toBeNull();
    await act(async () => vi.advanceTimersByTime(STALLED_AFTER_MS));
    await screen.findByText('This tour is taking a while to start');
    // Its first frame, however late, clears it.
    fireEvent.loadedData(document.querySelector('video')!);
    expect(screen.queryByText('This tour is taking a while to start')).toBeNull();
    expect(screen.queryByRole('status', { name: 'Loading the tour' })).toBeNull();
  });

  it('counts each holder once, however often it lets go', () => {
    render(<PlayerOpen />);
    const open = screen.getByRole('status', { name: 'Player open' });
    let first!: () => void;
    let second!: () => void;
    act(() => {
      first = holdTourPlayer();
      second = holdTourPlayer();
    });
    act(() => {
      first();
      first();
    });
    expect(open.textContent).toBe('yes');
    act(() => second());
    expect(open.textContent).toBe('no');
  });
});

describe('its sound', () => {
  // Work Tracker 1686: after a pause the tour's sound played on until a refresh. A video sounds while it has a file
  // and was told to play (autoplay, or play()) and has not been paused since, on the page or off it.
  const paused = new WeakSet<HTMLMediaElement>();
  const told = new WeakSet<HTMLMediaElement>();
  let made: HTMLVideoElement[] = [];
  const sounding = () =>
    made.filter((v) => v.hasAttribute('src') && (v.autoplay || told.has(v)) && !paused.has(v));

  beforeEach(() => {
    made = [];
    vi.mocked(HTMLMediaElement.prototype.play).mockImplementation(function (
      this: HTMLMediaElement,
    ) {
      told.add(this);
      paused.delete(this);
      return Promise.resolve();
    });
    vi.mocked(HTMLMediaElement.prototype.pause).mockImplementation(function (
      this: HTMLMediaElement,
    ) {
      paused.add(this);
    });
    const create = Document.prototype.createElement;
    vi.spyOn(Document.prototype, 'createElement').mockImplementation(function (
      this: Document,
      tag: string,
      options?: ElementCreationOptions,
    ) {
      const el = create.call(this, tag, options);
      if (el instanceof HTMLVideoElement) made.push(el);
      return el;
    });
  });

  afterEach(() => {
    cleanup();
    vi.mocked(Document.prototype.createElement).mockRestore();
    vi.mocked(HTMLMediaElement.prototype.play).mockImplementation(() => Promise.resolve());
    vi.mocked(HTMLMediaElement.prototype.pause).mockImplementation(() => undefined);
  });

  it('stops every sound on a pause, and on a close lets the file go', async () => {
    await openTour();
    expect(sounding()).toEqual([document.querySelector('video')]);
    const video = document.querySelector('video')!;
    video.pause();
    expect(sounding()).toEqual([]);
    // Playing again from a chapter, then closing: nothing sounds, and the video holds no file.
    fireEvent.click(screen.getByRole('button', { name: /Shape Pen/ }));
    expect(sounding()).toEqual([video]);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Close' })));
    expect(sounding()).toEqual([]);
    expect(video.hasAttribute('src')).toBe(false);
  });

  it('opened, closed and opened again, holds one video and one sound', async () => {
    const button = await openTour();
    for (let i = 0; i < 3; i++) {
      await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Close' })));
      expect(document.querySelectorAll('video')).toHaveLength(0);
      expect(sounding()).toEqual([]);
      await act(async () => fireEvent.click(button));
      await screen.findByRole('dialog');
      expect(document.querySelectorAll('video')).toHaveLength(1);
      expect(sounding()).toEqual([document.querySelector('video')]);
    }
  });
});

describe('its telemetry', () => {
  it('reports the press, the start, a chapter, the end, once each, and nothing for a close after the end', async () => {
    const t: TourTelemetry = {
      opened: vi.fn(),
      played: vi.fn(),
      chapter: vi.fn(),
      ended: vi.fn(),
      closed: vi.fn(),
      refused: vi.fn(),
    };
    render(
      <TourTelemetryProvider value={t}>
        <TourTrigger site="livediagram">Watch</TourTrigger>
      </TourTelemetryProvider>,
    );
    await act(async () =>
      fireEvent.click(screen.getByRole('button', { name: /Watch the livediagram tour/ })),
    );
    await screen.findByRole('dialog');
    expect(t.opened).toHaveBeenCalledWith('card');
    const video = document.querySelector('video')!;
    fireEvent.playing(video);
    fireEvent.playing(video);
    expect(t.played).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: /Shapes/ }));
    expect(t.chapter).toHaveBeenCalledTimes(1);
    fireEvent.ended(video);
    expect(t.ended).toHaveBeenCalledTimes(1);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Close' })));
    expect(t.closed).not.toHaveBeenCalled();
  });

  it('reports a close before the end, and a tour that cannot play, once', async () => {
    const t: TourTelemetry = {
      opened: vi.fn(),
      played: vi.fn(),
      chapter: vi.fn(),
      ended: vi.fn(),
      closed: vi.fn(),
      refused: vi.fn(),
    };
    render(
      <TourTelemetryProvider value={t}>
        <TourTrigger site="livediagram" at={44}>
          Share
        </TourTrigger>
      </TourTelemetryProvider>,
    );
    await act(async () => fireEvent.click(screen.getByRole('button', { name: /from 0:44/ })));
    await screen.findByRole('dialog');
    expect(t.opened).toHaveBeenCalledWith('chapter');
    const video = document.querySelector('video')!;
    fireEvent.playing(video);
    fireEvent.error(video);
    fireEvent.error(video);
    expect(t.refused).toHaveBeenCalledTimes(1);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Close' })));
    expect(t.closed).toHaveBeenCalledTimes(1);
  });
});
