// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createRef, lazy, Suspense } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HeaderHelpLink } from './dialog/HeaderHelpLink';
import { tourHeroArt } from './dialog/hero/art/tour';
import { VideoDialog } from './VideoDialog';

// liveworkspace/docs/specs/006-media/tours.md "The player" ("One video, one sound" and "Closing"), Work Tracker 1686:
// the tour's sound played on after its pause, from a <video> React had drawn and then dropped.

// Every <video> made, on the page or not: a dropped drawing's never reaches the page.
let made: HTMLVideoElement[] = [];

beforeEach(() => {
  made = [];
  // jsdom has no media playback.
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve());
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => undefined);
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
  // Unmount while the media stubs still stand: closing pauses and reloads the video.
  cleanup();
  vi.restoreAllMocks();
});

const SRC = 'https://www.liveworkspace.app/api/media/tours/livediagram-intro-5.mp4';

// A video that would load and start by itself: it has a file and is told to play as soon as it can.
const wouldPlay = (v: HTMLVideoElement) => v.hasAttribute('src') && v.autoplay;

function player(src = SRC, below?: React.ReactNode) {
  return (
    <VideoDialog
      art={tourHeroArt}
      title="livediagram tour"
      src={src}
      onClose={() => undefined}
      below={below}
    />
  );
}

describe('VideoDialog', () => {
  it('gives the video its file and starts it once it is on the page', () => {
    render(player());
    const video = document.querySelector('video')!;
    expect(video.isConnected).toBe(true);
    expect(video.getAttribute('src')).toBe(SRC);
    expect(video.autoplay).toBe(true);
    expect(made).toEqual([video]);
  });

  it('leaves nothing loading or playing from a drawing React dropped before it reached the page', async () => {
    // Something under the video that is not ready the first time it is drawn: React drops that drawing, video and
    // all, and draws it again once it is. The same happens when the page changes while the player is first drawn.
    let resolve: () => void = () => undefined;
    const notYet = new Promise<void>((r) => {
      resolve = r;
    });
    const Later = lazy(async () => {
      await notYet;
      return { default: () => <nav aria-label="Chapters" /> };
    });
    render(<Suspense fallback={null}>{player(SRC, <Later />)}</Suspense>);
    expect(screen.queryByRole('dialog')).toBeNull();
    const dropped = made.slice();
    expect(dropped.length).toBeGreaterThan(0);
    await act(async () => resolve());
    await screen.findByRole('navigation', { name: 'Chapters' });

    const onPage = made.filter((v) => v.isConnected);
    expect(onPage).toHaveLength(1);
    expect(wouldPlay(onPage[0]!)).toBe(true);
    // Before the fix, each dropped video had the file and autoplay, so it played on unseen.
    for (const v of made.filter((m) => !m.isConnected)) expect(wouldPlay(v)).toBe(false);
  });

  it('stops the video and lets its file go when it closes', () => {
    const { unmount } = render(player());
    const video = document.querySelector('video')!;
    unmount();
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled();
    expect(video.hasAttribute('src')).toBe(false);
    expect(video.autoplay).toBe(false);
    expect(HTMLMediaElement.prototype.load).toHaveBeenCalled();
  });

  it('plays a new file in the same video, letting the old one go', () => {
    const { rerender } = render(player());
    const video = document.querySelector('video')!;
    rerender(player('blob:walkthrough'));
    expect(document.querySelectorAll('video')).toHaveLength(1);
    expect(document.querySelector('video')).toBe(video);
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalledTimes(1);
    expect(video.getAttribute('src')).toBe('blob:walkthrough');
    expect(video.autoplay).toBe(true);
  });

  it('hands its caller the video, and plays it full screen', () => {
    const ref = createRef<HTMLVideoElement | null>();
    render(
      <VideoDialog
        art={tourHeroArt}
        title="livediagram tour"
        src={SRC}
        onClose={() => undefined}
        videoRef={ref}
      />,
    );
    const video = document.querySelector('video')!;
    expect(ref.current).toBe(video);
    const requestFullscreen = vi.fn(() => Promise.resolve());
    Object.assign(video, { requestFullscreen });
    fireEvent.click(screen.getByRole('button', { name: 'Full Screen' }));
    expect(requestFullscreen).toHaveBeenCalled();
    // iPhone Safari: no requestFullscreen on a video, only its own full screen.
    const webkitEnterFullscreen = vi.fn();
    Object.assign(video, { requestFullscreen: undefined, webkitEnterFullscreen });
    fireEvent.click(screen.getByRole('button', { name: 'Full Screen' }));
    expect(webkitEnterFullscreen).toHaveBeenCalled();
  });
  // close-button.md "Maximise, inside the pill" (Work Tracker 2049): Full Screen is the pill's middle part, between
  // Help and the close, and the page's own actions stay before the pill.
  it('puts Full Screen inside the Help and close pill, between the two', () => {
    render(
      <VideoDialog
        art={tourHeroArt}
        title="livediagram tour"
        src={SRC}
        onClose={() => undefined}
        help={<HeaderHelpLink href="/help/tours/" title="Learn about Tours" />}
        actions={<button type="button">Share</button>}
      />,
    );
    const full = screen.getByRole('button', { name: 'Full Screen' });
    const pill = full.closest<HTMLElement>('[data-header-close-well]')!;
    expect(pill).not.toBeNull();
    expect(
      [...pill.querySelectorAll('a, button')].map((el) => el.getAttribute('aria-label')),
    ).toEqual(['Learn about Tours', 'Full Screen', 'Close']);
    expect(pill.contains(screen.getByRole('button', { name: 'Share' }))).toBe(false);
  });
});
