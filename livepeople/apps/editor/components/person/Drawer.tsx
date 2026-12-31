'use client';

// A panel over the right of the page; the whole screen on a phone.
import { Portal, useBackCloses, useEscape, useFocusTrap } from '@liveworkspace/ui';
import { useId, useRef, type ReactNode } from 'react';
import { firstName, usePersonPage } from './context';
import { useMood } from './Banner';
import { Portrait } from './bits';
import * as Icon from './icons';
import { MoodRibbon } from './MoodRibbon';

export function Drawer({
  title,
  onClose,
  foot,
  children,
}: {
  title: string;
  onClose: () => void;
  foot?: ReactNode;
  children: ReactNode;
}) {
  const { person } = usePersonPage();
  const points = useMood();
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useFocusTrap(panel, true, 'container');
  useEscape(onClose);
  useBackCloses(true, onClose);
  const { colour, backdrop } = person.details.style;
  return (
    <Portal>
      <div
        data-person-colour={colour}
        className="fixed inset-0 z-50 flex justify-end bg-[rgb(8_18_38/0.45)]"
        onPointerDown={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div
          ref={panel}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          tabIndex={-1}
          className="person-drawer flex h-full w-full max-w-[1040px] flex-col bg-page text-ink shadow-[-20px_0_60px_rgb(8_18_38/0.35)] outline-none sm:w-[calc(100%-40px)]"
        >
          <header className="relative flex h-20 shrink-0 items-center gap-3.5 overflow-hidden px-7 max-sm:h-[61px] max-sm:border-b max-sm:border-edge max-sm:bg-card max-sm:px-4">
            <span aria-hidden className="person-banner absolute inset-0 max-sm:hidden" />
            <div
              aria-hidden
              className="absolute inset-y-0 right-0 w-3/5 opacity-70 [mask-image:linear-gradient(90deg,transparent,#000_35%)] max-sm:hidden"
            >
              <MoodRibbon points={points} />
            </div>
            <span className="relative max-sm:hidden">
              <Portrait id={person.id} size={50} ring={3} />
            </span>
            <span className="sm:hidden">
              <Portrait id={person.id} size={36} ring={0} />
            </span>
            <h2
              id={titleId}
              className="relative min-w-0 flex-1 truncate text-[22px] font-bold tracking-tight text-white max-sm:text-[17px] max-sm:text-ink"
            >
              {title.replace('{name}', firstName(person.name))}
            </h2>
            <button
              type="button"
              aria-label="Close"
              title="Close"
              onClick={onClose}
              className="relative flex size-11 cursor-pointer items-center justify-center rounded-xl text-white hover:bg-[rgb(6_16_36/0.6)] focus-visible:outline-2 focus-visible:outline-current max-sm:-mr-2 max-sm:text-muted max-sm:hover:bg-inner sm:bg-[rgb(6_16_36/0.38)]"
            >
              <Icon.Close />
            </button>
          </header>
          <div
            data-person-backdrop={backdrop}
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-7 py-5 max-sm:px-4 max-sm:py-4"
          >
            {children}
          </div>
          {foot ? (
            <footer className="flex shrink-0 flex-wrap items-center gap-2.5 border-t border-edge bg-card px-7 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] max-sm:px-4">
              {foot}
            </footer>
          ) : null}
        </div>
      </div>
    </Portal>
  );
}
