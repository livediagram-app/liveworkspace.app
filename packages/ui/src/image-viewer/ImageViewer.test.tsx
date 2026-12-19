// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Dialog } from '../dialog/Dialog';
import { HeaderHelpLink } from '../dialog/HeaderHelpLink';
import { ImageViewer } from './ImageViewer';
import { LazyImageViewer } from './index';
import type { ViewerImage } from './types';

// liveworkspace/docs/specs/006-media/image-viewer.md: moving, closing over a dialog, focus, loading and actions.

afterEach(cleanup);

const pictures = (n: number, extra: Partial<ViewerImage> = {}): ViewerImage[] =>
  Array.from({ length: n }, (_, i) => ({
    key: `p${i + 1}`,
    name: `Picture ${i + 1}`,
    alt: `Picture ${i + 1}: image`,
    src: `blob:p${i + 1}`,
    ...extra,
  }));

const viewer = () => screen.getByRole('dialog', { name: /^Picture/ });

describe('ImageViewer moving', () => {
  it('opens on the picture pressed, says its place, and walks the list without wrapping', async () => {
    const onIndexChange = vi.fn<(i: number) => void>();
    render(
      <ImageViewer
        images={pictures(3)}
        start={1}
        onClose={() => {}}
        onIndexChange={onIndexChange}
      />,
    );
    expect(viewer()).toHaveProperty('ariaLabel', 'Picture 2');
    expect(screen.getByText('2 of 3')).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Picture 2: image' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Next Image' }));
    expect(await screen.findByText('3 of 3')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Next Image' })).toBeNull();
    fireEvent.keyDown(document, { key: 'ArrowRight' });
    expect(screen.getByText('3 of 3')).toBeTruthy();

    fireEvent.keyDown(document, { key: 'ArrowLeft' });
    expect(await screen.findByText('2 of 3')).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Home' });
    expect(await screen.findByText('1 of 3')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Previous Image' })).toBeNull();
    fireEvent.keyDown(document, { key: 'End' });
    expect(await screen.findByText('3 of 3')).toBeTruthy();
    expect(onIndexChange.mock.calls.map((c) => c[0])).toEqual([2, 1, 0, 2]);
  });

  it('draws no arrows and no place for one picture, and clamps a start past the end', () => {
    render(<ImageViewer images={pictures(1)} start={5} onClose={() => {}} />);
    expect(viewer()).toHaveProperty('ariaLabel', 'Picture 1');
    expect(screen.queryByRole('button', { name: 'Next Image' })).toBeNull();
    expect(screen.queryByText('1 of 1')).toBeNull();
  });

  it('swipes left and right on a touch screen to move', async () => {
    render(<ImageViewer images={pictures(3)} start={0} onClose={() => {}} />);
    const room = document.querySelector('[data-viewer-room]')!;
    fireEvent.pointerDown(room, { pointerId: 1, pointerType: 'touch', clientX: 200, clientY: 10 });
    fireEvent.pointerUp(room, { pointerId: 1, pointerType: 'touch', clientX: 60, clientY: 14 });
    expect(await screen.findByText('2 of 3')).toBeTruthy();
    fireEvent.pointerDown(room, { pointerId: 2, pointerType: 'touch', clientX: 60, clientY: 10 });
    fireEvent.pointerUp(room, { pointerId: 2, pointerType: 'touch', clientX: 200, clientY: 10 });
    expect(await screen.findByText('1 of 3')).toBeTruthy();
  });
});

describe('ImageViewer closing', () => {
  it('Escape closes the viewer alone; a second Escape closes the dialog under it', () => {
    const closeCard = vi.fn();
    // The viewer opens from inside the open card, as a press on its picture opens it: drawn after it.
    function Card() {
      const [viewing, setViewing] = useState(false);
      return (
        <Dialog open onClose={closeCard} ariaLabel="Card">
          <button type="button" onClick={() => setViewing(true)}>
            Screenshot
          </button>
          {viewing ? (
            <ImageViewer images={pictures(2)} start={0} onClose={() => setViewing(false)} />
          ) : null}
        </Dialog>
      );
    }
    render(<Card />);
    fireEvent.click(screen.getByRole('button', { name: 'Screenshot' }));
    expect(screen.getByRole('dialog', { name: 'Picture 1' })).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Picture 1' })).toBeNull();
    expect(closeCard).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: 'Card' })).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(closeCard).toHaveBeenCalledTimes(1);
  });

  it('closes by its Close and by a press beside the picture, once', () => {
    const onClose = vi.fn();
    const { unmount } = render(<ImageViewer images={pictures(2)} start={0} onClose={onClose} />);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    fireEvent.click(document.querySelector('[data-viewer-ground]')!);
    expect(onClose).toHaveBeenCalledTimes(1);
    unmount();

    const again = vi.fn();
    render(<ImageViewer images={pictures(2)} start={0} onClose={again} />);
    const room = document.querySelector('[data-viewer-room]')!;
    // Nothing measured: the picture has no box, so any press in the room is beside it.
    fireEvent.pointerDown(room, { pointerId: 1, pointerType: 'mouse', button: 0 });
    fireEvent.pointerUp(room, { pointerId: 1, pointerType: 'mouse', button: 0 });
    expect(again).toHaveBeenCalledTimes(1);
  });

  it('closes on a swipe down', () => {
    const onClose = vi.fn();
    render(<ImageViewer images={pictures(2)} start={0} onClose={onClose} />);
    const room = document.querySelector('[data-viewer-room]')!;
    fireEvent.pointerDown(room, { pointerId: 1, pointerType: 'touch', clientX: 10, clientY: 10 });
    fireEvent.pointerMove(room, { pointerId: 1, pointerType: 'touch', clientX: 12, clientY: 80 });
    expect((document.querySelector('[data-viewer-ground]') as HTMLElement).style.opacity).not.toBe(
      '',
    );
    fireEvent.pointerUp(room, { pointerId: 1, pointerType: 'touch', clientX: 12, clientY: 160 });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('keeps its presses and keys from the panel that rendered it', () => {
    const outerKey = vi.fn();
    const outerPress = vi.fn();
    render(
      <div onKeyDown={outerKey} onPointerDown={outerPress}>
        <ImageViewer images={pictures(2)} start={0} onClose={() => {}} />
      </div>,
    );
    fireEvent.keyDown(screen.getByRole('button', { name: 'Next Image' }), { key: 'a' });
    fireEvent.pointerDown(viewer());
    expect(outerKey).not.toHaveBeenCalled();
    expect(outerPress).not.toHaveBeenCalled();
  });

  it('moves focus in, and hands it back to the picture pressed on close', async () => {
    function Host() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            Screenshot
          </button>
          {open ? (
            <ImageViewer images={pictures(2)} start={0} onClose={() => setOpen(false)} />
          ) : null}
        </>
      );
    }
    render(<Host />);
    const opener = screen.getByRole('button', { name: 'Screenshot' });
    opener.focus();
    fireEvent.click(opener);
    await waitFor(() => expect(viewer().contains(document.activeElement)).toBe(true));
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(document.activeElement).toBe(opener));
  });
});

describe('ImageViewer loading', () => {
  it('shows a spinner while its loader runs, then fades the picture in', async () => {
    let answer: (url: string | null) => void = () => {};
    const src = vi.fn(() => new Promise<string | null>((r) => (answer = r)));
    render(<ImageViewer images={pictures(1, { src })} start={0} onClose={() => {}} />);
    expect(screen.getByRole('status', { name: 'Loading image' })).toBeTruthy();
    await act(async () => answer('blob:loaded'));
    const img = await screen.findByRole('img', { name: 'Picture 1: image' });
    expect(img.getAttribute('src')).toBe('blob:loaded');
    expect(img.className).toContain('opacity-0');
    fireEvent.load(img);
    expect(img.className).toContain('opacity-100');
    expect(screen.queryByRole('status', { name: 'Loading image' })).toBeNull();
  });

  it("says a picture can't be shown when its loader finds none or it fails to draw", async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <ImageViewer
        images={[
          { key: 'gone', name: 'Gone', src: async () => null },
          { key: 'bad', name: 'Bad', src: 'blob:bad' },
        ]}
        start={0}
        onClose={() => {}}
      />,
    );
    expect(
      await screen.findByRole('img', { name: "Gone: this image can't be shown" }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Next Image' }));
    fireEvent.error(await screen.findByRole('img', { name: 'Bad' }));
    expect(await screen.findByRole('img', { name: "Bad: this image can't be shown" })).toBeTruthy();
    expect(warn).toHaveBeenCalledWith('[image-viewer] image failed', 'gone');
    warn.mockRestore();
  });

  it('gives back every address it was handed, on a move and on close', async () => {
    const release = vi.fn();
    const images = pictures(2).map((p) => ({
      ...p,
      src: async () => `blob:${p.key}`,
      release,
    }));
    const { unmount } = render(<ImageViewer images={images} start={0} onClose={() => {}} />);
    await screen.findByRole('img', { name: 'Picture 1: image' });
    fireEvent.click(screen.getByRole('button', { name: 'Next Image' }));
    await screen.findByRole('img', { name: 'Picture 2: image' });
    expect(release).toHaveBeenCalledWith('blob:p1');
    unmount();
    expect(release).toHaveBeenCalledWith('blob:p2');
  });

  it('loads the neighbours ahead once the picture shown is there', async () => {
    const loads: string[] = [];
    const images = pictures(3).map((p) => ({
      ...p,
      src: async () => {
        loads.push(p.key);
        return `blob:${p.key}`;
      },
    }));
    render(<ImageViewer images={images} start={1} onClose={() => {}} />);
    fireEvent.load(await screen.findByRole('img', { name: 'Picture 2: image' }));
    await waitFor(() => expect(loads.sort()).toEqual(['p1', 'p2', 'p3']));
  });
});

describe('ImageViewer zoom and actions', () => {
  it('zooms by its buttons and keys, back to fit on 0, and resets on a move', async () => {
    render(<ImageViewer images={pictures(2)} start={0} onClose={() => {}} />);
    const fit = screen.getByRole('button', { name: 'Fit to Screen' });
    expect(fit.textContent).toBe('100%');
    expect(screen.getByRole('button', { name: 'Zoom Out' })).toHaveProperty('disabled', true);
    fireEvent.click(screen.getByRole('button', { name: 'Zoom In' }));
    expect(fit.textContent).toBe('150%');
    fireEvent.keyDown(document, { key: '+' });
    expect(fit.textContent).toBe('225%');
    fireEvent.keyDown(document, { key: '-' });
    expect(fit.textContent).toBe('150%');
    fireEvent.keyDown(document, { key: '0' });
    expect(fit.textContent).toBe('100%');
    fireEvent.keyDown(document, { key: '=' });
    fireEvent.keyDown(document, { key: 'ArrowRight' });
    expect(await screen.findByText('2 of 2')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Fit to Screen' }).textContent).toBe('100%');
  });

  it('takes keys and Escape pressed inside it, which its own onKeyDown keeps from the document', async () => {
    const onClose = vi.fn();
    const outside = vi.fn<(key: string) => void>();
    const onDocumentKey = (e: KeyboardEvent) => outside(e.key);
    document.addEventListener('keydown', onDocumentKey);
    render(<ImageViewer images={pictures(2)} start={0} onClose={onClose} />);
    fireEvent.keyDown(viewer(), { key: 'ArrowRight' });
    expect(await screen.findByText('2 of 2')).toBeTruthy();
    fireEvent.keyDown(viewer(), { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    // Nothing pressed inside reaches the card beneath, as a listener on the document.
    expect(outside).not.toHaveBeenCalled();
    document.removeEventListener('keydown', onDocumentKey);
  });

  it('offers Download and Open in New Tab only when handed them', () => {
    const download = vi.fn();
    const openInNewTab = vi.fn(async () => {});
    const { unmount } = render(
      <ImageViewer images={pictures(1, { download, openInNewTab })} start={0} onClose={() => {}} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Download' }));
    fireEvent.click(screen.getByRole('button', { name: 'Open in New Tab' }));
    expect(download).toHaveBeenCalledTimes(1);
    expect(openInNewTab).toHaveBeenCalledTimes(1);
    unmount();
    render(<ImageViewer images={pictures(1)} start={0} onClose={() => {}} />);
    expect(screen.queryByRole('button', { name: 'Download' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Open in New Tab' })).toBeNull();
  });

  it('closes at once with nothing to show', () => {
    const onClose = vi.fn();
    render(<ImageViewer images={[]} start={0} onClose={onClose} />);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('LazyImageViewer', () => {
  it('draws the viewer from its own chunk', async () => {
    render(<LazyImageViewer images={pictures(1)} start={0} onClose={() => {}} />);
    expect(await screen.findByRole('dialog', { name: 'Picture 1' })).toBeTruthy();
  });
});

describe('ImageViewer Help and close', () => {
  it('holds the host’s Help and the close in the dark pill over the picture', () => {
    const onClose = vi.fn();
    render(
      <ImageViewer
        images={pictures(1)}
        start={0}
        onClose={onClose}
        help={<HeaderHelpLink href="/help/plan/cards/" title="Learn about pictures" />}
      />,
    );
    const well = document.querySelector<HTMLElement>('[data-viewer-bar] [data-header-close-well]')!;
    expect(well.getAttribute('data-tone')).toBe('dark');
    expect(screen.getByRole('link', { name: 'Learn about pictures' }).className).toMatch(
      /\btext-white\b/,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalled();
  });
});
