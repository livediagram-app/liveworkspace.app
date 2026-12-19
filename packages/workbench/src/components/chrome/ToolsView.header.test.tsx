// @vitest-environment jsdom
// A tool whose line wraps to two lines on a phone (livediagram's Trace, "See what a box depends on and affects.") has a
// taller band over it than the Tools list's 104 px. Its body's floor is the list's height, so before the drawer's room
// was measured from the view's own top the body ran past the drawer's foot and its pinned footer (Copy as List, Clear)
// sat under the screen's edge, out of reach of any scroll (Work Tracker 1929 browser check, 390 x 844).
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToolsView } from './ToolsView';

afterEach(cleanup);

// A drawer 717 px tall at its tallest (85% of 844), its top at `drawerTop`, the safe area 34 px.
function inDrawer(viewTop: number) {
  const drawer = document.createElement('div');
  drawer.setAttribute('data-phone-drawer', '');
  drawer.style.maxHeight = '717px';
  drawer.style.paddingBottom = '34px';
  document.body.append(drawer);
  const spy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    return { top: this === drawer ? 127 : viewTop } as DOMRect;
  });
  render(
    <ToolsView id="trace" label="Trace" tall={false} sheet waiting={false} floorPx={613}>
      <div data-tool-footer="" />
    </ToolsView>,
    { container: drawer },
  );
  const view = drawer.querySelector<HTMLElement>('[data-tools-view]')!;
  const style = { min: view.style.minHeight, max: view.style.maxHeight };
  spy.mockRestore();
  drawer.remove();
  return style;
}

describe('a tool under a two-line band in a phone drawer', () => {
  it('keeps its foot on screen: the floor gives way to the room under its own band', () => {
    // Two-line band: the view starts 133 px under the drawer's top. 717 - 133 - 34 - 4 = 546.
    const two = inDrawer(127 + 133);
    expect(two.max).toBe('546px');
    expect(two.min).toBe('calc(546px)');
    // One-line band (104 px): 29 px more room, the same rule.
    const one = inDrawer(127 + 104);
    expect(one.max).toBe('575px');
    // Body and band together never pass the drawer's 717 px less its safe area.
    expect(133 + parseFloat(two.max) + 4 + 34).toBeLessThanOrEqual(717);
  });
});
