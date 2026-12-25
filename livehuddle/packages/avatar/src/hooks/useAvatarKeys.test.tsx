// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { NO_KEYS_HELD, useAvatarKeys, type AvatarHeldKeys } from './useAvatarKeys';

// docs/specs/008-canvas/avatar-mode.md "Walking": the arrows steer while held.
function keys() {
  const heldRef = { current: { ...NO_KEYS_HELD } as AvatarHeldKeys };
  const onSteer = vi.fn();
  renderHook(() => useAvatarKeys({ active: true, heldRef, onSteer, onJump: vi.fn() }));
  const press = (type: 'keydown' | 'keyup', key: string, init: KeyboardEventInit = {}) => {
    const e = new KeyboardEvent(type, { key, cancelable: true, bubbles: true, ...init });
    window.dispatchEvent(e);
    return e;
  };
  return { heldRef, onSteer, press };
}

describe('useAvatarKeys', () => {
  it('steers while an arrow is held, and Shift runs', () => {
    const { heldRef, press } = keys();
    expect(press('keydown', 'ArrowLeft').defaultPrevented).toBe(true);
    press('keydown', 'Shift');
    expect(heldRef.current).toEqual({ ...NO_KEYS_HELD, left: true, run: true });
    press('keyup', 'ArrowLeft');
    press('keyup', 'Shift');
    expect(heldRef.current).toEqual(NO_KEYS_HELD);
  });

  it('stops when Command goes down, since a Mac sends no key up for an arrow let go under it', () => {
    const { heldRef, press } = keys();
    press('keydown', 'ArrowLeft');
    press('keydown', 'Meta', { metaKey: true });
    expect(heldRef.current).toEqual(NO_KEYS_HELD);
  });

  it('leaves an arrow pressed with Command to the browser', () => {
    const { heldRef, onSteer, press } = keys();
    press('keydown', 'Meta', { metaKey: true });
    expect(press('keydown', 'ArrowLeft', { metaKey: true }).defaultPrevented).toBe(false);
    press('keyup', 'Meta');
    expect(heldRef.current).toEqual(NO_KEYS_HELD);
    expect(onSteer).not.toHaveBeenCalled();
  });
});
