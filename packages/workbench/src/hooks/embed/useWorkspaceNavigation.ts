'use client';

// How a workspace frame moves (each product's docs/specs/013-workspace/blueprints/workbench-embeds.md "The workspace
// frame", WB57, WB58, WB59): it takes every navigation the Explorer and the editor make (the app's interceptor and a
// capture of same-origin link clicks), and moves itself with the History API, which the App Router hears; the
// browser's own back and forward walk the same entries. An Explorer or item href becomes a frame path; the wizard
// becomes a new item in place; anything else opens in a new tab. The frame never loads another page, so its session,
// held in memory only, lives on.
import { useCallback, useLayoutEffect, type RefObject } from 'react';
import { setAppNavigationInterceptor } from '../../lib/app-location';
import { debugLog } from '../../lib/debug-log';
import {
  isNewItemHref,
  type WorkspacePlaceOf,
  type WorkspacePlaces,
} from '../../lib/embed/workspace-place';
import { useLatest } from '../ui/useLatest';

// The history entry of an item the frame opened carries where it was opened from, so Back returns there.
type FrameEntryState = { workbenchFrom?: string };

const currentPath = (win: Window) => `${win.location.pathname}${win.location.search}`;

export function createWorkspaceNavigation<Noun extends string, Request>({
  places: { framePathOfAppHref, isItemPath, itemPlace, workspaceFramePath, workspacePlaceOf },
  createInPlaceOf,
  createItemInPlace,
}: {
  places: WorkspacePlaces<Noun>;
  /** What the wizard's href asks for, from the place shown. */
  createInPlaceOf: (href: string, origin: string, place: WorkspacePlaceOf<Noun>) => Request;
  /** Makes the item and answers its id. */
  createItemInPlace: (ownerId: string, request: Request) => Promise<string>;
}) {
  type Place = WorkspacePlaceOf<Noun>;

  return function useWorkspaceNavigation(opts: {
    rootRef: RefObject<HTMLElement | null>;
    ownerId: string;
    // The place the frame shows now, for a new item's defaults.
    place: Place;
    onCreateFailed: () => void;
    win?: Window;
  }): {
    // Moves the frame to a place.
    go: (place: Place) => void;
    // Back to where the open item was opened from, else Home.
    back: () => void;
  } {
    const { rootRef, ownerId, onCreateFailed } = opts;
    const win = opts.win ?? window;
    const placeRef = useLatest(opts.place);

    const move = useCallback(
      (path: string, replace: boolean) => {
        const from = currentPath(win);
        if (path === from) return;
        const state: FrameEntryState =
          isItemPath(path) && !isItemPath(from) ? { workbenchFrom: from } : {};
        if (replace) win.history.replaceState(state, '', path);
        else win.history.pushState(state, '', path);
      },
      [win],
    );

    const createInPlace = useCallback(
      (href: string) => {
        const request = createInPlaceOf(href, win.location.origin, placeRef.current);
        void createItemInPlace(ownerId, request).then(
          (id) => move(workspaceFramePath(itemPlace(id)), false),
          (err: unknown) => {
            console.warn('[workbench] create-failed', {
              status: (err as { status?: number } | null)?.status ?? null,
            });
            onCreateFailed();
          },
        );
      },
      [ownerId, move, onCreateFailed, win, placeRef],
    );

    // Answers true for every href: the frame holds what it can and sends the rest to a new tab.
    const navigate = useCallback(
      (href: string, replace: boolean): boolean => {
        const origin = win.location.origin;
        if (isNewItemHref(href, origin)) {
          createInPlace(href);
          return true;
        }
        const path = framePathOfAppHref(href, origin);
        if (path !== null) {
          move(path, replace);
          return true;
        }
        debugLog('[workbench] opened outside the frame', { origin: new URL(href, origin).origin });
        win.open(new URL(href, origin).toString(), '_blank', 'noopener');
        return true;
      },
      [createInPlace, move, win],
    );

    // Before any child can navigate: the interceptor first, then the capture of link clicks. A click the person means
    // for a new tab (a modifier, a middle click, a `target`, a download) is left to the browser.
    useLayoutEffect(
      () => setAppNavigationInterceptor((href, { replace }) => navigate(href, replace)),
      [navigate],
    );
    useLayoutEffect(() => {
      const root = rootRef.current;
      if (!root) return;
      const onClick = (event: MouseEvent) => {
        if (event.defaultPrevented || event.button !== 0) return;
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const anchor = (event.target as Element | null)?.closest?.('a[href]');
        if (!(anchor instanceof HTMLAnchorElement)) return;
        if ((anchor.target && anchor.target !== '_self') || anchor.hasAttribute('download')) return;
        if (new URL(anchor.href, win.location.origin).origin !== win.location.origin) return;
        // Prevented here, in the capture phase, so neither the browser nor a Next link loads the page; the
        // anchor's own handlers still run.
        event.preventDefault();
        navigate(anchor.getAttribute('href') ?? anchor.href, false);
      };
      root.addEventListener('click', onClick, true);
      return () => root.removeEventListener('click', onClick, true);
    }, [rootRef, navigate, win]);

    const go = useCallback((place: Place) => move(workspaceFramePath(place), false), [move]);

    const back = useCallback(() => {
      const from = (win.history.state as FrameEntryState | null)?.workbenchFrom;
      if (
        from &&
        workspacePlaceOf(from.split('?')[0]!, new URLSearchParams()).kind === 'explorer'
      ) {
        win.history.back();
        return;
      }
      move(workspaceFramePath({ kind: 'explorer', node: { kind: 'home' } }), false);
    }, [move, win]);

    return { go, back };
  };
}
