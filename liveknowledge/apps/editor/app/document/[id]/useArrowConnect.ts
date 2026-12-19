import type { Selection } from '@liveworkspace/workbench/lib/selection-store';
import {
  crossesPages,
  isBoxed,
  pageIdOf,
  type ArrowEnds,
  type Element,
  type LaidOutPage,
  type Tab,
} from '@liveknowledge/document';
import { getTheme } from '@/lib/themes';
import { track } from '@/lib/telemetry';
import { debugLog } from '@liveworkspace/workbench/lib/debug-log';
import { buildConnectArrow } from '@/lib/connect-arrow';
import type { PendingDraw } from '@/lib/draw-mode';

// CLICK-TO-CONNECT (docs/specs/008-canvas/canvas-and-palette.md "Adding an arrow"): pick the arrow tool with a
// shape selected and the next shape you tap is joined to it by a pinned arrow; press and drag instead and the
// arrow is drawn, connected to whatever its ends are drawn onto.
//
// The connect source rides the armed arrow intent (`connectFrom`), so the tool is one gesture: the canvas's
// draw intercept takes every press, a drag lands a drawn arrow and a tap lands the connector
// (useShapeDrawing.commitDraw). Before, the armed source sat in its own state beside the draw, and a press
// on the selected shape to drag out of it cancelled the gesture and drew nothing.
//
// The armed id is returned because two surfaces need it: EditorView shows the "click a shape to connect" bar
// while it is set, and an element press that reaches the drag handlers (the draw intercept's fallback) routes
// into connectArrowTo instead of a selection.

export function useArrowConnect({
  editsBlocked,
  activeId,
  activeTab,
  readSelection,
  setSelectedId,
  beginDraw,
  pendingDraw,
  cancelDraw,
  commitTabs,
  styleNewElement,
  pages,
}: {
  editsBlocked: boolean;
  activeId: string;
  activeTab: Tab;
  // Read when an arrow is armed (docs/specs/008-canvas/blueprints/selection-store.md).
  readSelection: () => Selection;
  setSelectedId: (id: string | null) => void;
  beginDraw: (intent: Extract<PendingDraw, { type: 'arrow' }>) => void;
  // The armed draw, whose arrow intent carries the connect source.
  pendingDraw: PendingDraw | null;
  cancelDraw: () => void;
  commitTabs: (fn: (tabs: Tab[]) => Tab[]) => void;
  // Style memory (docs/specs/008-canvas/quick-style-panel.md): the connecting arrow is user-drawn.
  styleNewElement: <T extends Element>(el: T) => T;
  // Pages mode's laid-out pages, null outside it: an element on another page is not joined.
  pages?: readonly LaidOutPage[] | null;
}) {
  const armed = pendingDraw?.type === 'arrow' ? pendingDraw : null;
  const connectSourceId = armed?.connectFrom ?? null;
  const cancelConnect = () => {
    if (connectSourceId !== null) cancelDraw();
  };

  // Arm the arrow tool: from the selected shape when there is one (click-to-connect), else the plain
  // draw-to-place connector. The palette + the A shortcut both route here. `ends`: the Arrow tool's
  // pointer at its end by default, `'none'` for the Line tool. Guarded, because a button can hand its
  // click event in as the first argument.
  const addArrow = (ends?: ArrowEnds) => {
    if (editsBlocked) return;
    const heads: ArrowEnds = typeof ends === 'string' ? ends : 'to';
    const { selectedId } = readSelection();
    const sel = selectedId ? activeTab.elements.find((e) => e.id === selectedId) : null;
    beginDraw({
      type: 'arrow',
      ends: heads,
      ...(sel && isBoxed(sel) ? { connectFrom: sel.id } : {}),
    });
  };

  // Complete the connect gesture from an element press: draw a pinned arrow from the armed source to
  // `toId` (connect-arrow). No-ops if either end isn't a shape or it's the same element. Disarms either way.
  const connectArrowTo = (toId: string) => {
    const fromId = connectSourceId;
    const ends = armed?.ends ?? 'to';
    cancelDraw();
    if (editsBlocked || !fromId || fromId === toId) return;
    const from = activeTab.elements.find((e) => e.id === fromId);
    const to = activeTab.elements.find((e) => e.id === toId);
    if (!from || !to || !isBoxed(from) || !isBoxed(to)) return;
    // Arrows stay on one page (docs/specs/007-editor/pages-mode.md).
    if (pages) {
      const els = activeTab.elements;
      if (crossesPages(pageIdOf(from, els, pages), pageIdOf(to, els, pages))) {
        debugLog('[arrow-connect] skipped: another page', { fromId, toId });
        return;
      }
    }
    const arrow = styleNewElement(buildConnectArrow(from, to, getTheme(activeTab.theme), { ends }));
    commitTabs((ts) =>
      ts.map((t) =>
        t.id === activeId ? { ...t, elements: [...t.elements, arrow], templateChosen: true } : t,
      ),
    );
    setSelectedId(arrow.id);
    track('Element', 'Added', ends === 'none' ? 'Line' : 'Arrow');
  };
  return { connectSourceId, cancelConnect, addArrow, connectArrowTo };
}
