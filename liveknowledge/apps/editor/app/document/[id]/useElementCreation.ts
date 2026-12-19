import type { Selection } from '@liveworkspace/workbench/lib/selection-store';
import { type Dispatch, type SetStateAction } from 'react';
import {
  acceptsInlineIcon,
  applyShapeVariant,
  withInlineIcon,
  createShape,
  defaultIconAnimation,
  type BoxedElement,
  type Element,
  type LaidOutPage,
  type ShapeKind,
  type Tab,
  type TextPresetId,
  withVariantColours,
} from '@liveknowledge/document';
import { buildDrawnBoxed, chartDropOn, presetTextAt, slideAt } from '@/lib/draw-commit';
import { getSticker, stickerDropSize } from '@liveworkspace/workbench/lib/stickers';
import { getTechIcon, isTechIconId } from '@liveworkspace/workbench/lib/tech-icons';
import { track, titleCaseType } from '@/lib/telemetry';
import type { AddShapeOptions, PendingDraw } from '@/lib/draw-mode';
import { useArrowConnect } from '@/app/document/[id]/useArrowConnect';

type SetState<T> = Dispatch<SetStateAction<T>>;

// Palette element-creation handlers, lifted out of editor-page.tsx. Nearly
// every element arms the combined add gesture (beginDraw, from
// useShapeDrawing) — the canvas then drops it at default size on a tap or
// sizes it on a drag (docs/specs/008-canvas/canvas-and-palette.md "Placement on add").

export function useElementCreation(opts: {
  editsBlocked: boolean;
  // Whether image placement is unavailable (embed chrome — see
  // useEditorImages for why uploads stay off there). Gates addImage only.
  imagesBlocked: boolean;
  activeId: string;
  activeTab: Tab;
  // The single-selected element id, so "add an icon" can drop it INSIDE
  // a selected shape instead of creating a standalone icon element.
  // Read where an add acts on the selection (docs/specs/008-canvas/blueprints/selection-store.md).
  readSelection: () => Selection;
  commitTabs: (updater: (tabs: Tab[]) => Tab[]) => void;
  setSelectedId: SetState<string | null>;
  setEditingId: SetState<string | null>;
  addBoxedAt: <T extends BoxedElement>(
    canvasX: number,
    canvasY: number,
    make: (x: number, y: number) => T,
    opts?: {
      edit?: boolean;
      style?: <E extends BoxedElement>(el: E) => E;
    },
  ) => void;
  beginDraw: (intent: PendingDraw) => void;
  // The armed draw and its cancel: click-to-connect's source rides the arrow intent (useArrowConnect).
  pendingDraw: PendingDraw | null;
  cancelDraw: () => void;
  // Style memory (docs/specs/008-canvas/quick-style-panel.md) for the user-drawn adds made here: a palette
  // drop and a click-to-connect arrow.
  styleNewElement: <T extends Element>(el: T) => T;
  // Pages mode's laid-out pages: a click-to-connect arrow never joins two pages
  // (docs/specs/007-editor/pages-mode.md "Arrows stay on one page"). Null outside it.
  pages?: readonly LaidOutPage[] | null;
}) {
  const {
    editsBlocked,
    imagesBlocked,
    activeId,
    activeTab,
    readSelection,
    commitTabs,
    setSelectedId,
    setEditingId,
    addBoxedAt,
    beginDraw,
    pendingDraw,
    cancelDraw,
    styleNewElement,
    pages,
  } = opts;

  // Telemetry for these arming handlers fires on commit (see
  // useShapeDrawing.commitDraw), once the tap / drag actually lands the
  // element — not here, where the gesture is only queued.
  // `opts` carries a creation-time choice for the kinds that have one: which
  // variant (the Callout card, a Funnel). The palette offers a tile per choice,
  // so it has to survive the draw gesture and land on the element rather than
  // leaving the factory default in place.
  const addShape = (kind: ShapeKind, opts?: AddShapeOptions) => {
    if (editsBlocked) return;
    beginDraw({
      type: 'shape',
      kind,
      ...(opts?.variant ? { variant: opts.variant } : {}),
      ...(opts?.name ? { name: opts.name } : {}),
    });
  };

  // Curated icon glyph. Unlike addShape it drops straight at the
  // viewport centre (no draw-to-size: an icon is a fixed-aspect glyph,
  // not a box you size by dragging) and carries the chosen iconId.
  const addIcon = (iconId: string) => {
    if (editsBlocked) return;
    // A coloured mark (a Brands mark, docs/specs/010-palette/brand-icons.md) is ALWAYS a standalone element, never
    // an inline icon in the selected shape, and lands self-describing: its label seeded with the brand's name.
    if (isTechIconId(iconId)) {
      beginDraw({ type: 'shape', kind: 'icon', iconId, label: getTechIcon(iconId)?.label ?? '' });
      return;
    }
    // If a regular shape is selected, drop the icon INSIDE it (beside the
    // label) rather than spawning a standalone icon element — the same
    // "operate on the current selection" intent the size-inheritance in
    // a drop on the selection already follows. `acceptsInlineIcon` excludes the dedicated
    // 'icon' shape (an icon-on-an-icon is meaningless) AND frames (a frame
    // is a container — an icon dropped with a frame selected becomes a
    // standalone element you place inside it).
    const { selectedId } = readSelection();
    const sel = selectedId ? activeTab.elements.find((e) => e.id === selectedId) : null;
    if (sel && acceptsInlineIcon(sel)) {
      commitTabs((ts) =>
        ts.map((t) =>
          t.id !== activeId
            ? t
            : {
                ...t,
                // Spread the LIVE element, not the render-time `sel`
                // closure — writing `sel` back would clobber any change
                // that landed on this element since the render.
                elements: t.elements.map((e) =>
                  e.id === sel.id ? withInlineIcon(e, iconId, sel.iconPosition ?? 'left') : e,
                ),
              },
        ),
      );
      // Reuse Added/Icon — an icon was placed; `type` stays the kind,
      // never the specific iconId, to keep telemetry free of content.
      track('Element', 'Added', titleCaseType('icon'));
      return;
    }
    // Standalone icon: arm a draw-to-size gesture (tap to drop, drag to
    // size) just like a shape, carrying the glyph id. Telemetry fires on
    // commit (see useShapeDrawing.commitDraw).
    beginDraw({ type: 'shape', kind: 'icon', iconId });
  };

  // Sticker (docs/specs/010-palette/stickers.md). Its own shape kind, so unlike addIcon there is no
  // "fold into the selected shape" branch: a sticker never becomes another
  // element's inline glyph, it lands as a sticker wherever it is dropped.
  // Telemetry fires on commit (see useShapeDrawing.commitDraw).
  const addSticker = (stickerId: string) => {
    if (editsBlocked) return;
    beginDraw({ type: 'shape', kind: 'sticker', stickerId });
  };

  // An empty image placeholder (docs/specs/009-elements/images.md), drawn to size. Lives here rather
  // than in useEditorImages (which owns the picker, the gallery, and the
  // fill/clear mutators) because arming a draw needs `beginDraw`, and that
  // hook runs before useShapeDrawing. The picker opens on commit, once the
  // user has already said where the image goes and how big it is.
  // `imagesBlocked` covers the embed case: uploads authorise by owner, and a
  // partitioned third-party iframe is a throwaway guest (see useEditorImages).
  const addImage = () => {
    if (editsBlocked || imagesBlocked) return;
    beginDraw({ type: 'image' });
  };

  // A Write text style (docs/specs/008-canvas/canvas-and-palette.md "Text styles"); T arms a Paragraph.
  const addText = (preset?: TextPresetId) => {
    if (editsBlocked) return;
    beginDraw(preset ? { type: 'text', preset } : { type: 'text' });
  };
  const addSticky = () => {
    if (editsBlocked) return;
    beginDraw({ type: 'sticky' });
  };

  // Click-to-connect (docs/specs/008-canvas/canvas-and-palette.md) — arm from the selection, complete on the next
  // element click, or abandon. See useArrowConnect.
  const { connectSourceId, cancelConnect, addArrow, connectArrowTo } = useArrowConnect({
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
  });

  // Drag-from-palette drop (docs/specs/008-canvas/canvas-and-palette.md): place the dragged kind centred on the
  // drop point. Shapes / devices use createShape; an icon carries `iconId`,
  // a sticker `stickerId` (docs/specs/010-palette/stickers.md).
  const sizeOf = (r: { width: number; height: number } | null) =>
    r ? { width: r.width, height: r.height } : {};
  const dropPaletteItem = (
    kind: ShapeKind | 'sticky',
    canvasX: number,
    canvasY: number,
    art?: { iconId?: string; stickerId?: string; choice?: string },
  ) => {
    if (editsBlocked) return;
    const iconId = art?.iconId;
    const stickerId = art?.stickerId;
    if (kind === 'sticky') {
      // A dragged sticky lands exactly like a tapped one — the drop point is
      // the only difference — so it goes through the same builder. placeBoxed re-centres and leaves sticky
      // colours alone.
      addBoxedAt(
        canvasX,
        canvasY,
        (x, y) => buildDrawnBoxed({ type: 'sticky' }, x, y, x, y, null, activeTab),
        { edit: true },
      );
      track('Element', 'Added', 'Sticky');
      return;
    }
    if (stickerId) {
      // A dragged sticker lands at its flavour's natural size, square to the
      // canvas, exactly like a tapped one — the drop point is the only
      // difference.
      addBoxedAt(
        canvasX,
        canvasY,
        (x, y) => {
          const el = createShape('sticker', x, y);
          const size = stickerDropSize(getSticker(stickerId), el);
          return { ...el, ...size, stickerId };
        },
        { style: styleNewElement },
      );
      track('Element', 'Added', 'Sticker');
      return;
    }
    addBoxedAt(
      canvasX,
      canvasY,
      (x, y) =>
        iconId
          ? {
              ...createShape('icon', x, y),
              iconId,
              // The four animated glyphs arrive already moving (docs/specs/008-canvas/canvas-and-palette.md),
              // same as the draw path.
              ...(defaultIconAnimation(iconId)
                ? { iconAnimation: defaultIconAnimation(iconId) }
                : {}),
              // A coloured mark lands self-describing on drag too, matching the click path, and unlocked: the
              // mark renders at a fixed size (docs/specs/010-palette/technology-icons.md).
              ...(isTechIconId(iconId)
                ? { label: getTechIcon(iconId)?.label ?? '', aspectLocked: false }
                : {}),
            }
          : {
              // A creation-time variant (the Callout card, a Funnel) applies to its own kind only.
              ...applyShapeVariant(createShape(kind, x, y), art?.choice),
              // A chart dropped on a slide or infographic page is sized for the page, centred on the drop.
              ...sizeOf(chartDropOn(activeTab, kind, canvasX, canvasY)),
            },
      // Shapes and icons open for typing too; takesTypedLabel filters out the
      // kinds whose face isn't text (stickers, charts, ...). A preset's own colour (the Warning badge's
      // rose) is put back after the theme and the remembered style.
      {
        edit: true,
        style: (el) => {
          const styled = styleNewElement(el);
          return (
            styled.type === 'shape' ? withVariantColours(styled, art?.choice) : styled
          ) as typeof el;
        },
      },
    );
    // Line-art icons + shapes use the kind.
    track('Element', 'Added', titleCaseType(iconId ? 'icon' : kind));
  };

  const handleCanvasDoubleClick = (x: number, y: number) => {
    // Same creation gate as every other add path (addShape, addIcon, ...):
    // a locked/loading tab, a view-only session, or a hidden/locked active
    // layer silently no-ops (the layers slice toasts WHY once). Without
    // this, double-click was the one path that bypassed the gate — on a
    // hidden active layer it stamped the text onto an unrendered layer,
    // which read as "double-click does nothing".
    if (editsBlocked) return;
    // A Paragraph, left aligned (docs/specs/008-canvas/canvas-and-palette.md "Text element").
    const el = presetTextAt(x, y, undefined, slideAt(activeTab, x, y));
    commitTabs((ts) =>
      ts.map((t) =>
        t.id === activeId ? { ...t, elements: [...t.elements, el], templateChosen: true } : t,
      ),
    );
    setSelectedId(el.id);
    setEditingId(el.id);
    // Double-clicking empty canvas is a first-class "make a Text element"
    // path, same as the quick-connect "add text" action — count it so it
    // isn't invisible to the Element/Added dashboard (docs/specs/017-telemetry/telemetry.md).
    track('Element', 'Added', 'Text');
  };

  // An element of its default size (or the size given) put at a canvas point at once, as a tap with its tile would:
  // an article page's Insert (docs/specs/007-editor/article-pages.md "The page toolbar") places
  // a table, a chart or an image at the caret, and the writing takes it into a zone.
  const placeIntentAt = (
    intent: Extract<PendingDraw, { type: 'shape' | 'table' | 'image' | 'sticky' | 'video' }>,
    x: number,
    y: number,
    // A size other than the default: a page's live embed spans its column (links-and-embeds.md).
    size?: { width: number; height: number },
  ) => {
    if (editsBlocked) return;
    addBoxedAt(
      x,
      y,
      (px, py) => {
        const el = buildDrawnBoxed(intent, px, py, px, py, null, activeTab);
        return size ? { ...el, ...size } : el;
      },
      { style: styleNewElement },
    );
  };

  return {
    placeIntentAt,
    addShape,
    addIcon,
    addSticker,
    addImage,
    dropPaletteItem,
    addText,
    addSticky,
    addArrow,
    handleCanvasDoubleClick,
    connectSourceId,
    connectArrowTo,
    cancelConnect,
  };
}
