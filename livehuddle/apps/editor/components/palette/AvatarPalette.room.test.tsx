// @vitest-environment jsdom
// The avatar palette in a pane of a side by side split (docs/specs/007-editor/split-view.md "How the editor fits in its
// pane", Work Tracker 2181): its look and actions swipe in the pane's own gap, not the window's.
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { BUTTON_PX, layOutStrip } from '@liveworkspace/workbench/lib/testing/strip-layout';
import {
  EDITOR_VIEWPORT_ATTR,
  EDITOR_VIEWPORT_EVENT,
} from '@liveworkspace/workbench/lib/editor-viewport';
import { DEFAULT_AVATAR_CONFIG } from '@livehuddle/avatar/config';
import { bindAvatar } from '@/lib/avatar-bindings';
import { AvatarPalette } from './AvatarPalette';

bindAvatar();

let restore = () => {};
beforeAll(() => {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});
afterEach(() => {
  cleanup();
  restore();
});

// Eight look and action buttons and Say: nine in all, 360px.
const show = (paneWidth: number) => {
  const pane = document.createElement('div');
  pane.setAttribute(EDITOR_VIEWPORT_ATTR, 'pane');
  document.body.append(pane);
  restore = layOutStrip({ width: 1600, menu: 300, corner: 100 });
  pane.getBoundingClientRect = () => new DOMRect(0, 0, paneWidth, 900);
  render(
    <AvatarPalette
      config={DEFAULT_AVATAR_CONFIG}
      onChange={vi.fn()}
      onRandomise={vi.fn()}
      onReaction={vi.fn()}
      onBurst={vi.fn()}
      status={null}
      onSetStatus={vi.fn()}
      onSendMessage={vi.fn(() => true)}
    />,
    { container: pane },
  );
  act(() => void window.dispatchEvent(new Event(EDITOR_VIEWPORT_EVENT)));
  return pane;
};

describe('the avatar palette in a pane', () => {
  it('swipes in the left pane’s gap, whatever room the window has', () => {
    const pane = show(640);
    const rail = pane.querySelector('[data-tour-id="palette"] > [data-strip-rail]')!;
    expect(rail.querySelectorAll('button')).toHaveLength(8);
    // It fills the gap and no more, down to Say and one control.
    const wrapper = pane.querySelector<HTMLElement>('[data-tour-id="palette"]')!.parentElement!;
    expect(wrapper.className).toContain('max-w-full');
    expect(wrapper.style.minWidth).toBe(`${BUTTON_PX + 44}px`);
    expect(pane.querySelector<HTMLElement>('[data-avatar-palette]')!.style.alignItems).toBe(
      'flex-end',
    );
  });

  it('stands whole in a pane with room for it', () => {
    const pane = show(1200);
    expect(pane.querySelector('[data-strip-rail]')).toBeNull();
  });
});
