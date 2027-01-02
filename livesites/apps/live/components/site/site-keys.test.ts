// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { escapeStep, panelOwnsKey } from './site-keys';

describe('Escape in the site editor (site-editor.md "Keyboard", connected-content.md "Connect Content")', () => {
  const none = { connectFor: null, compare: null, selection: null };

  it('closes Connect Content first, leaving the section it was opened for selected', () => {
    expect(escapeStep({ ...none, connectFor: 's1', selection: { sectionId: 's1' } })).toEqual({
      panel: null,
      connectFor: null,
    });
  });

  it('then ends Compare, then steps from a node to its section, then to nothing', () => {
    expect(escapeStep({ ...none, compare: { pageRoute: '/' } as never })).toEqual({
      compare: null,
    });
    expect(escapeStep({ ...none, selection: { sectionId: 's1', nodeId: 'n1' } })).toEqual({
      selection: { sectionId: 's1' },
    });
    expect(escapeStep({ ...none, selection: { sectionId: 's1' } })).toEqual({ selection: null });
    expect(escapeStep(none)).toBeNull();
  });
});

describe('keys pressed inside a panel are the panel’s', () => {
  it('a desktop panel, the phone drawer or a sheet owns them; the canvas does not', () => {
    document.body.innerHTML = `
      <section data-floating-panel><button id="in-panel">Pick</button></section>
      <div role="dialog"><button id="in-drawer">Pick</button></div>
      <div role="menu"><button id="in-menu">Pick</button></div>
      <main><button id="on-canvas">Section</button></main>`;
    expect(panelOwnsKey(document.getElementById('in-panel'))).toBe(true);
    expect(panelOwnsKey(document.getElementById('in-drawer'))).toBe(true);
    // A menu is portalled out of its panel: its Escape closes it and nothing else.
    expect(panelOwnsKey(document.getElementById('in-menu'))).toBe(true);
    expect(panelOwnsKey(document.getElementById('on-canvas'))).toBe(false);
    expect(panelOwnsKey(window)).toBe(false);
    expect(panelOwnsKey(null)).toBe(false);
  });
});
