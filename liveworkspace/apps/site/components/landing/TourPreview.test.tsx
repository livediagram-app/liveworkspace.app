// @vitest-environment jsdom
import { holdTourPlayer } from '@liveworkspace/marketing-site/lib/tour-player';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { TourPreview } from './TourPreview';

// liveworkspace/docs/specs/006-media/tours.md "On liveworkspace.app's apps" and "The connection is the player's" (Work
// Tracker 1761): a preview holds its file only while it is on screen and no tour's player is open, and carries on
// from where it stopped.

let seen: (on: boolean) => void = () => undefined;
let reduced = false;

beforeAll(() => {
  HTMLMediaElement.prototype.play = vi.fn(() => Promise.resolve());
  HTMLMediaElement.prototype.pause = vi.fn();
  HTMLMediaElement.prototype.load = vi.fn();
});

beforeEach(() => {
  reduced = false;
  vi.mocked(HTMLMediaElement.prototype.play).mockClear();
  vi.mocked(HTMLMediaElement.prototype.pause).mockClear();
  vi.mocked(HTMLMediaElement.prototype.load).mockClear();
  window.matchMedia = vi.fn(() => ({
    matches: reduced,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  })) as unknown as typeof window.matchMedia;
  window.IntersectionObserver = class {
    constructor(callback: IntersectionObserverCallback) {
      seen = (on) =>
        callback(
          [{ isIntersecting: on } as IntersectionObserverEntry],
          this as unknown as IntersectionObserver,
        );
    }
    observe() {}
    disconnect() {}
  } as unknown as typeof IntersectionObserver;
});

afterEach(cleanup);

function preview() {
  render(
    <TourPreview
      site="livediagram"
      poster="/tour-posters/livediagram.webp"
      startAt={7}
      name="livediagram tour preview"
      describedBy="caption"
    >
      <button type="button" data-tour="livediagram">
        Watch
      </button>
    </TourPreview>,
  );
  return document.querySelector('video')!;
}

async function comeOnScreen(video: HTMLVideoElement) {
  await act(async () => seen(true));
  await vi.waitFor(() => expect(video.getAttribute('src')).toMatch(/#t=/));
}

describe('TourPreview', () => {
  it('holds no file until it comes on screen, then plays from the first chapter', async () => {
    const video = preview();
    expect(video.hasAttribute('src')).toBe(false);
    await comeOnScreen(video);
    expect(video.getAttribute('src')).toMatch(
      /\/api\/media\/tours\/livediagram-intro-6-720p-muted\.mp4#t=7$/,
    );
    expect(video.getAttribute('poster')).toBe('/tour-posters/livediagram.webp');
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled();
  });

  it('lets its file go off screen, and carries on from where it stopped when it is back', async () => {
    const video = preview();
    await comeOnScreen(video);
    fireEvent.playing(video);
    expect(video.className).toContain('opacity-100');
    video.currentTime = 23.46;
    await act(async () => seen(false));
    expect(video.hasAttribute('src')).toBe(false);
    expect(HTMLMediaElement.prototype.load).toHaveBeenCalled();
    // The poster image under it shows again.
    expect(video.className).toContain('opacity-0');
    await act(async () => seen(true));
    expect(video.getAttribute('src')).toMatch(/#t=23\.5$/);
  });

  it('lets its file go while any tour’s player is open, and picks up again when it closes', async () => {
    const video = preview();
    await comeOnScreen(video);
    let release!: () => void;
    act(() => {
      release = holdTourPlayer();
    });
    expect(video.hasAttribute('src')).toBe(false);
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled();
    vi.mocked(HTMLMediaElement.prototype.play).mockClear();
    act(() => release());
    expect(video.getAttribute('src')).toMatch(/#t=7$/);
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled();
  });

  it('stays paused when the visitor paused it, keeping its frame while on screen', async () => {
    const video = preview();
    await comeOnScreen(video);
    fireEvent.click(screen.getByRole('button', { name: 'Pause the preview' }));
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled();
    expect(video.hasAttribute('src')).toBe(true);
    vi.mocked(HTMLMediaElement.prototype.play).mockClear();
    await act(async () => seen(false));
    await act(async () => seen(true));
    expect(video.hasAttribute('src')).toBe(true);
    expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Play the preview' })).toBeTruthy();
  });

  it('never loads with reduced motion', async () => {
    reduced = true;
    const video = preview();
    await act(async () => seen(true));
    expect(video.hasAttribute('src')).toBe(false);
    expect(screen.queryByRole('button', { name: 'Pause the preview' })).toBeNull();
  });
});
