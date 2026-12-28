// @vitest-environment jsdom
// A page's Tidy (docs/specs/007-editor/pages-mode.md "Tidy") as the editor's build runs it, through the React Compiler:
// the button follows the worker's answer, with nothing else redrawing the pages.
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import {
  layOutPages,
  newSlidePage,
  pagesOf,
  type Element,
  type Tab,
} from '@livedocuments/document';
import { EditorContext } from '@/app/document/[id]/EditorContext';
import { pageTidyEdits, resetTidyChecks } from '@/hooks/editor/page-tidy-edits';
import { PAGE_TIDY_UP_TOOLTIP } from './PageTidyUpButton';
import type { PagesModeView } from '@/hooks/editor/usePagesMode';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
const { CanvasPages } =
  await vi.importActual<typeof import('./CanvasPages')>('./CanvasPages?compiled');

afterEach(() => {
  cleanup();
  resetTidyChecks();
});

const box = (id: string, x: number, y: number) =>
  ({ id, type: 'shape', shape: 'square', x, y, width: 100, height: 80 }) as Element;
const tab = {
  id: 't',
  name: 'T',
  elements: [box('a', -200, -100), box('b', -188, 40)],
  pages: [newSlidePage('s1', 'slide')],
} as unknown as Tab;
const pages = layOutPages(pagesOf(tab));

// The editor's own Tidy check over the page, everything else it asks of the edits standing still.
function view(): PagesModeView {
  const { canTidy } = pageTidyEdits({
    tabId: tab.id,
    tab,
    current: pagesOf(tab),
    elements: tab.elements,
    laidOut: pages,
    commitTab: vi.fn(),
    toastInfo: vi.fn(),
    mayEdit: () => true,
    refusedLocked: () => false,
    isLocked: () => false,
  });
  const edit = new Proxy(
    { contentCount: () => 2, applyToAllReach: () => 0, canTidy },
    { get: (target, key) => (key in target ? target[key as keyof typeof target] : vi.fn()) },
  );
  return {
    pages,
    elements: tab.elements,
    focusPage: vi.fn(),
    setLayoutPreview: vi.fn(),
    layoutPreview: null,
    themeBackgrounds: [],
    themeAccent: '#2563eb',
    edit,
  } as unknown as PagesModeView;
}

const tidy = () => screen.queryByRole('button', { name: PAGE_TIDY_UP_TOOLTIP });

it('shows Tidy as the check is answered, and takes it away as the answer changes', () => {
  const asked: ((can: boolean) => void)[] = [];
  resetTidyChecks({ check: (_els, _input, done) => (asked.push(done), undefined) });
  render(
    <EditorContext.Provider value={{ can: { level: 'edit' } } as never}>
      <CanvasPages view={view()} zoom={1} />
    </EditorContext.Provider>,
  );
  expect(tidy()).toBeNull();
  expect(asked).toHaveLength(1);
  act(() => asked[0]!(true));
  expect(tidy()).not.toBeNull();
  act(() => asked[0]!(false));
  expect(tidy()).toBeNull();
});
