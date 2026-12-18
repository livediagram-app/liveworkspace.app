// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { flyoutKit, opensSide } from './category-flyout-kit';
import { openerById } from './palette-openers';
import { tileById } from './palette-tile-defs';

// This editor's tiles as the shared category flyout draws them (docs/specs/007-editor/toolbar-layout.md "The
// category bar"); the flyout itself is workbench's, tested there.

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe('the flyout kit', () => {
  it('words a category’s line by the mode, one kit per mode', () => {
    expect(flyoutKit('workshop').tagline('write', 'fallback')).toBe(
      'Words, notes, tables and checklists.',
    );
    expect(flyoutKit('diagram').tagline('write', 'fallback')).toBe(
      'Words on the canvas: text, notes and comments.',
    );
    expect(flyoutKit('diagram')).toBe(flyoutKit('diagram'));
  });

  it('opens a side panel for presets and for an opener, and says what an opener browses', () => {
    const kit = flyoutKit('diagram');
    const opener = openerById('open:technology/aws')!;
    const plain = tileById('tools:text')!;
    expect(opensSide(plain)).toBe(false);
    expect(kit.footerLine?.(plain)).toBeUndefined();
    expect(opensSide(opener)).toBe(true);
    expect(kit.footerLine?.(opener)).toBe('Browse AWS.');
  });

  it('keeps My shapes’ padding inside the catalogue’s two panes', () => {
    const kit = flyoutKit('diagram');
    const { container, rerender } = render(<>{kit.catalogue(<p>mine</p>, 'my-shapes')}</>);
    expect(container.querySelector('.px-2 > p')).not.toBeNull();
    rerender(<>{kit.catalogue(<p>icons</p>, 'icons')}</>);
    expect(container.querySelector('.px-2')).toBeNull();
  });
});
