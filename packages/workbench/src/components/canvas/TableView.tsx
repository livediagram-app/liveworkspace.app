import { useEffect, useRef, useState, type ComponentType, type CSSProperties } from 'react';
import type { Dispatch, PointerEvent as ReactPointerEvent, RefObject, SetStateAction } from 'react';
import type { CanvasSurface } from '@liveworkspace/element-model/colour-math';
import type { TableElement } from '@liveworkspace/element-model/element';
import { tableTrackSizes } from '@liveworkspace/element-model/svg-render-table';
import type { CellStyleOf } from '@liveworkspace/element-model/table';
import { tableHeaderColours } from '@liveworkspace/element-model/table-header-colours';
import { PADDING_PX } from '@liveworkspace/model-core/basics';
import { BORDER_STROKE_PX } from '@liveworkspace/model-core/border-style';
import { plural } from '@liveworkspace/model-core/plural';
import { tableCellFontPx } from '@liveworkspace/model-core/table-cell-font';
import { useOpenTableCell } from '../../hooks/canvas/useOpenTableCell';
import { useIsMobileViewport } from '../../hooks/ui/useIsMobileViewport';
import { nearestCssBorderStyle } from './border-css';
import { useCanvasZoom } from './CanvasZoomContext';
import { TableAxisMenuPortal, TableAxisTriggers, TableResizeDividers } from './TableAxisControls';
import type { EditableTable } from './table-cells';
import { useTableAxisResize } from './useTableAxisResize';
import { useTableCellInput } from './useTableCellInput';
import { useTableCellSelection } from './useTableCellSelection';
import { useTableEditing } from './useTableEditing';
import type { useTableStructure } from './useTableStructure';
import type { TextAnimView } from './useTextAnimation';

type Cell = { r: number; c: number };

/** A table a grid can be drawn and edited from: every product's own TableElement. */
export type ViewedTable = EditableTable & TableElement;

/** What a table's edits write, in one commit. */
export type TableViewPatch<T extends ViewedTable> = Partial<
  Pick<T, 'cells' | 'colWidths' | 'rowHeights' | 'cellStyles'>
> & { highlightColumn?: number };

// Everything one cell needs from TableView's scope, bundled once per
// table render so the per-cell call site stays `<CellView r c text
// ctx />`. Style tokens are the table-wide resolutions; handlers are
// the parent's selection / menu / edit machinery.
export type TableCellCtx<T extends ViewedTable, L> = {
  element: T;
  // The Table set's cascade reads each cell's row and column (docs/specs/028-animation/element-animations.md).
  animated: boolean;
  // The cells' Text animation, and where each cell's units start in the table-wide count.
  textAnim?: TextAnimView;
  textStarts?: number[][];
  rows: number;
  cols: number;
  // Words only, never rows or columns (a Participant).
  cellsOnly: boolean;
  showControls: boolean;
  selectedCell: { r: number; c: number } | null;
  // Live hover-preview from the cell menu's colour rows, applied over the
  // selected cells' own styles and never committed.
  previewStyle?: Partial<CellStyleOf<T>> | null;
  extraCells: Set<string>;
  editing: { r: number; c: number } | null;
  editorRef: RefObject<HTMLDivElement | null>;
  cellPad: number;
  gridBorder: string | undefined;
  headerFill: string;
  headerTextColor: string | undefined;
  alignItems: string;
  alignX: 'left' | 'center' | 'right';
  fontPx: number;
  rowH: number;
  stroke: string;
  tabSummaries: { id: string; name: string }[];
  onFollowLink?: (link: L) => void;
  beginEdit: (r: number, c: number) => void;
  setSelectedCell: (v: { r: number; c: number } | null) => void;
  setExtraCells: (v: Set<string> | ((prev: Set<string>) => Set<string>)) => void;
  setCellMenuPos: (v: { x: number; y: number } | null) => void;
  menuPositionFor: (cells: { r: number; c: number }[]) => { x: number; y: number };
  selectionCells: () => { r: number; c: number }[];
  pressedCellRef: { current: { r: number; c: number } | null };
  cellLongPress: { onPointerDown: (e: ReactPointerEvent) => void };
  cancelHoverClear: () => void;
  setHoveredCol: (c: number | null) => void;
  setHoveredRow: (r: number | null) => void;
  commitCell: (r: number, c: number, text: string) => void;
  commitAndAppendRow: (r: number, c: number, text: string) => void;
  moveTo: (fromR: number, fromC: number, toR: number, toC: number) => void;
  caretInfo: () => {
    collapsed: boolean;
    atStart: boolean;
    atEnd: boolean;
    firstLine: boolean;
    lastLine: boolean;
  };
  setEditing: (v: { r: number; c: number } | null) => void;
  onCommitTable: (id: string, patch: TableViewPatch<T>) => void;
};

/** The props every editor's TableView takes: its own table, link and patch. */
export type TableViewProps<T extends ViewedTable, L> = {
  element: T;
  isSelected: boolean;
  readOnly: boolean;
  // A Participant (docs/specs/013-workspace/share-roles.md): its cells' words may be written, never its rows,
  // columns or styles, so the structure controls and the cell menu stay away.
  cellsOnly?: boolean;
  // This item's tabs (id + name), so a linked cell's hover card can
  // name the tab/element it points at (docs/specs/008-canvas/canvas-and-palette.md).
  tabSummaries: { id: string; name: string }[];
  // Resolved CSS font-family for the table's text (docs/specs/004-interface-design/fonts.md). Set on the
  // grid root so every cell + the cell editor inherit it.
  fontFamily?: string;
  // One combined commit for every table field. Structural ops touch
  // `cells` plus the parallel colWidths / rowHeights / cellStyles arrays;
  // committing them together (not as separate commits off a stale base)
  // keeps the side arrays aligned and avoids clobbering.
  onCommitTable: (id: string, patch: TableViewPatch<T>) => void;
  // Open the shared link picker for a cell (docs/specs/008-canvas/canvas-and-palette.md). Undefined for
  // read-only viewers (no editing).
  onLinkCell?: (tableId: string, r: number, c: number) => void;
  // Follow a cell's link when its badge is clicked (tab / item / url).
  onFollowLink?: (link: L) => void;
};

/** What a table's highlighted column changes: the cells' own share of it, whether the grid keeps its frame, and the
 *  frame drawn round the column. */
export type TableColumnLook<X> = {
  cells: X;
  framed: boolean;
  columnFrame: { column: number; colour: string } | null;
};

export type TableViewConfig<T extends ViewedTable, L, X extends object> = {
  /** The editor's own cell. */
  CellView: ComponentType<{ r: number; c: number; text: string; ctx: TableCellCtx<T, L> & X }>;
  /** The editor's own menu over the selected cells. */
  CellMenu: ComponentType<{
    element: T;
    cells: Cell[];
    anchor: Cell;
    position: { x: number; y: number };
    onClose: () => void;
    applyStyle: (patch: Partial<CellStyleOf<T>>) => void;
    onPreviewStyle: (patch: Partial<CellStyleOf<T>> | null) => void;
    onClear: () => void;
    onSetText: (text: string) => void;
    onLinkCell?: (tableId: string, r: number, c: number) => void;
    textColor: string;
  }>;
  /** The paper the table sits on: its page's, where the editor has pages of their own colour. */
  useSurface: (elementId: string) => CanvasSurface;
  /** The colours of a table that carries none, on that paper. */
  defaultStrokeColor: (element: T, surface: CanvasSurface) => string;
  defaultTextColor: (element: T, surface: CanvasSurface) => string;
  /** A clipboard that is the canvas's, not a cell's. */
  isCanvasPaste: (text: string, data: DataTransfer | null) => boolean;
  /** The rows' and columns' commands. */
  useStructure: (deps: {
    element: T;
    onCommitTable: (id: string, patch: TableViewPatch<T>) => void;
    setMenu: Dispatch<SetStateAction<AxisMenu | null>>;
  }) => Omit<ReturnType<typeof useTableStructure>, 'applyCellStyle'> & {
    /** The Highlight Column item, where the editor's tables have one. */
    toggleHighlight?: (index: number) => void;
  };
  /** The Table and Text animations; useStillTable where a table has none. */
  useAnimation: (element: T, textColor: string, isEditing: boolean) => TableAnimation;
  /** The highlighted column's look; plainColumns where a table has none. */
  columnLook: (
    element: T,
    at: { cols: number; stroke: string; surface: CanvasSurface },
  ) => TableColumnLook<X>;
  /** False where the editor's Marker pass does not read the hover mark (TableAxisTriggers). */
  faceHover?: boolean;
};

type AxisMenu = {
  axis: 'col' | 'row';
  index: number;
  x: number;
  y: number;
  trigger?: HTMLElement | null;
};

export type TableAnimation = {
  gridClass: string | undefined;
  gridStyle: CSSProperties | undefined;
  textAnim: TextAnimView | undefined;
  textStarts: number[][] | undefined;
};

const STILL: TableAnimation = {
  gridClass: undefined,
  gridStyle: undefined,
  textAnim: undefined,
  textStarts: undefined,
};
/** A table that never animates. */
export const useStillTable = (): TableAnimation => STILL;

const PLAIN: TableColumnLook<object> = { cells: {}, framed: true, columnFrame: null };
/** A table with no highlighted column. */
export const plainColumns = (): TableColumnLook<object> => PLAIN;

// Build a CSS grid-template track list: an explicit `Npx` for each pinned
// size, `minmax(0, 1fr)` for the rest, so unpinned tracks share the
// remaining space evenly. A missing or short `sizes` array leaves every
// unspecified track flexible. Used for both the column and row templates.
export function gridTrackTemplate(count: number, sizes?: (number | null)[]): string {
  return Array.from({ length: count }, (_, i) => {
    const s = sizes?.[i];
    return s != null ? `${s}px` : 'minmax(0, 1fr)';
  }).join(' ');
}

/** The table, made once per editor at module scope. */
export function createTableView<T extends ViewedTable, L, X extends object = object>({
  CellView,
  CellMenu,
  useSurface,
  defaultStrokeColor,
  defaultTextColor,
  isCanvasPaste,
  useStructure,
  useAnimation,
  columnLook,
  faceHover,
}: TableViewConfig<T, L, X>) {
  // Renders a TableElement as an editable grid filling the element box.
  // Double-click a cell to edit; per-column / per-row insert + delete live
  // in tap-to-open menus on the top / left edge. Columns can be given an
  // explicit width by dragging the divider on their right edge; columns
  // without an override share the remaining space as 1fr tracks. Cell
  // padding follows the element's padding preset. Local UI state only;
  // content + structure persist via onCommitTable (one combined patch).
  function TableView({
    element,
    isSelected,
    readOnly,
    cellsOnly = false,
    tabSummaries,
    onCommitTable,
    onLinkCell,
    onFollowLink,
    fontFamily,
  }: TableViewProps<T, L>) {
    const zoom = useCanvasZoom();
    // The paper under the grid, for the rules and text a table doesn't colour
    // itself (each product's 007-editor spec, "Light and dark").
    const surface = useSurface(element.id);
    const rows = element.cells.length;
    const cols = element.cells[0]?.length ?? 0;
    // Counter-scale factor so floating chrome stays a fixed on-screen size
    // under canvas zoom (applied with a transform-origin anchored to the edge
    // each control hangs from).
    const invScale = 1 / zoom;
    const [editing, setEditing] = useState<{ r: number; c: number } | null>(null);
    // Column / row ⋯ menu: axis + index plus the trigger's screen anchor,
    // the menu portals to document.body (fixed positioning) so nothing inside
    // the canvas stacking context can paint over it.
    const [menu, setMenu] = useState<{
      axis: 'col' | 'row';
      index: number;
      x: number;
      y: number;
      trigger?: HTMLElement | null;
    } | null>(null);
    // On desktop the column / row ⋯ trigger only shows while hovering
    // that column / row; on touch (no hover) they stay visible.
    const [hoveredCol, setHoveredCol] = useState<number | null>(null);
    const [hoveredRow, setHoveredRow] = useState<number | null>(null);
    const isMobile = useIsMobileViewport();
    const editorRef = useRef<HTMLDivElement>(null);
    const initialTextRef = useRef('');
    const typeToEditRef = useRef(false);
    const gridRef = useRef<HTMLDivElement>(null);
    const showControls = isSelected && !readOnly && !cellsOnly && !element.locked;
    // Multi-cell selection + the per-cell context menu (docs/specs/008-canvas/canvas-and-palette.md), anchor,
    // shift-click extras, menu position, long-press opener, and the
    // whole-selection style / clear commits, live in useTableCellSelection.
    const {
      selectedCell,
      setSelectedCell,
      extraCells,
      setExtraCells,
      cellMenuPos,
      setCellMenuPos,
      menuPositionFor,
      selectionCells,
      pressedCellRef,
      cellLongPress,
      applyStyleToSelection,
      clearSelectionCells,
      setSelectionText,
    } = useTableCellSelection({
      element,
      rows,
      cols,
      gridRef,
      editing,
      isSelected,
      disabled: readOnly || cellsOnly || element.locked === true,
      onCommitTable,
    });
    // Hover-preview for the cell menu's colour rows: a patch shown over the
    // selected cells until the pointer leaves. Never committed, so a sweep
    // across a palette costs no undo entries (docs/specs/008-canvas/canvas-and-palette.md Colours).
    const [cellPreview, setCellPreview] = useState<Partial<CellStyleOf<T>> | null>(null);
    const {
      resizeWidths,
      resizeHeights,
      armedResize,
      armResizeEnter,
      armResizeLeave,
      startColResize,
      startRowResize,
    } = useTableAxisResize({
      element,
      rows,
      cols,
      gridRef,
      enabled: showControls,
      onCommitTable,
    });
    // The column / row triggers sit OUTSIDE the table edges, so travelling
    // from a cell to a trigger crosses a gap where the grid's mouse-leave
    // fires. Clearing the hover after a short grace (cancelled when the
    // trigger is reached) keeps the trigger mounted for the crossing.
    const hoverClearRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const cancelHoverClear = () => {
      if (hoverClearRef.current) clearTimeout(hoverClearRef.current);
      hoverClearRef.current = null;
    };
    const scheduleHoverClear = () => {
      cancelHoverClear();
      hoverClearRef.current = setTimeout(() => {
        setHoveredCol(null);
        setHoveredRow(null);
      }, 250);
    };
    useEffect(() => cancelHoverClear, []);

    // A stale edit target can point past the grid after a row/column
    // delete; the selection clamps live in useTableCellSelection.
    if (editing && (editing.r >= rows || editing.c >= cols)) setEditing(null);
    // Deselecting the table closes its column / row menu.
    if (!isSelected && menu) setMenu(null);

    // Close the column / row menus on a click anywhere that isn't a table
    // control (the triggers + menus carry data-table-ui). The cell context
    // menu manages its own outside-close (the shared ContextMenu does).
    useEffect(() => {
      if (!menu) return;
      const onDown = (e: PointerEvent) => {
        const t = e.target as Element | null;
        if (t && t.closest('[data-table-ui]')) return;
        setMenu(null);
      };
      document.addEventListener('pointerdown', onDown);
      return () => document.removeEventListener('pointerdown', onDown);
    }, [menu]);

    useEffect(() => {
      if (!editing) return;
      const el = editorRef.current;
      if (!el) return;
      el.textContent = initialTextRef.current;
      el.focus();
      const range = document.createRange();
      range.selectNodeContents(el);
      // Type-to-edit seeds the first char and puts the caret at the end;
      // a normal edit selects all so the first keystroke replaces.
      if (typeToEditRef.current) range.collapse(false);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
      typeToEditRef.current = false;
    }, [editing]);

    const stroke = element.strokeColor ?? defaultStrokeColor(element, surface);
    const textColor = element.textColor ?? defaultTextColor(element, surface);
    // Table and Text animations (docs/specs/028-animation/element-animations.md); the words stand
    // still while a cell is being edited.
    const tableAnim = useAnimation(element, textColor, editing !== null);
    // The grid is keyed by the Table animation, so switching cascades restarts it (they share a
    // keyframe name). The key holds while a cell is being edited: a remount would drop the cell
    // editor's draft (it commits on blur, which an unmount never fires), say when a collaborator or
    // an undo changes the animation mid-edit. The restart waits for the edit to end.
    const liveGridKey = tableAnim.gridClass ?? 'still';
    const [gridKey, setGridKey] = useState(liveGridKey);
    if (editing === null && gridKey !== liveGridKey) setGridKey(liveGridKey);
    // Grid line width + pattern from the Border accordion (default thin
    // solid). 'none' (0px) hides the grid lines entirely.
    const borderW = BORDER_STROKE_PX[element.strokeWidth ?? 'thin'];
    // Cell borders are CSS, which can't draw the composite dash patterns,
    // so map to the nearest CSS border-style (long-dash/dash-dot degrade to
    // dashed, dash-dot-dot to dotted) rather than rendering nothing.
    const gridBorder =
      borderW > 0
        ? `${borderW}px ${nearestCssBorderStyle(element.strokeStyle ?? 'solid')} ${stroke}`
        : undefined;
    // 'scale' fits the text to the table: font tracks the row height so
    // it grows / shrinks as the table is resized. Fixed presets use a
    // constant px.
    const rowH = rows > 0 ? element.height / rows : element.height;
    const fontPx = tableCellFontPx(element.textSize, rowH);
    const cellPad = PADDING_PX[element.padding ?? 'sm'];
    // Header band: an OPAQUE tint of the grid stroke over the cells' own fill,
    // else over the paper this table sits on, and an ink that reads on it at
    // AA. Shared with the export, so a dark page gets a dark band under light
    // ink on screen and in every export (docs/specs/008-canvas/canvas-and-palette.md Table).
    const { fill: headerFill, ink: headerTextColor } = tableHeaderColours(element, surface);
    const alignX = element.textAlignX ?? 'center';
    const alignY = element.textAlignY ?? 'middle';
    const alignItems =
      alignY === 'top' ? 'flex-start' : alignY === 'bottom' ? 'flex-end' : 'center';
    const highlight = columnLook(element, { cols, stroke, surface });

    // Explicit px for overridden columns, 1fr for the rest (they share the
    // remaining width).
    const colTemplate = gridTrackTemplate(cols, resizeWidths ?? element.colWidths);
    const rowTemplate = gridTrackTemplate(rows, resizeHeights ?? element.rowHeights);
    // The table's quick-connect pluses sit on the edge MIDPOINTS (docs/specs/008-canvas/canvas-and-palette.md),
    // right where a centre column / row's ⋯ trigger would land now the
    // triggers live outside the edges. The one trigger whose centre falls
    // under the plus steps aside (TableAxisControls, plusDodgeTrack).
    const colSizes = tableTrackSizes(element.width, cols, resizeWidths ?? element.colWidths);
    const rowSizes = tableTrackSizes(element.height, rows, resizeHeights ?? element.rowHeights);

    // The open cell and the selected ones stay on their cells while someone else changes the rows and columns.
    const textToSave = useOpenTableCell({
      cells: element.cells,
      editing,
      setEditing,
      selectedCell,
      setSelectedCell,
      extraCells,
      setExtraCells,
      editorRef,
      initialTextRef,
      typeToEditRef,
    });

    const { beginEdit, commitCell, commitAndAppendRow, moveTo, caretInfo } = useTableEditing({
      element,
      readOnly,
      onCommitTable,
      editorRef,
      initialTextRef,
      setEditing,
      setSelectedCell,
      textToSave,
    });

    const { moveCol, moveRow, addCol, delCol, addRow, delRow, toggleHighlight } = useStructure({
      element,
      onCommitTable,
      setMenu,
    });

    // Selected-cell keyboard layer + capture-phase paste, see
    // useTableCellInput.
    useTableCellInput({
      element,
      rows,
      cols,
      selectedCell,
      setSelectedCell,
      setExtraCells,
      editing,
      setEditing,
      suspended: cellMenuPos !== null,
      readOnly: readOnly || element.locked === true,
      addRow,
      selectionCells,
      onCommitTable,
      initialTextRef,
      typeToEditRef,
      isCanvasPaste,
    });

    const toggle = (axis: 'col' | 'row', index: number, e: React.MouseEvent) => {
      const trigger = e.currentTarget as HTMLElement;
      const rect = trigger.getBoundingClientRect();
      const anchor =
        axis === 'col'
          ? { x: rect.left + rect.width / 2, y: rect.bottom + 4 }
          : { x: rect.right + 4, y: rect.top + rect.height / 2 };
      setMenu((m) =>
        m && m.axis === axis && m.index === index ? null : { axis, index, ...anchor, trigger },
      );
    };

    // Drag the right divider of column c to pin its width; other columns
    // stay auto and reflow. Reads the live track sizes + the rendered-to-
    // element scale (zoom) off the grid so it works at any zoom.
    // Column + row resize share one axis-parameterized factory: the two
    // gestures differ only by axis (width / clientX / colWidths / MIN_COL_PX
    // vs height / clientY / rowHeights / MIN_ROW_PX). Keeping them as twin
    // handlers was a standing duplication; this is the single source.
    // Divider resizing (rest-to-arm + drag + commit), see useTableAxisResize.

    // Shared per-render bundle for TableCellView, see TableCellCtx.
    const cellCtx: TableCellCtx<T, L> & X = {
      element,
      animated: !!tableAnim.gridClass,
      textAnim: tableAnim.textAnim,
      textStarts: tableAnim.textStarts,
      rows,
      cols,
      cellsOnly,
      showControls,
      selectedCell,
      previewStyle: cellPreview,
      extraCells,
      editing,
      editorRef,
      cellPad,
      gridBorder,
      headerFill,
      headerTextColor,
      alignItems,
      alignX,
      fontPx,
      rowH,
      stroke,
      ...highlight.cells,
      tabSummaries,
      onFollowLink,
      beginEdit,
      setSelectedCell,
      setExtraCells,
      setCellMenuPos,
      menuPositionFor,
      selectionCells,
      pressedCellRef,
      cellLongPress,
      cancelHoverClear,
      setHoveredCol,
      setHoveredRow,
      commitCell,
      commitAndAppendRow,
      moveTo,
      caretInfo,
      setEditing,
      onCommitTable,
    };

    return (
      <>
        <div
          ref={gridRef}
          onMouseLeave={scheduleHoverClear}
          role="table"
          // Its cells' borders are one grid, redrawn as whole rules under Marker (useFaceFinishPass).
          data-marker-grid=""
          aria-label={`Table, ${plural(rows, 'row')} by ${plural(cols, 'column')}`}
          aria-rowcount={rows}
          aria-colcount={cols}
          key={gridKey}
          className={`absolute inset-0 grid overflow-hidden ${tableAnim.gridClass ?? ''}`}
          style={{
            ...tableAnim.gridStyle,
            gridTemplateColumns: colTemplate,
            gridTemplateRows: rowTemplate,
            border: highlight.framed ? gridBorder : undefined,
            color: textColor,
            fontFamily,
          }}
        >
          {element.cells.map((row, r) => (
            // display:contents keeps the row out of the CSS grid layout
            // while still exposing the table > row > cell ARIA structure.
            <div key={`tr-${r}`} role="row" style={{ display: 'contents' }} aria-rowindex={r + 1}>
              {row.map((cell, c) => (
                <CellView key={`${r}-${c}`} r={r} c={c} text={cell} ctx={cellCtx} />
              ))}
            </div>
          ))}
        </div>

        {highlight.columnFrame ? (
          // The highlighted column's frame, over the grid lines, on a grid laid out like the table's.
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 grid"
            style={{ gridTemplateColumns: colTemplate }}
          >
            <div
              data-table-highlight=""
              style={{
                gridColumn: highlight.columnFrame.column + 1,
                border: `2px solid ${highlight.columnFrame.colour}`,
                borderRadius: 2,
              }}
            />
          </div>
        ) : null}
        {/* Control layer: a non-clipped sibling so menus can spill past the
          box. Triggers live inside the top / left edge; column-resize
          dividers ride a grid that mirrors the table's column template so
          they sit exactly on each column boundary. */}
        {showControls ? (
          // z-[var(--z-toolbar)] keeps the row / column header controls (and their menus) ABOVE
          // the per-cell toolbar layer (z-[var(--z-panel)] below), so an open insert/delete
          // menu isn't hidden behind the cell toolbar.
          <div className="pointer-events-none absolute inset-0 z-[var(--z-toolbar)]">
            <TableResizeDividers
              element={element}
              rows={rows}
              cols={cols}
              colTemplate={colTemplate}
              rowTemplate={rowTemplate}
              armedResize={armedResize}
              armResizeEnter={armResizeEnter}
              armResizeLeave={armResizeLeave}
              startColResize={startColResize}
              startRowResize={startRowResize}
              onCommitTable={onCommitTable}
            />

            <TableAxisTriggers
              faceHover={faceHover}
              cols={cols}
              rows={rows}
              colTemplate={colTemplate}
              rowTemplate={rowTemplate}
              colSizes={colSizes}
              rowSizes={rowSizes}
              elementWidth={element.width}
              elementHeight={element.height}
              invScale={invScale}
              isMobile={isMobile}
              hoveredCol={hoveredCol}
              hoveredRow={hoveredRow}
              onHoverCol={(c) => {
                cancelHoverClear();
                setHoveredCol(c);
              }}
              onHoverRow={(r) => {
                cancelHoverClear();
                setHoveredRow(r);
              }}
              onHoverLeave={scheduleHoverClear}
              menu={menu}
              onToggle={toggle}
              selectedCell={selectedCell}
            />
          </div>
        ) : null}
        {menu && showControls ? (
          <TableAxisMenuPortal
            menu={menu}
            cols={cols}
            rows={rows}
            addCol={addCol}
            moveCol={moveCol}
            delCol={delCol}
            addRow={addRow}
            moveRow={moveRow}
            delRow={delRow}
            onClose={() => setMenu(null)}
            highlightColumn={element.highlightColumn}
            onToggleHighlight={toggleHighlight}
          />
        ) : null}
        {cellMenuPos && selectedCell && showControls && !editing ? (
          <CellMenu
            element={element}
            cells={selectionCells()}
            anchor={selectedCell}
            position={cellMenuPos}
            onClose={() => setCellMenuPos(null)}
            applyStyle={applyStyleToSelection}
            onPreviewStyle={setCellPreview}
            onClear={clearSelectionCells}
            onSetText={setSelectionText}
            onLinkCell={onLinkCell}
            textColor={textColor}
          />
        ) : null}
      </>
    );
  }
  return TableView;
}
