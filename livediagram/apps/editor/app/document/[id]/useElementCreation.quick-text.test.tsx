// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

import { useElementCreation } from './useElementCreation';

// Quick text drop (docs/specs/008-canvas/canvas-and-palette.md): the new box is centred on the pointer.
describe('a double-click on the canvas', () => {
  it('centres the new text box on the point pressed', () => {
    let tabs = [
      {
        id: 't',
        name: 'Tab 1',
        elements: [] as { x: number; y: number; width: number; height: number }[],
      },
    ];
    const commitTabs = (map: (ts: typeof tabs) => typeof tabs) => {
      tabs = map(tabs);
    };
    const args = {
      editsBlocked: false,
      activeId: 't',
      commitTabs,
      setSelectedId: vi.fn(),
      setEditingId: vi.fn(),
    } as unknown as Parameters<typeof useElementCreation>[0];
    const { result } = renderHook(() => useElementCreation(args));

    result.current.handleCanvasDoubleClick(300, 200);

    const [text] = tabs[0]!.elements;
    expect([text!.x + text!.width / 2, text!.y + text!.height / 2]).toEqual([300, 200]);
  });
});
