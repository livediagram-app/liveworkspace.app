'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';

/** Whether the page has begun to pass under a banner that stays at its top, once it has scrolled `from` of its own. */
export function useLifted(from = 0): [RefObject<HTMLElement | null>, boolean] {
  const banner = useRef<HTMLElement>(null);
  const [lifted, setLifted] = useState(false);
  useEffect(() => {
    const page = banner.current?.closest('main');
    if (!page) return;
    const note = () => setLifted(page.scrollTop > from + 2);
    note();
    page.addEventListener('scroll', note, { passive: true });
    return () => page.removeEventListener('scroll', note);
  }, [from]);
  return [banner, lifted];
}
