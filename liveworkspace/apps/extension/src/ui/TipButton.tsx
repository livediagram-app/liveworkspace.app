// An icon button with its name as a tooltip (extension.md "Accessibility and look": labels on icon buttons). The
// product apps' Tooltip can't come into a content script, and a native title is no hint, so the label shows on
// hover and keyboard focus, drawn beside the button (inside a content script's shadow root too), and nudged back
// inside the window when it would run past an edge (the popup is only as wide as itself).
import { HINT_CARD_SURFACE } from '@liveworkspace/ui/hint-constants';
import { useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';

/** The least a tooltip keeps from the window's edge. */
const EDGE = 6;

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  side?: 'top' | 'bottom' | 'right' | 'bottom-end';
};

const SIDES = {
  top: 'bottom-full left-1/2 mb-1.5 -translate-x-1/2',
  bottom: 'top-full left-1/2 mt-1.5 -translate-x-1/2',
  right: 'left-full top-1/2 ml-2 -translate-y-1/2',
  // Under a button at the right edge, kept inside the edge.
  'bottom-end': 'top-full right-0 mt-1.5',
};

export function TipButton({
  label,
  side = 'top',
  className = '',
  children,
  type = 'button',
  ...rest
}: Props) {
  return (
    <Tip label={label} side={side}>
      <button
        type={type}
        aria-label={label}
        className={`inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white ${className}`}
        {...rest}
      >
        {children}
      </button>
    </Tip>
  );
}

/** The label as a tooltip around any control (a button, a link) that names itself with it. */
export function Tip({
  label,
  side = 'top',
  children,
}: {
  label: string;
  side?: Props['side'];
  children: ReactNode;
}) {
  const tip = useRef<HTMLSpanElement>(null);
  const [nudge, setNudge] = useState(0);
  // Measured as it is about to show: where it would sit unnudged, then shifted in by what overhangs.
  const place = () => {
    const box = tip.current?.getBoundingClientRect();
    if (!box) return;
    const left = box.left - nudge;
    const right = box.right - nudge;
    const width = document.documentElement.clientWidth || window.innerWidth;
    setNudge(left < EDGE ? EDGE - left : right > width - EDGE ? width - EDGE - right : 0);
  };
  return (
    <span className="group/tip relative inline-flex" onPointerEnter={place} onFocus={place}>
      {children}
      <span
        ref={tip}
        aria-hidden="true"
        style={nudge ? { transform: `translateX(${nudge}px)` } : undefined}
        className={`pointer-events-none absolute z-20 px-2.5 py-1.5 text-xs font-medium whitespace-nowrap text-slate-700 opacity-0 transition-opacity delay-0 group-hover/tip:opacity-100 group-hover/tip:delay-300 group-has-[:focus-visible]/tip:opacity-100 dark:text-slate-200 ${HINT_CARD_SURFACE} ${SIDES[side]}`}
      >
        {label}
      </span>
    </span>
  );
}
