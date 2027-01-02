'use client';

// A phone's top row: the logo, whose page this is and what can be done to them, then Share and the account
// (livemanage/docs/specs/007-editor/screens.md "On a phone").
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { MoreMenu } from '../person/Banner';

/** Between the logo's mark and its word. */
const WORD_GAP = 8;

/** Whether the logo's word fits with the whole name beside it. Out of sight the word still has its width, so nothing is
 *  guessed, and showing it takes exactly the room it was given. */
function useWordFits(name: string) {
  const row = useRef<HTMLDivElement>(null);
  const [fits, setFits] = useState(false);
  useLayoutEffect(() => {
    const at = row.current;
    const box = at?.querySelector<HTMLElement>('[data-name-room]');
    const words = box?.firstElementChild;
    const logotype = at?.querySelector<HTMLElement>('[data-logotype]');
    if (!box || !(words instanceof HTMLElement) || !logotype) return;
    const judge = () => {
      const word = logotype.offsetWidth + WORD_GAP;
      const menu = box.lastElementChild;
      const taken = words.scrollWidth + (menu instanceof HTMLElement ? menu.offsetWidth : 0);
      setFits((shown) => box.clientWidth + (shown ? word : 0) >= taken + word);
    };
    judge();
    if (typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(judge);
    for (const el of [box, words, logotype]) watch.observe(el);
    return () => watch.disconnect();
  }, [name]);
  return [row, fits] as const;
}

export function PhoneHeader({
  name,
  logo,
  actions,
}: {
  name: string;
  /** Given its word's classes. */
  logo: (wordmarkClassName: string) => ReactNode;
  actions: ReactNode;
}) {
  const [row, fits] = useWordFits(name);
  return (
    <div
      ref={row}
      data-region="header"
      // Above the page, whose banner has a layer of its own, for the account's menu.
      className="relative z-30 flex h-14 shrink-0 items-center border-b border-edge bg-card px-1"
    >
      {logo(fits ? '' : 'invisible absolute!')}
      <div data-name-room="" className="flex min-w-0 flex-1 items-center">
        <span className="min-w-0 truncate pl-1 text-base font-medium text-ink">{name}</span>
        <MoreMenu />
      </div>
      {actions}
    </div>
  );
}
