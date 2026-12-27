// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { SplitDivider } from './SplitDivider';

afterEach(cleanup);

it('puts the divider back when the drag is taken over, and saves only a drag let go', () => {
  Element.prototype.setPointerCapture ??= () => {};
  const onResize = vi.fn();
  render(
    <SplitDivider rightWidth={500} viewportWidth={1200} onResize={onResize} onReset={vi.fn()} />,
  );
  const divider = screen.getByRole('separator');
  fireEvent.pointerDown(divider, { button: 0, pointerId: 1, clientX: 700 });
  fireEvent.pointerMove(divider, { pointerId: 1, clientX: 600 });
  fireEvent.pointerCancel(divider, { pointerId: 1 });
  expect(onResize).toHaveBeenLastCalledWith(500);
  fireEvent.pointerDown(divider, { button: 0, pointerId: 1, clientX: 700 });
  fireEvent.pointerUp(divider, { pointerId: 1, clientX: 650 });
  expect(onResize).toHaveBeenLastCalledWith(550, true);
});
