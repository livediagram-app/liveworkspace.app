// @vitest-environment jsdom
// A collapsed panel's controls are out of reach of the keyboard as well as out of sight (panel-docking.md in each
// product): Tab goes from its header to what comes after it.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { createMovablePanel } from './MovablePanel';

vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    disconnect() {}
  },
);

afterEach(cleanup);

const MovablePanel = createMovablePanel<string>({
  HelpArticleLink: () => null,
  usePopoverTopClearance: () => 0,
});

it('takes a collapsed panel out of the Tab order, and puts it back when it expands', () => {
  render(
    <MovablePanel
      title="Map"
      position={null}
      defaultCorner="bottom-left"
      onMoveTo={() => {}}
      collapsible
    >
      <button type="button">Zoom to fit</button>
    </MovablePanel>,
  );
  const outOfReach = () => screen.getByText('Zoom to fit').closest('[inert]') !== null;
  expect(outOfReach()).toBe(false);
  fireEvent.click(screen.getByRole('button', { name: 'Collapse map' }));
  expect(outOfReach()).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Expand map' }));
  expect(outOfReach()).toBe(false);
});
