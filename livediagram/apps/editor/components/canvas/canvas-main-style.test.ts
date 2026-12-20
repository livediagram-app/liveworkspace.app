// The canvas surround thins at a far zoom (docs/specs/008-canvas/canvas-and-palette.md "Canvas").
import { describe, expect, it } from 'vitest';
import { canvasMainStyle } from './canvas-main-style';

const styleAt = (viewportZoom: number) =>
  canvasMainStyle({
    tabBackgroundPattern: 'grid',
    tabBackgroundColor: '#ffffff',
    tabPatternColor: '#000000',
    tabBackgroundOpacity: 1,
    tabBackgroundPatternScale: 1,
    stickyPeel: {},
    viewportOffset: { x: 0, y: 0 },
    viewportZoom,
    mainSize: { width: 800, height: 600 },
    pendingDraw: null,
    penCursorValue: null,
    pathCursor: null,
  });

describe('canvasMainStyle', () => {
  it('scales the dots with the zoom, and thins them at a far zoom rather than draw a moire', () => {
    expect(styleAt(1).backgroundSize).toBe('24px 24px');
    expect(styleAt(0.5).backgroundSize).toBe('12px 12px');
    // 10% would put the dots 2.4px apart; every other dot drops out three times over, 19.2px apart.
    expect(styleAt(0.1).backgroundSize).toBe(`${24 * 0.8}px ${24 * 0.8}px`);
  });
});
