// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { buildingStripWidth, centredRect, roomForBuildingStrip } from './strip-hold-room';

// docs/specs/007-editor/toolbar-layout.md "The toggle holds its place": the avatar strip leaves room for the
// building strip to come in at its x.
describe('roomForBuildingStrip', () => {
  it('stands left by as much as the building strip would overrun the corner card (1024 px wide)', () => {
    expect(
      roomForBuildingStrip({
        centredLeft: 281.3,
        leftBound: 232,
        rightBound: 897,
        buildWidth: 643,
      }),
    ).toBe(28);
  });

  it('stays centred where the building strip fits from its x, or no width is known', () => {
    expect(
      roomForBuildingStrip({ centredLeft: 434, leftBound: 232, rightBound: 1313, buildWidth: 643 }),
    ).toBe(0);
    expect(
      roomForBuildingStrip({ centredLeft: 281, leftBound: 232, rightBound: 897, buildWidth: 0 }),
    ).toBe(0);
  });

  it('never goes past the menu card', () => {
    expect(
      roomForBuildingStrip({ centredLeft: 240, leftBound: 232, rightBound: 700, buildWidth: 643 }),
    ).toBe(8);
  });
});

describe('buildingStripWidth', () => {
  it('reads the width the building strip kept in the same editor', () => {
    document.body.innerHTML = `
      <div data-canvas-root><div data-tour-id="palette" data-strip-width="643"></div><div id="a"></div></div>
      <div data-canvas-root><div data-tour-id="palette" data-strip-width="500"></div><div id="b"></div></div>`;
    expect(buildingStripWidth(document.getElementById('a')!)).toBe(643);
    expect(buildingStripWidth(document.getElementById('b')!)).toBe(500);
    document.body.innerHTML = '<div id="c"></div>';
    expect(buildingStripWidth(document.getElementById('c')!)).toBe(0);
  });
});

describe('centredRect', () => {
  it("reads the card with its root's shift off, and puts the shift back", () => {
    document.body.innerHTML = `<div data-avatar-palette style="translate: -28px"><div id="card"></div></div>`;
    const root = document.querySelector<HTMLElement>('[data-avatar-palette]')!;
    const card = document.getElementById('card')!;
    let shiftWhileRead = 'unread';
    card.getBoundingClientRect = () => {
      shiftWhileRead = root.style.getPropertyValue('translate');
      return new DOMRect(434, 12, 570, 48);
    };
    expect(centredRect(card).left).toBe(434);
    expect(shiftWhileRead).toBe('');
    expect(root.style.getPropertyValue('translate')).toBe('-28px');
  });
});
