import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FileRefused } from '@liveworkspace/files/client';
import { fakeClient, fileOf, openViewer, windowOf } from '../test/kit';

// liveworkspace/docs/specs/006-media/file-viewer.md "How each file opens", "Keys", "An address that runs out". jsdom plays
// nothing, so the element's own state is kept here as a browser keeps it.

let paused = true;
beforeEach(() => {
  paused = true;
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, 'paused', 'get').mockImplementation(() => paused);
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(function (
    this: HTMLMediaElement,
  ) {
    paused = false;
    fireEvent.play(this);
    return Promise.resolve();
  });
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(function (
    this: HTMLMediaElement,
  ) {
    paused = true;
    fireEvent.pause(this);
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const element = async (kind: 'video' | 'audio', duration = 102) => {
  await waitFor(() => expect(document.querySelector(kind)?.getAttribute('src')).toBeTruthy());
  const el = document.querySelector(kind)!;
  Object.defineProperty(el, 'duration', { value: duration, configurable: true });
  if (kind === 'video')
    Object.defineProperties(el, { videoWidth: { value: 1280 }, videoHeight: { value: 720 } });
  fireEvent.loadedMetadata(el);
  return el;
};
const position = () => screen.getByRole<HTMLInputElement>('slider', { name: 'Position' });

describe('a video', () => {
  it('plays and pauses by its button, a press and Space', async () => {
    openViewer('film');
    const video = await element('video');
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    expect(await screen.findByRole('button', { name: 'Pause' })).toBeTruthy();
    fireEvent.pointerUp(video, { pointerType: 'mouse', button: 0 });
    expect(await screen.findByRole('button', { name: 'Play' })).toBeTruthy();
    fireEvent.pointerUp(video, { pointerType: 'mouse', button: 2 });
    fireEvent.keyDown(document, { key: ' ' });
    expect(await screen.findByRole('button', { name: 'Pause' })).toBeTruthy();
    fireEvent.ended(video);
    expect(await screen.findByRole('button', { name: 'Play' })).toBeTruthy();
  });

  it('seeks with the arrows when it has the focus, and moves to another file when it has not', async () => {
    const { moved } = openViewer('film');
    const video = await element('video');
    fireEvent.change(position(), { target: { value: '30' } });
    expect(video.currentTime).toBe(30);
    expect(position().getAttribute('aria-valuetext')).toBe('0:30 of 1:42');
    const press = (key: string) => fireEvent.keyDown(position(), { key });
    press('ArrowRight');
    expect(video.currentTime).toBe(35);
    press('ArrowLeft');
    press('ArrowLeft');
    expect(video.currentTime).toBe(25);
    press('End');
    expect(video.currentTime).toBe(102);
    press('ArrowRight');
    expect(video.currentTime).toBe(102);
    press('Home');
    expect(video.currentTime).toBe(0);
    expect(moved).not.toHaveBeenCalled();
    fireEvent.keyDown(document, { key: 'ArrowRight' });
    expect(moved).toHaveBeenCalledWith('call');
  });

  it('changes its speed and its sound', async () => {
    openViewer('film');
    const video = await element('video');
    fireEvent.click(screen.getByRole('button', { name: 'Speed, 1×' }));
    expect(await screen.findByRole('button', { name: 'Speed, 1.25×' })).toBeTruthy();
    expect(video.playbackRate).toBe(1.25);
    fireEvent.click(screen.getByRole('button', { name: 'Turn Sound Off' }));
    expect(await screen.findByRole('button', { name: 'Turn Sound On' })).toBeTruthy();
    expect(video.muted).toBe(true);
  });

  it('puts its controls away while it plays and nothing moves', async () => {
    openViewer('film');
    const video = await element('video');
    vi.useFakeTimers();
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    const controls = position().closest('div')!;
    act(() => void vi.advanceTimersByTime(2_600));
    expect(controls.className).toContain('opacity-0');
    // A finger's first tap only brings them back.
    fireEvent.pointerUp(video, { pointerType: 'touch', button: 0 });
    expect(controls.className).not.toContain(' opacity-0');
    expect(paused).toBe(false);
    fireEvent.pointerUp(video, { pointerType: 'touch', button: 0 });
    expect(paused).toBe(true);
    act(() => void vi.advanceTimersByTime(9_000));
    expect(controls.className).not.toContain(' opacity-0');
  });

  it('carries on at the same second from a fresh address, then gives up on one that never plays', async () => {
    const { client } = openViewer('film');
    const video = await element('video');
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    video.currentTime = 42;
    fireEvent.timeUpdate(video);
    fireEvent.error(video);
    await waitFor(() => expect(video.getAttribute('src')).toBe('/bytes/film/2'));
    expect(client.address).toHaveBeenLastCalledWith('film', undefined, true);
    video.currentTime = 0;
    fireEvent.timeUpdate(video);
    fireEvent.loadedMetadata(video);
    expect(video.currentTime).toBe(42);
    expect(paused).toBe(false);
    fireEvent.error(video);
    await waitFor(() => expect(video.getAttribute('src')).toBe('/bytes/film/3'));
    fireEvent.error(video);
    expect(await screen.findByRole('heading', { name: 'This Video Can’t Be Shown' })).toBeTruthy();
  });

  it('can’t show one the browser can’t decode, and says it at once', async () => {
    const { client } = openViewer('film');
    const video = await element('video');
    Object.defineProperty(video, 'error', { value: { code: 3 } });
    fireEvent.error(video);
    expect(await screen.findByRole('heading', { name: 'This Video Can’t Be Shown' })).toBeTruthy();
    expect(client.address).toHaveBeenCalledTimes(1);
  });

  it('fills the screen, and Escape leaves that alone', async () => {
    const { onClose } = openViewer('film');
    await element('video');
    const box = document.querySelector<HTMLElement>('[data-player]')!;
    let full: Element | null = null;
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => full });
    const set = (to: Element | null) => {
      full = to;
      fireEvent(document, new Event('fullscreenchange'));
      return Promise.resolve();
    };
    box.requestFullscreen = () => set(box);
    document.exitFullscreen = () => set(null);
    fireEvent.click(screen.getByRole('button', { name: 'Full Screen' }));
    expect(await screen.findByRole('button', { name: 'Leave Full Screen' })).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(await screen.findByRole('button', { name: 'Full Screen' })).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('fills an iPhone’s screen with the video alone', async () => {
    windowOf(390, true);
    openViewer('film');
    const video = (await element('video')) as HTMLVideoElement & { webkitEnterFullscreen: unknown };
    const enter = vi.fn();
    video.webkitEnterFullscreen = enter;
    fireEvent.click(screen.getByRole('button', { name: 'Full Screen' }));
    expect(enter).toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /Speed/ })).toBeNull();
  });

  it('says it is loading while it waits for bytes', async () => {
    openViewer('film');
    const video = await element('video');
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    fireEvent.waiting(video);
    expect(await screen.findByRole('status', { name: 'Loading' })).toBeTruthy();
    fireEvent.playing(video);
    await waitFor(() => expect(screen.queryByRole('status', { name: 'Loading' })).toBeNull());
  });
});

describe('a sound', () => {
  it('is a card with its name, its length, and Back 10', async () => {
    openViewer('call');
    const audio = await element('audio', Infinity);
    expect(screen.getByRole('heading', { name: 'Client Call' })).toBeTruthy();
    expect(screen.getByText('M4A audio · 2 KB · Added by Maya Osei')).toBeTruthy();
    // A recording that doesn't know its own length has the one that was measured.
    fireEvent.change(position(), { target: { value: '30' } });
    expect(position().getAttribute('aria-valuetext')).toBe('0:30 of 1:00');
    fireEvent.click(screen.getByRole('button', { name: 'Back 10' }));
    expect(audio.currentTime).toBe(20);
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    expect(await screen.findByRole('button', { name: 'Pause' })).toBeTruthy();
  });

  it('has no position to drag while its length isn’t known', async () => {
    openViewer('s', { files: [fileOf('s', 's.mp3', { group: 'audio' }, { addedBy: null })] });
    await waitFor(() => expect(position().disabled).toBe(true));
    expect(screen.getByText('MP3 audio · 2 KB')).toBeTruthy();
  });

  it('says why there is no address', async () => {
    const client = fakeClient();
    client.address.mockRejectedValue(new FileRefused(403, 'no'));
    openViewer('call', { client });
    expect(
      await screen.findByRole('heading', { name: 'This File Isn’t Here Anymore' }),
    ).toBeTruthy();
  });
});
