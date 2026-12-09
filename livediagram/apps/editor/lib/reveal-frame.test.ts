// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { boxOnScreen } from '@liveworkspace/workbench/lib/fit-clear-of-panel';
import { computeFitToScreen } from '@liveworkspace/workbench/lib/viewport';
import { aiDrawPanelBox, revealFrame } from './reveal-frame';

// A wide drawing, as the Microservices create draws (52 elements, five frames side by side).
const WIDE = { x: 0, y: 0, width: 2000, height: 900 };

describe('revealFrame', () => {
  it('is the plain fit with no panel open', () => {
    const size = { width: 1440, height: 820 };
    expect(revealFrame(size, WIDE, null, { maxZoom: 1 })).toEqual(
      computeFitToScreen(size, WIDE, 1),
    );
  });

  it('frames a wide drawing left of the Draw with AI panel at 1440 px', () => {
    const size = { width: 1440, height: 820 };
    // The panel as it opens from Tools: the right of the canvas, most of its height.
    const panel = { left: 1110, right: 1430, top: 40, bottom: 800 };
    const frame = revealFrame(size, WIDE, panel, { maxZoom: 1 });
    const on = boxOnScreen(frame, size, WIDE);
    expect(on.right).toBeLessThanOrEqual(panel.left);
    expect(on.left).toBeGreaterThanOrEqual(0);
    expect(on.top).toBeGreaterThanOrEqual(0);
    expect(on.bottom).toBeLessThanOrEqual(size.height);
  });

  it('frames it above the sheet on a phone', () => {
    const size = { width: 390, height: 760 };
    const sheet = { left: 0, right: 390, top: 400, bottom: 760 };
    const frame = revealFrame(size, WIDE, sheet, { maxZoom: 1 });
    const on = boxOnScreen(frame, size, WIDE);
    expect(on.bottom).toBeLessThanOrEqual(sheet.top);
    expect(on.top).toBeGreaterThanOrEqual(0);
    expect(on.left).toBeGreaterThanOrEqual(0);
    expect(on.right).toBeLessThanOrEqual(size.width);
  });

  it('keeps the plain fit when the drawing already clears the panel', () => {
    const size = { width: 1440, height: 820 };
    const small = { x: 0, y: 0, width: 200, height: 100 };
    const panel = { left: 1300, right: 1430, top: 40, bottom: 200 };
    expect(revealFrame(size, small, panel, { maxZoom: 1 })).toEqual(
      computeFitToScreen(size, small, 1),
    );
  });
});

describe('aiDrawPanelBox', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  const rectOf = (left: number, top: number, width: number, height: number) =>
    ({ left, top, width, height, right: left + width, bottom: top + height }) as DOMRect;

  it('measures the panel that holds the tool, relative to the canvas', () => {
    const canvas = document.createElement('main');
    canvas.getBoundingClientRect = () => rectOf(0, 60, 1440, 820);
    const panel = document.createElement('div');
    panel.setAttribute('data-floating-panel', '');
    panel.getBoundingClientRect = () => rectOf(1110, 100, 320, 700);
    const tool = document.createElement('div');
    tool.setAttribute('data-ai-draw-tool', '');
    panel.append(tool);
    document.body.append(canvas, panel);
    expect(aiDrawPanelBox(canvas)).toEqual({ left: 1110, right: 1430, top: 40, bottom: 740 });
  });

  it("measures Tools' popover, as Draw with AI opens on a wide screen", () => {
    const canvas = document.createElement('main');
    canvas.getBoundingClientRect = () => rectOf(0, 0, 1440, 900);
    const popover = document.createElement('div');
    popover.setAttribute('data-anchored-popover', '');
    popover.getBoundingClientRect = () => rectOf(1114, 60, 676, 1000);
    const tool = document.createElement('div');
    tool.setAttribute('data-ai-draw-tool', '');
    popover.append(document.createElement('div'));
    popover.firstElementChild!.append(tool);
    document.body.append(canvas, popover);
    expect(aiDrawPanelBox(canvas)).toEqual({ left: 1114, right: 1790, top: 60, bottom: 1060 });
  });

  it('is null while Draw with AI is closed', () => {
    const canvas = document.createElement('main');
    canvas.getBoundingClientRect = () => rectOf(0, 0, 1440, 820);
    document.body.append(canvas);
    expect(aiDrawPanelBox(canvas)).toBeNull();
  });
});
