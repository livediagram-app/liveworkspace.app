// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { TourPoster } from './TourPoster';
import { TourTrigger } from './TourTrigger';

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
  const button = screen.getByRole('button', { name: 'Watch the livediagram tour, 2:35' });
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
    const button = screen.getByRole('button', { name: 'Watch the livedesign tour, 1:31' });
    expect(button.getAttribute('aria-haspopup')).toBe('dialog');
    expect(container.querySelector('video')).toBeNull();
    expect(container.querySelector('img')?.getAttribute('loading')).toBe('lazy');
    expect(container.textContent).toContain('1:31');
  });

  it('opens the player with the tour, its length and its chapters', async () => {
    await openTour();
    expect(screen.getByRole('heading', { name: 'livediagram tour' })).toBeTruthy();
    expect(screen.getByText('2:35 · Sound on')).toBeTruthy();
    const video = document.querySelector('video')!;
    expect(video.getAttribute('src')).toMatch(/\/api\/media\/tours\/livediagram-intro-5\.mp4$/);
    expect(video.getAttribute('poster')).toBe('/tour-poster.webp');
    const chapters = screen.getByRole('navigation', { name: 'Chapters' });
    expect(chapters.querySelectorAll('button')).toHaveLength(10);
  });

  it('jumps to a chapter and marks the one playing', async () => {
    await openTour();
    const video = document.querySelector('video')!;
    fireEvent.click(screen.getByRole('button', { name: /Shape Pen/ }));
    expect(video.currentTime).toBe(28.9);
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
      name: 'Watch the livediagram tour, 2:35, from 0:44',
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

  it('closes, pausing the video, and gives focus back to the card', async () => {
    const button = await openTour();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Close' })));
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(button);
  });
});
