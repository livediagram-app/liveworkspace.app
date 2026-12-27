// @vitest-environment jsdom
// The other pane's drawing (docs/specs/007-editor/split-view.md "The right pane") as the editor's build runs it,
// through the React Compiler: icons take their placeholders' place when the glyph catalogues land after it is drawn.
import { renderHook, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { shape } from '@liveplanner/plan-art/test-fixtures';
import type { Tab } from '@liveplanner/project';

vi.mock('@/hooks/sheets/useSheetsBridge', () => ({ useSheetsBridgeContext: () => null }));
vi.mock('@/app/project/[id]/EditorContext', () => ({ useEditorContext: () => ({ tabs: [] }) }));

const { useTabSvg } = await vi.importActual<typeof import('./useTabSvg')>('./useTabSvg?compiled');

it('draws its icons once the catalogues are in', async () => {
  const tab = {
    id: 't',
    name: 'Flow',
    elements: [shape('i', 'icon', { iconId: 'house', width: 80, height: 80 })],
  } as unknown as Tab;
  const { result } = renderHook(() => useTabSvg(tab));
  const before = result.current?.markup;
  expect(before).toBeTruthy();
  await waitFor(() => expect(result.current?.markup).not.toBe(before));
});
