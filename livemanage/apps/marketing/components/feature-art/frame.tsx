import type { ReactNode } from 'react';
import { CARD, INK, LINE, PAPER, SOFT } from '@livemanage/ui/scene/kit';

/** The panel at the top of a feature card. Skipped by the browser while it is off screen. */
export function ArtFrame({ children, top = false }: { children: ReactNode; top?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={`mb-5 flex h-40 w-full justify-center overflow-hidden rounded-lg border px-5 [content-visibility:auto] ${top ? 'items-start pt-5' : 'items-center'} ${PAPER} ${LINE}`}
    >
      <div className="w-full max-w-68">{children}</div>
    </div>
  );
}

/** A small white card inside a frame. */
export const Slip = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <div className={`p-3 text-[13px] leading-snug shadow-xs ${CARD} ${className}`}>{children}</div>
);

export const Strong = ({ children }: { children: ReactNode }) => (
  <p className={`font-semibold ${INK}`}>{children}</p>
);
export const Small = ({ children }: { children: ReactNode }) => (
  <p className={`text-xs ${SOFT}`}>{children}</p>
);
