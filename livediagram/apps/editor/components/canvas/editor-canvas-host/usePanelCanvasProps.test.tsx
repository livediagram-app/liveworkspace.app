// @vitest-environment jsdom
// docs/specs/008-canvas/format-panel.md: the Format panel's swatch, given what the brush holds.
import { renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { createShape, penColourHex } from '@livediagram/document';
import { usePanelCanvasProps } from './usePanelCanvasProps';

const editor = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));
vi.mock('@/app/document/[id]/EditorContext', () => ({ useEditorContext: () => editor.current }));
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

it('shows a stock colour the brush holds by name, light, for the white swatch', () => {
  const el = { ...createShape('square', 0, 0), id: 'a', penColour: 'red', penTextColour: 'blue' };
  editor.current = { activeTab: { elements: [el] }, formatSourceId: 'a' };
  const { result } = renderHook(() => usePanelCanvasProps({ stableSlideDeck: [] as never }));
  expect(result.current.formatBrushSource).toMatchObject({
    stroke: penColourHex('red', 'light'),
    textColor: penColourHex('blue', 'light'),
  });
});
