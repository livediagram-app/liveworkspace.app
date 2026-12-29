// @vitest-environment jsdom
// The Design panel's groups alternate their fill (docs/specs/004-interface-design/site-editor.md "Groups in
// containers"; Thomas, 2026-12-29: "make the categories alt colored in the right sidebar so they don't blend into
// one"): every other group, counted among the groups alone, takes the second tint, light and dark.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PanelSection } from './site-ui';
import { resetPanelFoldsForTests } from './panel-folds';

afterEach(() => {
  cleanup();
  resetPanelFoldsForTests();
});

const css = readFileSync(join(__dirname, '../../app/globals.css'), 'utf8');

describe('the Design panel’s groups alternate', () => {
  it('counts only the groups, whatever sits between them', () => {
    expect(css).toMatch(
      /@custom-variant panel-even \(&:nth-child\(even of \[data-panel-section\]\)\);/,
    );
    const { container } = render(
      <div>
        <PanelSection title="Content">
          <p>Words</p>
        </PanelSection>
        <div data-editing-line="">Desktop</div>
        <PanelSection title="Layout">
          <p>Gap</p>
        </PanelSection>
        <PanelSection title="Colour">
          <p>Text</p>
        </PanelSection>
      </div>,
    );
    const groups = [...container.querySelectorAll<HTMLElement>('[data-panel-section]')];
    expect(groups).toHaveLength(3);
    // Every group carries both tints; the variant picks the second for the even ones.
    for (const g of groups) {
      expect(g.className).toContain('panel-even:bg-white');
      expect(g.className).toContain('dark:panel-even:bg-slate-800/80');
      expect(g.className).toContain('bg-slate-100/60');
      expect(g.className).toContain('dark:bg-slate-800/25');
    }
    const even = groups.map((g) => g.matches(':nth-child(even of [data-panel-section])'));
    expect(even).toEqual([false, true, false]);
  });
});
