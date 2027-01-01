// @vitest-environment jsdom
// What a phone-size window changes on the canvas, as the editor's build runs it, through the React Compiler
// (docs/specs/003-system-architecture/react-state-and-effects.md "The React Compiler"): a window made narrow, or a
// tablet turned, is followed by what is already on screen.
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  chevronLayout,
  createShape,
  type ConceptShape,
  type ShapeElement,
  type TableElement,
} from '@livedesign/design';
import type { ComponentProps } from 'react';

// The table is the workbench's, bound by this editor: the shared component is the one to compile.
vi.mock('@liveworkspace/workbench/components/canvas/TableView', () =>
  vi.importActual('@liveworkspace/workbench/components/canvas/TableView?compiled'),
);
const { TableView } = await import('./TableView');
const { ChevronStageControls } = await vi.importActual<typeof import('./ConceptRowBar')>(
  './ConceptRowBar?compiled',
);
const { TopCenterChrome } = await vi.importActual<typeof import('../chrome/TopCenterChrome')>(
  '../chrome/TopCenterChrome?compiled',
);

let phone = false;
const listeners = new Set<() => void>();
beforeEach(() => {
  phone = false;
  vi.stubGlobal('matchMedia', (query: string) => ({
    media: query,
    get matches() {
      return phone && query.includes('max-width');
    },
    addEventListener: (_: string, l: () => void) => listeners.add(l),
    removeEventListener: (_: string, l: () => void) => listeners.delete(l),
  }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const narrow = () =>
  act(() => {
    phone = true;
    for (const l of [...listeners]) l();
  });

it('keeps a table’s column and row options on screen on a phone, where there is no hover', () => {
  const element = {
    id: 't',
    type: 'table',
    x: 0,
    y: 0,
    width: 200,
    height: 80,
    cells: [
      ['a', 'b'],
      ['c', 'd'],
    ],
  } as TableElement;
  render(
    <TableView
      element={element}
      isSelected
      readOnly={false}
      tabSummaries={[]}
      onCommitTable={vi.fn()}
    />,
  );
  expect(screen.queryAllByRole('button', { name: 'Column options' })).toHaveLength(0);
  narrow();
  expect(screen.getAllByRole('button', { name: 'Column options' }).length).toBeGreaterThan(0);
});

it('names the press of an armed tool for the pointer in use', () => {
  const props = {
    readOnly: false,
    pendingDraw: { type: 'text' },
    onCancelDraw: vi.fn(),
    onExitFormatTool: vi.fn(),
    formatSourceId: null,
  } as unknown as ComponentProps<typeof TopCenterChrome>;
  render(<TopCenterChrome {...props} />);
  expect(screen.getByText('Click to drop or drag to place text')).toBeTruthy();
  narrow();
  expect(screen.getByText('Tap to drop or drag to place text')).toBeTruthy();
});

it('shows every stage of a chevron process its bar on a phone, with no hover to reveal one', () => {
  const element = createShape('chevrons', 0, 0) as ShapeElement & { shape: ConceptShape };
  const rows = element.conceptRows ?? [];
  render(
    <ChevronStageControls
      stages={chevronLayout(1200, 300, rows.length, false).stages}
      labelPx={12}
      rows={rows}
      notes={false}
      invScale={1}
      onSetRows={vi.fn()}
    >
      <i />
    </ChevronStageControls>,
  );
  expect(screen.queryAllByRole('toolbar')).toHaveLength(0);
  narrow();
  expect(screen.getAllByRole('toolbar').length).toBeGreaterThan(1);
});
