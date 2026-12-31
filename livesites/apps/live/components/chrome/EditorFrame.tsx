'use client';

import { useEffect, type ReactNode } from 'react';
import { useBodyEndAnchor } from '@liveworkspace/workbench/hooks/ui/useBodyEndAnchor';
import { EDITOR_VIEWPORT_ATTR } from '@liveworkspace/workbench/lib/editor-viewport';

/** The editor's box, always the whole window: a site is one tab, so nothing goes beside it
 *  (docs/specs/004-interface-design/site-editor.md "One site, one tab"). */
export function EditorFrame({ children }: { children: ReactNode }) {
  // The editor's root never the body's last element, so an overlay coming and going restyles none of it in Safari
  // (docs/specs/008-canvas/canvas-performance.md "Nothing shown over the page restyles the editor").
  useBodyEndAnchor();
  // Chrome that sizes itself from the window (floating panels, clamped popovers) re-reads once the editor's box is there.
  useEffect(() => {
    window.dispatchEvent(new Event('resize'));
  }, []);
  return (
    <div className="relative h-dvh w-full overflow-hidden">
      {/* The box the editor's chrome sizes itself to (@liveworkspace/workbench/lib/editor-viewport). */}
      <div {...{ [EDITOR_VIEWPORT_ATTR]: 'window' }} className="absolute inset-0 z-[1] h-dvh">
        {children}
      </div>
    </div>
  );
}
