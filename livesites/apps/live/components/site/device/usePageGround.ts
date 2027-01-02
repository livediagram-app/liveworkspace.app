'use client';
// The ground at the top of the page on the canvas, for the device's strip (docs/specs/004-interface-design/
// device-preview.md "The strip under the camera"). Measured after the frame has drawn (it is the earlier sibling), when
// what it draws changes, never on a scroll.
import { useLayoutEffect, useState } from 'react';
import { frameOf } from '../frame-geometry';
import { pageGround } from '../page-ground';
import { useSiteEditor } from '../site-editor-store';
import { useSite } from '../useSite';
import { useHold } from './hold-store';

/** Null while there is nothing to read, or with no `strip` to fill. */
export function usePageGround(strip: number): string | null {
  const { site } = useSite();
  const compare = useSiteEditor((s) => s.compare);
  const scheme = useSiteEditor((s) => s.scheme);
  const frame = useSiteEditor((s) => s.frame);
  const breakpoint = useSiteEditor((s) => s.breakpoint);
  const pageId = useSiteEditor((s) => s.pageId) ?? site?.pages[0]?.id ?? null;
  const { pageHeight } = useHold();
  const [ground, setGround] = useState<string | null>(null);
  useLayoutEffect(() => {
    const measure = () => {
      const page =
        strip && pageId ? frameOf(pageId, breakpoint)?.root.querySelector('.ls-site') : null;
      setGround(page ? pageGround(page) : null);
    };
    measure();
  }, [strip, site, compare, scheme, frame, breakpoint, pageId, pageHeight]);
  return ground;
}
