// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useDrawBox } from './useDrawBox';

// Drawing round a note at the photo's edge (docs/specs/021-event-storming/event-storming.md Phase 9): the drag is
// often let go past the edge.
afterEach(cleanup);

const onBox = vi.fn();
const capture = vi.fn();

function Picture() {
  const pictureRef = useRef<HTMLDivElement | null>(null);
  const draw = useDrawBox({ pictureRef, frame: { width: 1000, height: 500 }, onBox });
  return (
    <div
      data-testid="picture"
      ref={(el) => {
        pictureRef.current = el;
        if (!el) return;
        el.setPointerCapture = capture;
        el.getBoundingClientRect = () => new DOMRect(100, 100, 200, 100);
      }}
      {...draw.handlers}
    >
      {draw.drawing ? <span>drawing</span> : null}
    </div>
  );
}

const at = (clientX: number, clientY: number, more = {}) => ({
  clientX,
  clientY,
  pointerId: 7,
  ...more,
});

describe('useDrawBox', () => {
  it('hears a drag let go off the picture, and keeps the box to the picture', () => {
    render(<Picture />);
    const picture = screen.getByTestId('picture');
    fireEvent.pointerDown(picture, at(250, 150));
    expect(capture).toHaveBeenCalledWith(7);
    fireEvent.pointerMove(picture, at(340, 260));
    fireEvent.pointerUp(picture, at(340, 260));
    expect(onBox).toHaveBeenCalledWith({ x: 750, y: 250, w: 250, h: 250 });
    expect(screen.queryByText('drawing')).toBeNull();
  });

  it('lets go of the box when the browser takes the pointer, and draws with the primary button alone', () => {
    render(<Picture />);
    const picture = screen.getByTestId('picture');
    fireEvent.pointerDown(picture, at(150, 150));
    expect(screen.getByText('drawing')).toBeTruthy();
    fireEvent.pointerCancel(picture, at(160, 160));
    expect(screen.queryByText('drawing')).toBeNull();
    fireEvent.pointerDown(picture, at(150, 150, { button: 2 }));
    expect(screen.queryByText('drawing')).toBeNull();
  });
});
