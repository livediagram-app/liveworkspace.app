'use client';

// A phone's action bar: one solid bar the width of the page, standing on the foot while the page scrolls behind it, or
// one small button at its right-hand end (livemanage/docs/specs/004-interface-design/person-page.md "The Action Bar on a Phone").
import { safeInlinePadding } from '@liveworkspace/ui';
import {
  useLocalStorageValue,
  writeLocalStorageValue,
} from '@liveworkspace/workbench/hooks/ui/useLocalStorageValue';
import {
  useId,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from 'react';
import * as Icon from './icons';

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

/** One choice for every person and every bar, kept on this device. */
const KEY = 'livemanage:v1:action-bar';

const FOCUS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-own-ink';

export function PhoneBar({
  small,
  className = '',
  children,
}: {
  /** The button it folds down to: what it holds, in an icon and a word, and how wide that comes to in pixels. */
  small: { icon: ReactNode; word: string; width: number };
  className?: string;
  children: ReactNode;
}) {
  const typing = useSyncExternalStore(subscribe, keyboardUp, () => false);
  const folded = useLocalStorageValue(KEY) === 'small';
  const id = useId();
  const fold = useRef<HTMLButtonElement>(null);
  const unfold = useRef<HTMLButtonElement>(null);
  // The button pressed is gone, so the one in its place takes the focus. Another tab's choice moves nothing here.
  const pressed = useRef(false);
  useLayoutEffect(() => {
    if (!pressed.current) return;
    pressed.current = false;
    (folded ? unfold : fold).current?.focus({ preventScroll: true });
  }, [folded]);
  const turn = (to: 'small' | 'whole') => {
    pressed.current = true;
    writeLocalStorageValue(KEY, to);
  };
  return (
    <div
      data-phone-bar={folded ? 'small' : 'whole'}
      style={{ '--small-width': `${small.width}px` } as CSSProperties}
      className={`pointer-events-none sticky bottom-0 z-20 shrink-0 ${typing ? 'invisible' : ''} ${className}`}
    >
      <div
        id={id}
        inert={folded}
        // Its one-pixel shadow is its own colour: a page that ends on half a pixel leaves no hairline above the foot.
        style={safeInlinePadding('1rem')}
        className="phone-bar-whole pointer-events-auto flex gap-2 border-t border-edge bg-card py-2 shadow-[0_1px_0_var(--card)] max-[374px]:gap-1.5 max-[374px]:!px-2"
      >
        <button
          ref={fold}
          type="button"
          aria-label="Collapse Actions"
          aria-expanded
          aria-controls={id}
          onClick={() => turn('small')}
          className={`flex h-12 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-edge bg-inner text-body transition-[filter] active:brightness-90 dark:active:brightness-125 ${FOCUS}`}
        >
          <Icon.Smaller />
        </button>
        {children}
      </div>
      <button
        ref={unfold}
        type="button"
        inert={!folded}
        aria-label={`${small.word}, Expand Actions`}
        aria-expanded={false}
        aria-controls={id}
        onClick={() => turn('whole')}
        className={`phone-bar-small pointer-events-auto absolute bottom-2 flex h-12 cursor-pointer items-center justify-center gap-2 rounded-xl bg-own-fill text-[15px] font-semibold text-own-on active:brightness-90 ${FOCUS}`}
      >
        {small.icon}
        {small.word}
      </button>
    </div>
  );
}
