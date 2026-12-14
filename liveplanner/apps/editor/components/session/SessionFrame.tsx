'use client';

// Every Session tab's page frame (docs/specs/026-plan/session-tabs.md "The page"): drawn over the canvas area as a
// Dashboard's is (CanvasCover), the sidebar on the left (on a phone a fold-down queue under the header) and the card
// side on the right. Each kind's page (SessionPage's queue kinds, Stand-up's StandupPage) fills it.
import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import type { SessionKindId } from '@liveplanner/items';
import type { Tab } from '@liveplanner/project';
import { CANVAS_ROOT_SELECTOR } from '@liveworkspace/workbench/lib/canvas-selectors';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { CanvasCover } from '@/components/plan/CanvasCover';
import { DashboardMenuName } from '@/components/plan/dashboard/DashboardMenuName';
import { useCanvasLayerInsets } from '@/hooks/ui/useCanvasLayerInsets';
import { TOP_ROW_SELECTOR } from '@/lib/canvas-layer-insets';

// The menu's cards (lib/canvas-layer-insets TOP_ROW_SELECTOR) and the cover's padding round the page (CanvasCover's
// sm:p-3).
const MENU_SELECTOR = TOP_ROW_SELECTOR;
const COVER_PAD_PX = 12;

export function SessionFrame({
  tab,
  sessionKind,
  kindLabel,
  onRename,
  header,
  sidebar,
  detail,
  after,
}: {
  tab: Tab;
  sessionKind: SessionKindId;
  kindLabel: string;
  onRename?: ((name: string) => void) | undefined;
  header: ReactNode;
  // The queue, given how to fold a phone's queue away again (once a card is opened from it).
  sidebar: (fold: () => void) => ReactNode;
  // The card side: the card and its action bar, or Session Complete.
  detail: ReactNode;
  // Drawn outside the cover (Session Settings).
  after?: ReactNode;
}) {
  const [canvas, setCanvas] = useState<HTMLElement | null>(null);
  const mark = useCallback((node: HTMLElement | null) => {
    if (node) setCanvas(document.querySelector<HTMLElement>(CANVAS_ROOT_SELECTOR));
  }, []);
  const layout = useCanvasLayerInsets(canvas, false);
  const phone = useIsMobileViewport();
  const [queueOpen, setQueueOpen] = useState(false);
  const queue = sidebar(() => setQueueOpen(false));
  // On a desktop the page starts at the canvas's top (session-tabs.md "It starts at the top"): the menu's cards float
  // over the sidebar's head and the corner card at the end of the card's header row. Not under a banner, nor when the
  // menu's cards reach past the sidebar (a long name), which would cover the card's type and number.
  const aside = useRef<HTMLElement>(null);
  const [menuFits, setMenuFits] = useState(true);
  useLayoutEffect(() => {
    const menuEl = document.querySelector<HTMLElement>(MENU_SELECTOR);
    const measure = () => {
      const menu = menuEl?.getBoundingClientRect();
      const side = aside.current?.getBoundingClientRect();
      setMenuFits(!menu || !side || menu.right <= side.right);
    };
    measure();
    // Again as the menu's cards change width (the session renamed), which moves no inset.
    if (!menuEl || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(menuEl);
    return () => observer.disconnect();
    // Again once the page is drawn in the canvas (the sidebar there to measure), and as the chrome moves.
  }, [layout, canvas]);
  const top = layout.insets.top;
  const atTop = !phone && !layout.banner && menuFits && top > 0;
  const pageLayout = atTop ? { ...layout, insets: { ...layout.insets, top: 0 } } : layout;
  return (
    <>
      <span hidden ref={mark} />
      <DashboardMenuName tab={tab} kindLabel={kindLabel} onRename={onRename} />
      {canvas
        ? createPortal(
            <CanvasCover layout={pageLayout} marker={{ 'data-session-page': '' }} enter opaque>
              <div
                role="region"
                aria-label={`${tab.name} session`}
                // The page runs to the window's foot with the action bar there (the cluster lifts above it, SessionFoot);
                // on a phone, where the cluster is a full-width row, the bottom padding clears it and the home
                // indicator's safe area.
                className="flex h-full min-h-0 bg-white max-sm:flex-col max-sm:pb-[calc(4.5rem+env(safe-area-inset-bottom))] dark:bg-slate-950"
                data-session-kind={sessionKind}
              >
                {phone ? (
                  // The queue folds down over the card, never squeezing it (a long queue scrolls in its own sheet).
                  <div className="relative z-20 flex shrink-0 flex-col border-b border-slate-200 dark:border-slate-800">
                    {header}
                    <button
                      type="button"
                      aria-expanded={queueOpen}
                      onClick={() => setQueueOpen((o) => !o)}
                      className="mx-4 mb-3 flex h-9 cursor-pointer items-center justify-between rounded-lg border border-slate-200 px-3 text-[13px] font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200"
                    >
                      Queue
                      <span className="text-slate-500">{queueOpen ? 'Hide' : 'Show'}</span>
                    </button>
                    {queueOpen ? (
                      <div
                        className="absolute inset-x-0 top-full flex max-h-[60vh] min-h-0 flex-col border-b border-slate-200 bg-white pt-2 shadow-lg dark:border-slate-800 dark:bg-slate-950"
                        data-session-queue-sheet=""
                      >
                        {queue}
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <aside
                    ref={aside}
                    aria-label={`${kindLabel} queue`}
                    // Its head starts where it did, below the menu's cards, which float over the ground above it.
                    style={atTop ? { paddingTop: top - COVER_PAD_PX } : undefined}
                    className="flex w-80 shrink-0 flex-col border-r border-slate-200 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-900/40"
                  >
                    {header}
                    {queue}
                  </aside>
                )}
                <section
                  aria-label="Card"
                  // On a phone held sideways the card's ⋯ stops short of the bars handle (editor-app.md "The bars
                  // handle").
                  className="relative flex min-h-0 min-w-0 flex-1 flex-col landscape-phone:[--item-head-end:3.5rem]"
                  // The card's header row ends 12 px before the corner card, which sits at its right end.
                  style={
                    atTop
                      ? ({
                          '--item-head-end': 'calc(var(--corner-card-span, 0px) + 12px)',
                        } as CSSProperties)
                      : undefined
                  }
                >
                  {detail}
                </section>
              </div>
            </CanvasCover>,
            canvas,
          )
        : null}
      {after}
    </>
  );
}
