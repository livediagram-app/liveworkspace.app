// @vitest-environment jsdom

// The page panel's section (docs/specs/007-editor/pages-mode.md "page panel"): Device on a wireframe page, else
// Page while there is a size or orientation to choose.

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { layOutPages, type Page } from '@livesites/design';
import type { PageEdits } from '@/hooks/editor/usePagesMode';
import { PagePanel, pagePanelSection } from './PagePanel';

afterEach(cleanup);

const laidOut = (page: Page) => layOutPages([page])[0]!;

const edits = (): PageEdits => ({
  setOrientation: vi.fn(),
  setSize: vi.fn(),
  setDevice: vi.fn(),
  rename: vi.fn(),
  setBackground: vi.fn(),
  applyToAllReach: vi.fn(() => 0),
  applyBackgroundToAll: vi.fn(),
  copyBackground: vi.fn(() => false),
  movePage: vi.fn(),
  movePageTo: vi.fn(),
  choosePageKind: vi.fn(),
  canDuplicate: () => true,
  canMove: () => false,
  applyLayout: vi.fn(),
  previewLayout: vi.fn(),
  contentCount: () => 0,
  previewInk: vi.fn(),
  isLocked: () => false,
  setLocked: vi.fn(),
  startBlank: vi.fn(),
  splitPage: vi.fn(),
  removePage: vi.fn(),
});

function renderPanel(page: Page) {
  render(
    <PagePanel
      page={laidOut(page)}
      count={1}
      getAnchor={() => undefined}
      edit={edits()}
      onClose={vi.fn()}
    />,
  );
}

describe('pagePanelSection', () => {
  it('gives a page whose kind is not chosen yet its Page', () => {
    expect(pagePanelSection(laidOut({ id: 'p', orientation: 'portrait' }))).toBe('page');
  });

  it('gives a wireframe page its Device, its Background and Layouts beside the cog', () => {
    expect(
      pagePanelSection(
        laidOut({ id: 'p', orientation: 'portrait', kind: 'wireframe', device: 'iphone' }),
      ),
    ).toBe('device');
  });
});

describe('the panel', () => {
  it('shows its one section with no section switch', () => {
    renderPanel({ id: 'p', orientation: 'portrait' });
    expect(screen.queryByRole('group', { name: 'Page panel section' })).toBeNull();
    expect(screen.getByRole('radiogroup', { name: 'Orientation' })).toBeTruthy();
  });
});

// docs/specs/004-interface-design/design-principles.md "A key that confirms a word is the input method's".
describe('the page name and an input method', () => {
  it('stays in the field on the Enter that picks a composed word, and leaves on a plain one', () => {
    renderPanel({ id: 'p', orientation: 'portrait' });
    const field = screen.getByRole<HTMLInputElement>('textbox', { name: 'Page name' });
    field.focus();
    fireEvent.keyDown(field, { key: 'Enter', isComposing: true });
    fireEvent.keyDown(field, { key: 'Enter', keyCode: 229 });
    expect(document.activeElement).toBe(field);
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(document.activeElement).not.toBe(field);
  });
});
