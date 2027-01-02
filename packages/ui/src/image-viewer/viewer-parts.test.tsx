// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Dialog } from '../dialog/Dialog';
import {
  ViewerModal,
  ViewerStage,
  useRoomSize,
  useViewerKeys,
  useZoomView,
  type ViewerImage,
} from './parts';

// liveworkspace/docs/specs/006-media/image-viewer.md "The parts": what a viewer with bars of its own is made of.

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

function Stage({ image, onMissing }: { image: ViewerImage; onMissing?: () => void }) {
  const room = useRef<HTMLDivElement>(null);
  const size = useRoomSize(room);
  const zoomed = useZoomView(image.key, size);
  return (
    <>
      <p>{Math.round(zoomed.view.scale * 100)}%</p>
      <button type="button" onClick={() => zoomed.zoom(1)}>
        In
      </button>
      <ViewerStage
        image={image}
        zoomed={zoomed}
        room={room}
        roomSize={size}
        onMove={() => {}}
        onClose={() => {}}
        roomClassName="inset-6"
        loadingFace={<p>Opening it</p>}
        onMissing={onMissing}
      />
    </>
  );
}

describe('the stage in another viewer', () => {
  it('stands where the host says, with its own word while it loads and when it can’t', async () => {
    const onMissing = vi.fn();
    render(<Stage image={{ key: 'a', name: 'A', src: 'a.png' }} onMissing={onMissing} />);
    expect(screen.getByText('Opening it')).toBeTruthy();
    expect(document.querySelector('[data-viewer-room]')!.className).toContain('inset-6');
    fireEvent.error(screen.getByRole('img', { name: 'A' }));
    await waitFor(() => expect(onMissing).toHaveBeenCalledTimes(1));
    expect(document.querySelector('[data-viewer-missing]')).toBeNull();
    expect(screen.queryByText('Opening it')).toBeNull();
  });

  it('asks once more for an address that ran out, and only for a picture that renews', async () => {
    const src = vi.fn(async (_: AbortSignal, again?: boolean) => (again ? 'b2' : 'b1'));
    const onMissing = vi.fn();
    const { rerender } = render(
      <Stage image={{ key: 'b', name: 'B', src, renews: true }} onMissing={onMissing} />,
    );
    fireEvent.error(await screen.findByRole('img', { name: 'B' }));
    await waitFor(() =>
      expect(screen.getByRole('img', { name: 'B' }).getAttribute('src')).toBe('b2'),
    );
    fireEvent.error(screen.getByRole('img', { name: 'B' }));
    await waitFor(() => expect(onMissing).toHaveBeenCalledTimes(1));
    expect(src).toHaveBeenCalledTimes(2);
    const once = vi.fn(async () => 'c1');
    rerender(<Stage image={{ key: 'c', name: 'C', src: once }} onMissing={onMissing} />);
    fireEvent.error(await screen.findByRole('img', { name: 'C' }));
    await waitFor(() => expect(onMissing).toHaveBeenCalledTimes(2));
    expect(once).toHaveBeenCalledTimes(1);
  });

  it('starts each picture at fit', async () => {
    const { rerender } = render(<Stage image={{ key: 'a', name: 'A', src: 'a.png' }} />);
    fireEvent.click(screen.getByRole('button', { name: 'In' }));
    expect(await screen.findByText('150%')).toBeTruthy();
    rerender(<Stage image={{ key: 'b', name: 'B', src: 'b.png' }} />);
    expect(screen.getByText('100%')).toBeTruthy();
  });
});

describe('the modal in another viewer', () => {
  function Modal({ onKey, onEscape }: { onKey: (k: string) => void; onEscape: () => void }) {
    const root = useRef<HTMLDivElement>(null);
    useViewerKeys(root, (e) => {
      onKey(e.key);
      return e.key === 'a';
    });
    return (
      <ViewerModal root={root} name="Film" backCloses={false} onEscape={onEscape} onBack={() => {}}>
        <input type="range" aria-label="Position" />
        <input aria-label="Words" />
      </ViewerModal>
    );
  }

  it('hears a key on a slider, never one typed into a field or with a modifier', () => {
    const onKey = vi.fn();
    render(<Modal onKey={onKey} onEscape={() => {}} />);
    // True: nothing claimed it.
    expect(fireEvent.keyDown(screen.getByRole('slider'), { key: 'a' })).toBe(false);
    expect(fireEvent.keyDown(screen.getByRole('slider'), { key: 'b' })).toBe(true);
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'c' });
    fireEvent.keyDown(document, { key: 'd', ctrlKey: true });
    expect(onKey.mock.calls.flat()).toEqual(['a', 'b']);
  });

  it('leaves Escape to a dialog opened over it', async () => {
    const onEscape = vi.fn();
    const closeDialog = vi.fn();
    const both = (open: boolean) => (
      <>
        <Modal onKey={() => {}} onEscape={onEscape} />
        {open ? (
          <Dialog open onClose={closeDialog} ariaLabel="Share">
            <p>Share it</p>
          </Dialog>
        ) : null}
      </>
    );
    const { rerender } = render(both(true));
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(closeDialog).toHaveBeenCalledTimes(1));
    expect(onEscape).not.toHaveBeenCalled();
    rerender(both(false));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onEscape).toHaveBeenCalledTimes(1);
  });
});
