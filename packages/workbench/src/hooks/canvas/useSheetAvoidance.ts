'use client';

import { useEffect, type RefObject } from 'react';
import { MIN_FIT_ZOOM, VIEW_MARGIN_TOP, sameView } from '../../lib/editor-viewport-defaults';
import {
  onSheetCover,
  SHEET_CLEARANCE_PX,
  subjectInCanvas,
  viewClearOfSheet,
  type SheetCover,
} from '../../lib/sheet-cover';
import { glideViewport, type ViewPose } from '../../lib/viewport-glide';
import type { ViewportStore } from '../../lib/viewport-store';

// How long a closed sheet waits before the view goes back (ms): long enough for a menu that remounts at once.
const RESTORE_GRACE_MS = 80;

// Keep the element a menu sheet is about in view above the sheet (docs/specs/007-editor/editor-app.md "A menu
// sheet keeps its element in view"). While an element's or a selection's menu is open as a sheet on a phone
// (ContextMenu passes its elements to BottomSheet, which announces itself in lib/sheet-cover.ts), the view glides
// so the element sits between the top chrome and the sheet, again as the sheet grows, and back when it closes,
// unless the person moved the view meanwhile.
export function useSheetAvoidance({
  canvasMainRef,
  viewport,
}: {
  canvasMainRef: RefObject<HTMLElement | null>;
  viewport: ViewportStore;
}): void {
  useEffect(() => {
    // The view before the first move, the view the last move went to, and the element's span in canvas coords,
    // measured once while the view was at rest: a preview playing on it (a Bounce) never walks the view about.
    let moved: { before: ViewPose; after: ViewPose } | null = null;
    let subject: { top: number; bottom: number } | null = null;
    let about: SheetCover['subject'] | null = null;
    let gliding = false;
    let cancel = () => {};
    // The way back, held for a moment: a sheet that closes and opens again at once (a menu retargeted to another
    // element, a remount) carries on from where the view is instead of going back and out again.
    let restore: ReturnType<typeof setTimeout> | null = null;
    const glide = (from: ViewPose, to: ViewPose) => {
      cancel();
      gliding = true;
      cancel = glideViewport(from, to, {
        zoom: viewport.setZoom,
        offset: viewport.setOffset,
        landed: () => {
          gliding = false;
        },
      });
    };
    const forget = () => {
      moved = null;
      subject = null;
      about = null;
    };
    const goBack = () => {
      restore = null;
      const was = moved;
      const now = viewport.get();
      // A glide still on its way out counts as ours: it goes back from wherever it got to.
      const ours = was && (gliding || sameView(now, was.after));
      cancel();
      gliding = false;
      forget();
      if (was && ours) glide(now, was.before);
    };

    const onCover = (cover: SheetCover | null) => {
      if (!cover) {
        if (moved && restore === null) restore = setTimeout(goBack, RESTORE_GRACE_MS);
        return;
      }
      if (restore !== null) {
        clearTimeout(restore);
        restore = null;
      }
      const canvas = canvasMainRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.height <= 0) return;
      const size = { width: rect.width, height: rect.height };
      const now = viewport.get();
      // Moved by hand since the last move: that view is theirs, and the next close leaves it.
      if (moved && !gliding && !sameView(now, moved.after)) forget();
      const base = moved ? moved.after : now;
      if (!subject || about !== cover.subject) {
        // Measured only with the view at rest, where what is drawn matches the store.
        if (gliding) return;
        const box = cover.subject();
        if (!box) return;
        about = cover.subject;
        subject = subjectInCanvas(base, size, {
          top: box.top - rect.top,
          bottom: box.bottom - rect.top,
        });
      }
      const vv = window.visualViewport;
      const seenTop = vv ? vv.offsetTop : 0;
      const room = {
        top: Math.max(0, seenTop - rect.top) + VIEW_MARGIN_TOP,
        bottom: cover.top - rect.top - SHEET_CLEARANCE_PX,
      };
      const next = viewClearOfSheet(base, size, subject, room, MIN_FIT_ZOOM);
      if (!next) return;
      moved = { before: moved ? moved.before : now, after: next };
      glide(now, next);
    };

    const off = onSheetCover(onCover);
    return () => {
      off();
      cancel();
      if (restore !== null) clearTimeout(restore);
    };
  }, [canvasMainRef, viewport]);
}
