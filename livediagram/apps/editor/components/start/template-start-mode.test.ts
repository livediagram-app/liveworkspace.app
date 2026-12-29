import { describe, expect, it } from 'vitest';
import { templateStartMode } from './template-start-mode';

// docs/specs/007-editor/start-diagramming.md "When it shows"
const base = {
  hydrated: true,
  tabReady: true,
  zen: false,
  embed: false,
  readOnly: false,
  drawToolArmed: false,
  mode: 'diagram' as const,
  elementCount: 0,
};

describe('templateStartMode', () => {
  it('offers each mode with templates its own start on an empty tab', () => {
    expect(templateStartMode(base)).toBe('diagram');
    expect(templateStartMode({ ...base, mode: 'workshop' })).toBe('workshop');
  });

  it('offers Start Drawing with the pen in hand', () => {
    expect(templateStartMode({ ...base, mode: 'draw', drawToolArmed: true })).toBe('draw');
  });

  it('offers none once the tab has content', () => {
    expect(templateStartMode({ ...base, elementCount: 1 })).toBeNull();
  });

  it('offers none to someone who cannot edit, nor in zen, an embed, under the Quick Start or with a tool armed', () => {
    for (const k of ['readOnly', 'zen', 'embed', 'drawToolArmed'] as const)
      expect(templateStartMode({ ...base, [k]: true }), k).toBeNull();
    expect(templateStartMode({ ...base, hydrated: false })).toBeNull();
  });

  // per-tab-storage.md "No start over a loading tab": the tab loader, never the start, until its content lands.
  it('offers none on a tab whose content has not loaded, or failed to, and its start once a loaded tab is empty', () => {
    expect(templateStartMode({ ...base, tabReady: false })).toBeNull();
    expect(templateStartMode({ ...base, tabReady: true, elementCount: 0 })).toBe('diagram');
    expect(templateStartMode({ ...base, tabReady: true, elementCount: 3 })).toBeNull();
  });
});
