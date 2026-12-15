// @vitest-environment jsdom
// The pin's reveal (liveworkspace/docs/specs/004-index/footer-tools-menu.md "The pin in Tools"; Work Tracker 1845):
// under a fine pointer an unpinned pin shows on hover or keyboard focus (`:focus-visible`), never on the focus Tools
// puts on its first icon as a mouse opens it; a pinned one always shows.
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PIN_REVEAL, ToolPinButton } from './ToolPin';

afterEach(cleanup);

describe('the pin’s reveal', () => {
  it('shows on hover or keyboard focus only, not on any focus in the tile', () => {
    expect(PIN_REVEAL).toContain('pointer-fine:group-hover/tile:opacity-100');
    expect(PIN_REVEAL).toContain('pointer-fine:group-has-[:focus-visible]/tile:opacity-100');
    expect(PIN_REVEAL).not.toContain('focus-within');
  });

  it('hides an unpinned pin until then, and always shows a pinned one', () => {
    render(
      <>
        <ToolPinButton name="Layers" pinned={false} onToggle={() => {}} />
        <ToolPinButton name="Timer" pinned onToggle={() => {}} />
      </>,
    );
    expect(screen.getByRole('button', { name: 'Pin Layers' }).className).toContain(
      'pointer-fine:opacity-0',
    );
    expect(screen.getByRole('button', { name: 'Unpin Timer' }).className).not.toContain(
      'opacity-0',
    );
  });
});
