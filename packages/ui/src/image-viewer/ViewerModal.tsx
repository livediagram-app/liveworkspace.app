'use client';

// The modal every full-screen viewer stands in (liveworkspace/docs/specs/006-media/image-viewer.md "Closing",
// "Accessibility"): drawn over whatever is open, a card's panel included. Its panel is the last in the page, so the
// dialog under it ignores its Escape and leaves focus to it (Dialog's isTopDialog, useFocusTrap's topModal), and a press
// inside it never reaches the panel behind (its events stop here). Closing hands focus back to what opened it.
// The image viewer and the file viewer (packages/file-viewer) both draw in it.
import {
  useEffect,
  useLayoutEffect,
  useRef,
  type ReactNode,
  type RefObject,
  type SyntheticEvent,
} from 'react';
import { DialogDismissContext } from '../dialog/dialog-dismiss';
import { DialogInlineContext, DialogPhoneSheetContext } from '../dialog/dialog-slot';
import { Portal } from '../Portal';
import { useBackCloses } from '../useBackCloses';
import { useEscape } from '../useEscape';
import { useFocusTrap } from '../useFocusTrap';

const MODAL = '[aria-modal="true"]';

/** Whether `node` is the modal drawn on top: the last open one in the page. */
export function isTopViewer(node: HTMLElement | null): boolean {
  if (!node) return false;
  const all = node.ownerDocument.querySelectorAll(MODAL);
  return all[all.length - 1] === node;
}

// A press typed into a field keeps its keys.
const typing = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    target.tagName === 'TEXTAREA' ||
    // A slider is a control, not writing: the viewer's keys are for its host to share out (a player's own seek).
    (target instanceof HTMLInputElement && target.type !== 'range'));

/** The viewer's own keys while it is the top layer: `onKey` answers true for one it took. Never one with a modifier,
 *  typed into a field, or already taken. */
export function useViewerKeys(
  root: RefObject<HTMLElement | null>,
  onKey: (e: KeyboardEvent) => boolean,
): void {
  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  useLayoutEffect(() => {
    keys.current = (e) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return;
      if (!isTopViewer(root.current)) return;
      if (onKey(e)) e.preventDefault();
    };
  });
  useEffect(() => {
    const listen = (e: KeyboardEvent) => keys.current(e);
    // In the capture phase: the viewer's own `onKeyDown={stop}` keeps a key pressed inside it from reaching the card
    // beneath, and (React listening at the root) that would also keep it from a bubbling listener on the document.
    document.addEventListener('keydown', listen, true);
    return () => document.removeEventListener('keydown', listen, true);
  }, []);
}

// What stays inside the viewer: its presses and keys never reach the panel that rendered it.
const stop = (e: SyntheticEvent) => e.stopPropagation();

export function ViewerModal({
  root,
  name,
  open = true,
  backCloses,
  onEscape,
  onBack,
  className = '',
  children,
  ...data
}: {
  root: RefObject<HTMLDivElement | null>;
  /** The dialog's name: what it shows. */
  name: string;
  /** False while there is nothing to show: nothing is trapped and no key taken. */
  open?: boolean;
  /** Whether the browser's Back closes it. */
  backCloses: boolean;
  onEscape: () => void;
  onBack: () => void;
  className?: string;
  children: ReactNode;
  'data-image-viewer'?: '';
  'data-file-viewer'?: '';
}) {
  useFocusTrap(root, open, 'container');
  // Capture, and no further: a key pressed inside the viewer never bubbles up to the document (onKeyDown={stop} below),
  // and the card beneath must not take this Escape as its own. A dialog opened over the viewer keeps its own.
  useEscape(onEscape, {
    enabled: open,
    preventDefault: true,
    capture: true,
    stopPropagation: true,
    when: () => isTopViewer(root.current),
  });
  useBackCloses(open && backCloses, onBack);
  return (
    <Portal>
      <ResetDialogContexts>
        <div
          ref={root}
          role="dialog"
          aria-modal="true"
          aria-label={name}
          data-dialog-panel=""
          {...data}
          tabIndex={-1}
          onPointerDown={stop}
          onClick={stop}
          onKeyDown={stop}
          onContextMenu={stop}
          onDragStart={stop}
          onWheel={stop}
          className={`fixed inset-0 z-[var(--z-modal)] animate-fade-in overflow-hidden text-white outline-none motion-reduce:animate-none ${className}`}
        >
          {children}
        </div>
      </ResetDialogContexts>
    </Portal>
  );
}

// A dialog above the viewer in the React tree (a card's panel) hands down how its own controls close it: the viewer's
// Close closes the viewer alone, at once, and is never drawn inline in Tools.
function ResetDialogContexts({ children }: { children: ReactNode }) {
  return (
    <DialogDismissContext value={null}>
      <DialogInlineContext value={false}>
        <DialogPhoneSheetContext value={false}>{children}</DialogPhoneSheetContext>
      </DialogInlineContext>
    </DialogDismissContext>
  );
}
