// @vitest-environment jsdom

// The label toolbar shows past a page's edge (liveworkspace/docs/specs/011-workbench/label-editor.md "Past a page's
// edge"): a text near an infographic page's side, or a wide slide title on a phone, had its toolbar cut off by the
// page clip.

import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  clipExemptionPath,
  resetClipExemptionsForTests,
  setClipExemption,
  toClipLayerBox,
  useClipExemptions,
} from './clip-exemptions';
import { useLabelToolbarPlacement } from '../components/label-editor/useLabelToolbarPlacement';

afterEach(() => act(() => resetClipExemptionsForTests()));

const rect = (left: number, top: number, width: number, height: number) =>
  ({
    x: left,
    y: top,
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    toJSON: () => ({}),
  }) as DOMRect;

// A clip layer drawn at half size from (100, 50) on screen: 1000 px wide in its own px, 500 on screen.
function clipLayer() {
  const layer = document.createElement('div');
  layer.setAttribute('data-page-clip', '');
  Object.defineProperty(layer, 'offsetWidth', { configurable: true, value: 1000 });
  layer.getBoundingClientRect = () => rect(100, 50, 500, 400);
  document.body.append(layer);
  return layer;
}

describe('clip exemptions', () => {
  it('are told to a page clip as they come, move and go, a move within a px not at all', () => {
    const { result } = renderHook(() => useClipExemptions());
    expect(result.current).toEqual([]);
    act(() => setClipExemption('a', { x: 1, y: 2, width: 30, height: 40 }));
    expect(result.current).toEqual([{ x: 1, y: 2, width: 30, height: 40 }]);
    const before = result.current;
    act(() => setClipExemption('a', { x: 2, y: 2, width: 30, height: 41 }));
    expect(result.current).toBe(before);
    act(() => setClipExemption('a', { x: 10, y: 2, width: 30, height: 40 }));
    expect(result.current[0]!.x).toBe(10);
    act(() => setClipExemption('a', null));
    act(() => setClipExemption('never', null));
    expect(result.current).toEqual([]);
  });

  it('draw as clip-path subpaths', () => {
    expect(clipExemptionPath([{ x: 1, y: 2, width: 3, height: 4 }])).toBe('M1 2H4V6H1Z');
    expect(clipExemptionPath([])).toBe('');
  });

  it("turn a screen box into the clip layer's own px, padded", () => {
    const layer = clipLayer();
    expect(toClipLayerBox(layer, { left: 150, top: 100, right: 250, bottom: 120 }, 4)).toEqual({
      x: 96,
      y: 96,
      width: 208,
      height: 48,
    });
    Object.defineProperty(layer, 'offsetWidth', { configurable: true, value: 0 });
    expect(toClipLayerBox(layer, { left: 0, top: 0, right: 1, bottom: 1 })).toBeNull();
    layer.remove();
  });
});

describe('the label toolbar inside a page clip', () => {
  function mountToolbar(inClip: boolean) {
    const host = inClip ? clipLayer() : document.body.appendChild(document.createElement('div'));
    const editor = document.createElement('div');
    editor.getBoundingClientRect = () => rect(120, 300, 100, 40);
    const toolbar = document.createElement('div');
    toolbar.getBoundingClientRect = () => rect(90, 250, 300, 44);
    host.append(editor, toolbar);
    const exemptions = renderHook(() => useClipExemptions());
    const placement = renderHook(() =>
      useLabelToolbarPlacement({ current: editor }, { current: toolbar }),
    );
    return { host, toolbar, exemptions, placement };
  }

  it('shows past the page edge while it is up, a menu it opens included, and goes with the edit', async () => {
    const { host, toolbar, exemptions, placement } = mountToolbar(true);
    // (90, 250) on screen, 8 px round, in the layer's double scale: x (90 - 100) * 2 - 8.
    expect(exemptions.result.current).toEqual([{ x: -28, y: 392, width: 616, height: 104 }]);
    // A menu of its own opens below it: the box takes it in.
    const menu = document.createElement('div');
    menu.setAttribute('role', 'menu');
    menu.getBoundingClientRect = () => rect(90, 294, 200, 160);
    await act(async () => {
      toolbar.append(menu);
      await Promise.resolve();
    });
    // From the bar's top (250) to the menu's foot (454), doubled, 8 px round.
    expect(exemptions.result.current[0]!.height).toBe(424);
    placement.unmount();
    expect(exemptions.result.current).toEqual([]);
    host.remove();
  });

  it('publishes nothing outside Pages mode', () => {
    const { host, exemptions, placement } = mountToolbar(false);
    expect(exemptions.result.current).toEqual([]);
    placement.unmount();
    host.remove();
  });
});
