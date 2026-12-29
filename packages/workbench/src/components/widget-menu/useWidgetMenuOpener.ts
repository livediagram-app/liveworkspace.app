'use client';

// What opens a widget's menu (liveworkspace/docs/specs/011-workbench/widget-menu.md), for a liveplanner board widget, a
// Dashboard slot and the editors' Explorer panel's widgets alike: a right-click, a touch long press (the shared useLongPress, so a finger that moves lets it go
// and the lift presses nothing), and from the keyboard the Menu key, Shift+F10 or, on the widget itself, Enter. One
// opener serves every widget of a host: each press notes whose it is. It stands aside for the text being typed in a
// widget (the Filter's words keep the browser's copy and paste menu) and for anything inside with a menu of its own
// that already took the right-click (a card on a board in a slot). Off (`enabled` false, anyone but an Editor) it
// does nothing, so the right-click goes on to whatever it opened before.
import { useRef } from 'react';
import type {
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
} from 'react';
import { closeOpenHint } from '@liveworkspace/ui';
import { useLongPress } from '../../hooks/ui/useLongPress';

export type WidgetMenuPoint = { x: number; y: number };

// How far under the widget a menu opened from the keyboard starts.
const KEYBOARD_MENU_GAP_PX = 4;

// Text being typed keeps the browser's own menu.
export function isTypingTarget(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    !!target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')
  );
}

// The keyboard's menu keys.
export const isMenuKey = (e: { key: string; shiftKey: boolean }): boolean =>
  e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey);

// Where a menu opened from the keyboard goes: under the widget, at its start.
export function underneath(el: Element): WidgetMenuPoint {
  const box = el.getBoundingClientRect();
  return { x: box.left, y: box.bottom + KEYBOARD_MENU_GAP_PX };
}

export type WidgetMenuOpener<K> = {
  onPointerDown: (key: K, e: ReactPointerEvent<HTMLElement>) => void;
  onContextMenu: (key: K, e: ReactMouseEvent<HTMLElement>) => void;
  // Whether the key opened the menu (the host's own keys then stand aside). `enter`: Enter on the widget itself opens
  // it too (a board widget, whose wrapper is in the Tab order and has nothing else to press).
  onKeyDown: (key: K, e: ReactKeyboardEvent<HTMLElement>, opts?: { enter?: boolean }) => boolean;
};

// How the menu was asked for: from the keyboard the focus is the person's to keep track of (a removal moves it on).
export type WidgetMenuSource = 'pointer' | 'keyboard';

export function useWidgetMenuOpener<K>(
  enabled: boolean,
  open: (key: K, at: WidgetMenuPoint, el: HTMLElement, source: WidgetMenuSource) => void,
): WidgetMenuOpener<K> {
  // The widget the finger is on, for the long press to open.
  const pressed = useRef<{ key: K; el: HTMLElement } | null>(null);
  const hold = useLongPress((x, y) => {
    const press = pressed.current;
    pressed.current = null;
    if (!press) return;
    // A widget whose hover card opens on a long press (Completion, WIP Alerts) fired it with this one: the menu,
    // whose header names the widget, is what was asked for.
    closeOpenHint();
    open(press.key, { x, y }, press.el, 'pointer');
  });
  return {
    onPointerDown: (key, e) => {
      if (!enabled || e.pointerType !== 'touch' || isTypingTarget(e.target)) return;
      pressed.current = { key, el: e.currentTarget };
      hold.onPointerDown(e);
    },
    onContextMenu: (key, e) => {
      if (!enabled || e.defaultPrevented || isTypingTarget(e.target)) return;
      e.preventDefault();
      e.stopPropagation();
      const el = e.currentTarget;
      // A contextmenu with no pointer behind it (the Menu key) has no point of its own.
      const keyboard = e.clientX === 0 && e.clientY === 0;
      open(
        key,
        keyboard ? underneath(el) : { x: e.clientX, y: e.clientY },
        el,
        keyboard ? 'keyboard' : 'pointer',
      );
    },
    onKeyDown: (key, e, opts) => {
      // Something inside with a menu of its own took the key (a Sheet's cell).
      if (!enabled || e.defaultPrevented) return false;
      const enter = !!opts?.enter && e.key === 'Enter' && e.target === e.currentTarget;
      if (!enter && !isMenuKey(e)) return false;
      if (!enter && isTypingTarget(e.target)) return false;
      e.preventDefault();
      e.stopPropagation();
      open(key, underneath(e.currentTarget), e.currentTarget, 'keyboard');
      return true;
    },
  };
}
