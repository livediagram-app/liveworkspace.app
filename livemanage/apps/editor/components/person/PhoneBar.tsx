'use client';

// A phone's action bar: one solid bar the width of the page, standing on the foot while the page scrolls behind it
// (livemanage/docs/specs/007-editor/screens.md "On a phone").
import { safeInlinePadding } from '@liveworkspace/ui';
import { useSyncExternalStore, type ReactNode } from 'react';

/** Safari's own toolbar takes less than this when it comes back; no keyboard does. */
const KEYBOARD_MIN = 120;

function subscribe(note: () => void) {
  const view = window.visualViewport;
  view?.addEventListener('resize', note);
  return () => view?.removeEventListener('resize', note);
}
/** The keyboard takes from what is seen, not from the window. So does a pinch, which is no reason to hide anything. */
function keyboardUp() {
  const view = window.visualViewport;
  if (!view || view.scale > 1.01) return false;
  return (document.documentElement.clientHeight || window.innerHeight) - view.height > KEYBOARD_MIN;
}

export function PhoneBar({
  className = '',
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  const typing = useSyncExternalStore(subscribe, keyboardUp, () => false);
  return (
    <div
      data-phone-bar=""
      // Its one-pixel shadow is its own colour: a page that ends on half a pixel leaves no hairline above the foot.
      style={safeInlinePadding('1rem')}
      className={`sticky bottom-0 z-20 flex shrink-0 gap-2 border-t border-edge bg-card py-2 shadow-[0_1px_0_var(--card)] ${typing ? 'invisible' : ''} ${className}`}
    >
      {children}
    </div>
  );
}
