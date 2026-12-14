import { addTableColumn, addTableRow, type Element } from '@liveplanner/project';
import { HERO_DEFAULT_CAPTION } from '@liveworkspace/element-model/web-components';
import { track } from '@/lib/telemetry';
import { useChartSetters } from '@/hooks/canvas/useChartSetters';

type DataShapeSetterDeps = {
  currentSelectionIds: () => Set<string>;
  commit: (mapElements: (els: Element[]) => Element[]) => void;
  elements: () => Element[];
};

// The selection-wide setters for the data-bearing elements: a table's added rows and columns, an image's caption
// card, and the pie / bar / line charts (values + per-kind looping animation + chart legend). All resolve the selection and commit through
// the two shared handles, so they live together off useElementStyle.
export function useDataShapeSetters({ currentSelectionIds, commit }: DataShapeSetterDeps) {
  // Append a row / column to each selected table — the table quick-connect
  // ring's structural adds (docs/specs/008-canvas/canvas-and-palette.md). The helper returns the spliced cells
  // PLUS the realigned side arrays; apply them together so pinned sizes and
  // per-cell styles can't drift onto the wrong track.
  const appendTableRowSelected = () => {
    const ids = currentSelectionIds();
    if (ids.size === 0) return;
    track('Element', 'Added', 'TableRow');
    commit((els) =>
      els.map((el) => {
        if (!(ids.has(el.id) && el.type === 'table')) return el;
        const next = addTableRow(el, el.cells.length);
        return {
          ...el,
          cells: next.cells,
          ...(next.rowHeights ? { rowHeights: next.rowHeights } : {}),
          ...(next.cellStyles ? { cellStyles: next.cellStyles } : {}),
        };
      }),
    );
  };
  const appendTableColumnSelected = () => {
    const ids = currentSelectionIds();
    if (ids.size === 0) return;
    track('Element', 'Added', 'TableColumn');
    commit((els) =>
      els.map((el) => {
        if (!(ids.has(el.id) && el.type === 'table')) return el;
        const next = addTableColumn(el, el.cells[0]?.length ?? 0);
        return {
          ...el,
          cells: next.cells,
          ...(next.colWidths ? { colWidths: next.colWidths } : {}),
          ...(next.cellStyles ? { cellStyles: next.cellStyles } : {}),
        };
      }),
    );
  };

  // The image menu's Caption Card toggle (docs/specs/009-elements/web-components-and-no-groups.md): any image can
  // carry a caption card, and lose it. Turning it on starts from the default words.
  const setHeroCaptionSelected = (on: boolean) => {
    const ids = currentSelectionIds();
    if (ids.size === 0) return;
    commit((els) =>
      els.map((el) => {
        if (!ids.has(el.id) || el.type !== 'image') return el;
        if (!on) {
          const { heroCaption: _drop, ...rest } = el;
          return rest;
        }
        return el.heroCaption ? el : { ...el, heroCaption: { ...HERO_DEFAULT_CAPTION } };
      }),
    );
    track('Element', 'Changed', 'Hero');
  };

  // The charts (docs/specs/009-elements/pie-chart.md): see useChartSetters.
  const chartSetters = useChartSetters({ currentSelectionIds, commit });

  return {
    ...chartSetters,
    appendTableRowSelected,
    appendTableColumnSelected,
    setHeroCaptionSelected,
  };
}
