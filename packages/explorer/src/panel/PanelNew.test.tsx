// The editors' panel's New <Kind> (liveworkspace/docs/specs/004-index/one-explorer.md "The editors' panel: a mini
// dashboard", Work Tracker 1915): left of Edit Widgets in the header, Home's New through the host's create path, hidden
// while arranging and where the editor offers no New, busy once pressed, the plus alone on a phone's sheet.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { App } from '@liveworkspace/index-client';
import { createFakeIndex, makeItem } from '../test/fakeClient';
import { ExplorerPanel, ExplorerPanelHeaderSlot, type ExplorerPanelProps } from './ExplorerPanel';
import { PANEL_NEW_BUSY_MS } from './PanelNew';

function panel(over: Partial<ExplorerPanelProps> = {}, app: App = 'livediagram') {
  const index = createFakeIndex({ items: [makeItem(1)] });
  const item = index.items[0]!;
  const onCreate = vi.fn();
  render(
    <>
      <header data-testid="header">
        <ExplorerPanelHeaderSlot />
      </header>
      <ExplorerPanel
        app={app}
        client={index.client}
        itemHref={(i) => `/p/${i.id}`}
        onCreate={onCreate}
        onOpenExplorer={vi.fn()}
        viewerId="user_me"
        current={item}
        currentId={item.id}
        {...over}
      />
    </>,
  );
  return { onCreate };
}

const header = () => within(screen.getByTestId('header'));
const HOME = { folderId: null, teamId: null };

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

describe("the panel's New <Kind>", () => {
  it('stands left of Edit Widgets, named for the kind, and looks like it', () => {
    panel();
    const add = header().getByRole('button', { name: 'New Canvas' });
    const edit = header().getByRole('button', { name: 'Edit Widgets' });
    expect(add.compareDocumentPosition(edit) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // Outside the Layout group, which holds Edit Widgets and its controls alone.
    expect(
      within(header().getByRole('group', { name: 'Layout' })).queryByText('New Canvas'),
    ).toBeNull();
    // Edit Widgets' own ghost look, and a deeper wash pressed.
    for (const c of ['text-sm', 'font-medium', 'px-3', 'py-1.5', 'hover:bg-slate-100']) {
      expect(edit.className).toContain(c);
      expect(add.className).toContain(c);
    }
    expect(add.className).toContain('active:bg-slate-200/80');
    expect(add.getAttribute('aria-haspopup')).toBeNull();
  });

  it.each([
    ['liveplanner', 'New Plan'],
    ['livedocuments', 'New Document'],
    ['livedesign', 'New Design'],
    ['liveknowledge', 'New Knowledgebase'],
  ] as const)('is %s’s %s', (app, name) => {
    panel({}, app);
    expect(header().getByRole('button', { name })).toBeTruthy();
  });

  it("makes one as Home's New does, through the host, and reads busy until the page leaves", () => {
    const { onCreate } = panel();
    const add = header().getByRole('button', { name: 'New Canvas' });
    vi.useFakeTimers();
    fireEvent.click(add);
    expect(onCreate).toHaveBeenCalledTimes(1);
    expect(onCreate).toHaveBeenLastCalledWith(HOME);
    expect(add.getAttribute('aria-busy')).toBe('true');
    expect(add.getAttribute('aria-disabled')).toBe('true');
    // A second press while busy makes nothing more.
    fireEvent.click(add);
    expect(onCreate).toHaveBeenCalledTimes(1);
    // The page stayed (a create path that does not leave): the button comes back.
    act(() => void vi.advanceTimersByTime(PANEL_NEW_BUSY_MS));
    expect(add.getAttribute('aria-busy')).toBeNull();
    fireEvent.click(add);
    expect(onCreate).toHaveBeenCalledTimes(2);
  });

  it('hides while Edit Widgets is on, and comes back when it ends', async () => {
    panel();
    fireEvent.click(header().getByRole('button', { name: 'Edit Widgets' }));
    await screen.findByRole('button', { name: 'Done' });
    expect(header().queryByRole('button', { name: 'New Canvas' })).toBeNull();
    fireEvent.click(header().getByRole('button', { name: 'Cancel' }));
    expect(await header().findByRole('button', { name: 'New Canvas' })).toBeTruthy();
    fireEvent.click(header().getByRole('button', { name: 'Edit Widgets' }));
    fireEvent.click(await header().findByRole('button', { name: 'Done' }));
    expect(await header().findByRole('button', { name: 'New Canvas' })).toBeTruthy();
  });

  it('is not drawn where the editor offers no New', () => {
    panel({ canCreate: false });
    expect(header().getByRole('button', { name: 'Edit Widgets' })).toBeTruthy();
    expect(header().queryByRole('button', { name: /^New/ })).toBeNull();
  });

  it("asks livehuddle's Space or Meeting first, as its dashboard's New does", async () => {
    const { onCreate } = panel({}, 'livehuddle');
    const add = header().getByRole('button', { name: 'New' });
    expect(add.getAttribute('aria-haspopup')).toBe('menu');
    fireEvent.click(add);
    const menu = await screen.findByRole('menu', { name: 'New' });
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'Start a Meeting' }));
    expect(onCreate).toHaveBeenLastCalledWith(HOME, undefined, 'meeting');
  });

  it("is the plus alone on a phone's sheet, named in full, a 44 px square target", () => {
    panel({ layout: 'sheet', open: true });
    const add = header().getByRole('button', { name: 'New Canvas' });
    expect(add.className).toContain('min-h-11');
    expect(add.className).toContain('min-w-11');
    expect(add.getAttribute('aria-label')).toBe('New Canvas');
    expect(within(add).getByText('New Canvas').className).toBe('sr-only');
    expect(header().getByRole('button', { name: 'Edit' }).className).toContain('min-h-11');
  });

  it('keeps a row of its own with Edit Widgets where the editor drew no header slot', () => {
    const index = createFakeIndex({ items: [] });
    render(
      <ExplorerPanel
        app="livediagram"
        client={index.client}
        itemHref={(i) => `/p/${i.id}`}
        onCreate={vi.fn()}
      />,
    );
    const add = screen.getByRole('button', { name: 'New Canvas' });
    const edit = screen.getByRole('button', { name: 'Edit Widgets' });
    expect(add.compareDocumentPosition(edit) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
