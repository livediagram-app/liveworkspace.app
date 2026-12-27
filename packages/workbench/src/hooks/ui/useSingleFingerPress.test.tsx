// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { useSingleFingerPress } from './useSingleFingerPress';

type Kind = 'touch' | 'mouse' | 'pen';
const at = (pointerId: number, x = 0, pointerType: Kind = 'touch') => ({
  pointerType,
  pointerId,
  isPrimary: pointerId === 1,
  clientX: x,
  clientY: 0,
});
const send = (type: string, id: number, x = 0) =>
  act(() => void window.dispatchEvent(new PointerEvent(type, at(id, x))));

function setup() {
  const place = vi.fn();
  const hook = renderHook(({ tool }) => useSingleFingerPress(tool), {
    initialProps: { tool: 'path' },
  });
  const press = (id: number, type: Kind = 'touch') => hook.result.current(at(id, 0, type), place);
  return { place, press, hook };
}

it('leaves a mouse and a pen to act at once', () => {
  const { press, place } = setup();
  expect(press(1, 'mouse')).toBe(false);
  expect(press(1, 'pen')).toBe(false);
  expect(place).not.toHaveBeenCalled();
});

it('acts as the finger lifts, or once it has moved past the slop, once', () => {
  const { press, place } = setup();
  expect(press(1)).toBe(true);
  send('pointermove', 1, 5);
  expect(place).not.toHaveBeenCalled();
  send('pointerup', 1);
  expect(place).toHaveBeenLastCalledWith(true);
  press(1);
  send('pointermove', 1, 12);
  expect(place).toHaveBeenLastCalledWith(false);
  send('pointerup', 1);
  expect(place).toHaveBeenCalledTimes(2);
});

it('never acts when a second finger lands first, the browser takes the finger, or the tool changes', () => {
  const { press, place, hook } = setup();
  press(1);
  send('pointerdown', 2);
  expect(press(2)).toBe(true);
  send('pointerup', 2);
  send('pointerup', 1);
  press(1);
  send('pointercancel', 1);
  send('pointerup', 1);
  press(1);
  hook.rerender({ tool: 'select' });
  send('pointerup', 1);
  expect(place).not.toHaveBeenCalled();
});
