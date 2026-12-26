// Edit Layout at the right end of a space's tab bar (liveworkspace/docs/specs/004-index/one-explorer.md "One set of
// widgets", Work Tracker 1854): from `lg` the Dashboard puts it, and its arranging controls, in the tab bar's slot, so
// the widgets start straight under the tabs; narrower it keeps its own bar over them; a pane narrowed to one column
// leaves arranging. Focus moves to the arranging controls and back to Edit Layout.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeIndex, makeItem } from '../../test/fakeClient';
import { Explorer } from '../Explorer';
import type { ExplorerProps } from '../explorer-props';
import { LayoutBar } from '../home/LayoutBar';

const NOW = Date.UTC(2026, 11, 10, 15, 0);

function stubWide(wide: boolean) {
  const mql = (query: string) => ({
    matches: wide && query.includes('min-width: 1024px'),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  });
  vi.stubGlobal('matchMedia', mql);
  window.matchMedia = mql as unknown as typeof window.matchMedia;
}

// Every pane's width as a ResizeObserver would report it.
let observers: ((width: number) => void)[] = [];
function stubResize() {
  observers = [];
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(cb: (entries: { contentRect: { width: number } }[]) => void) {
        observers.push((width) => cb([{ contentRect: { width } }]));
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
}

const dash = (over: Partial<ExplorerProps> = {}) =>
  render(
    <Explorer
      app="liveplanner"
      client={createFakeIndex({ items: [makeItem(1, { title: 'Live', updatedAt: NOW })] }).client}
      view={{ kind: 'dashboard' }}
      onNavigate={vi.fn()}
      itemHref={(i) => `/p/${i.id}`}
      onCreate={vi.fn()}
      viewerId="user_me"
      heroHidden
      {...over}
    />,
  );

const slot = async () => {
  await screen.findByRole('tablist', { name: 'My Work' });
  return document.querySelector<HTMLElement>('[data-space-tabs-controls]')!;
};

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['Date'] });
  vi.setSystemTime(NOW);
  stubResize();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  // @ts-expect-error jsdom has none; a test that stubbed it takes it away again.
  delete window.matchMedia;
});

describe('Edit Layout on the account’s layouts', () => {
  it('waits until they are read, and says so when a change is not kept', async () => {
    stubWide(true);
    const save = vi.fn(async () => false);
    const { unmount } = dash({ spaceLayouts: { layouts: null, save } });
    const unread = await within(await slot()).findByRole('button', { name: 'Edit Layout' });
    expect(unread).toHaveProperty('disabled', true);
    unmount();
    dash({ spaceLayouts: { layouts: {}, save } });
    const end = await slot();
    fireEvent.click(await within(end).findByRole('button', { name: 'Edit Layout' }));
    fireEvent.keyDown(await screen.findByRole('button', { name: 'Drag Recently Changed' }), {
      key: 'ArrowRight',
    });
    fireEvent.click(within(end).getByRole('button', { name: 'Done' }));
    expect(await screen.findByText(/Couldn’t save this Dashboard’s layout/)).toBeTruthy();
    expect(save).toHaveBeenCalledTimes(1);
  });
});

describe('Edit Layout on a wide screen', () => {
  it('sits in the tab bar’s right end, with no bar of its own over the widgets', async () => {
    stubWide(true);
    dash();
    const end = await slot();
    const edit = await within(end).findByRole('button', { name: 'Edit Layout' });
    expect(edit.closest('[data-space-layout-bar]')).toBeTruthy();
    // The only layout bar is the one in the tab bar.
    const bars = document.querySelectorAll('[data-space-layout-bar]');
    expect(bars).toHaveLength(1);
    expect(end.contains(bars[0]!)).toBe(true);
    expect(document.querySelector('[data-space-dash] [data-space-layout-bar]')).toBeNull();
  });

  it('swaps for Add Widget, Cancel and Done in the same place, focus moving with it', async () => {
    stubWide(true);
    dash();
    const end = await slot();
    fireEvent.click(await within(end).findByRole('button', { name: 'Edit Layout' }));
    const add = await within(end).findByRole('button', { name: 'Add Widget' });
    expect(within(end).getByRole('button', { name: 'Cancel' })).toBeTruthy();
    expect(within(end).getByRole('button', { name: 'Done' })).toBeTruthy();
    // Reset keeps its name, its word only hidden on a narrower wide screen; it has nothing to put back yet.
    expect(within(end).getByRole<HTMLButtonElement>('button', { name: 'Reset' }).disabled).toBe(
      true,
    );
    // The first control that works takes focus; the hint is the group's description.
    await waitFor(() => expect(document.activeElement).toBe(add));
    const group = within(end).getByRole('group', { name: 'Layout' });
    expect(group.getAttribute('aria-describedby')).toBeTruthy();
    expect(document.getElementById(group.getAttribute('aria-describedby')!)?.textContent).toBe(
      'Escape leaves without saving.',
    );
    // Each widget has its edit bar while arranging.
    expect(await screen.findByRole('button', { name: 'Drag Recently Changed' })).toBeTruthy();
    fireEvent.click(within(end).getByRole('button', { name: 'Cancel' }));
    const edit = await within(end).findByRole('button', { name: 'Edit Layout' });
    await waitFor(() => expect(document.activeElement).toBe(edit));
    expect(screen.queryByRole('button', { name: 'Drag Recently Changed' })).toBeNull();
    // Done saves and comes back the same way.
    fireEvent.click(edit);
    fireEvent.click(await within(end).findByRole('button', { name: 'Done' }));
    expect(await within(end).findByRole('button', { name: 'Edit Layout' })).toBeTruthy();
    // Add Widget still opens its gallery from there.
    fireEvent.click(within(end).getByRole('button', { name: 'Edit Layout' }));
    fireEvent.click(await within(end).findByRole('button', { name: 'Add Widget' }));
    // The gallery is a lazy chunk: its first import is transformed on demand, which a busy runner can take past
    // findBy's default second, so wait for it for longer.
    expect(
      await screen.findByRole('dialog', { name: 'Add Widget' }, { timeout: 10000 }),
    ).toBeTruthy();
  }, 30000);

  it('has none in one column, and a pane that narrows while arranging leaves it', async () => {
    stubWide(true);
    dash();
    const end = await slot();
    fireEvent.click(await within(end).findByRole('button', { name: 'Edit Layout' }));
    await within(end).findByRole('button', { name: 'Done' });
    act(() => observers.forEach((o) => o(500)));
    await waitFor(() =>
      expect(within(end).queryByRole('button', { name: /Done|Edit Layout/ })).toBeNull(),
    );
    expect(screen.queryByRole('button', { name: 'Drag Recently Changed' })).toBeNull();
    expect(document.querySelector('[data-space-layout-bar]')).toBeNull();
  });
});

describe('a drag under way when the pane narrows', () => {
  it('ends with the arranging: moving on starts none again, and nothing is said to have moved', async () => {
    stubWide(true);
    dash();
    const end = await slot();
    fireEvent.click(await within(end).findByRole('button', { name: 'Edit Layout' }));
    const grip = await screen.findByRole('button', { name: 'Drag Recently Changed' });
    const piece = grip.closest<HTMLElement>('[data-space-widget]')!;
    const at = (type: string, y: number) =>
      new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, clientX: 5, clientY: y });
    const frame = () => act(() => new Promise<void>((done) => requestAnimationFrame(() => done())));
    fireEvent(grip, at('pointerdown', 5));
    expect(piece.dataset.dragging).toBe('');
    act(() => observers.forEach((o) => o(500)));
    await waitFor(() => expect(within(end).queryByRole('button', { name: 'Done' })).toBeNull());
    expect(piece.dataset.dragging).toBeUndefined();
    // The pane widens again with the button still held: nothing is being arranged.
    act(() => observers.forEach((o) => o(1200)));
    fireEvent(window, at('pointermove', 400));
    await frame();
    await frame();
    expect(within(end).queryByRole('button', { name: 'Done' })).toBeNull();
    fireEvent(window, at('pointerup', 400));
    expect(screen.queryByText(/moved to place/)).toBeNull();
  });
});

describe('Edit Layout below lg', () => {
  it('keeps its bar over the widgets, the tab bar’s end left empty', async () => {
    stubWide(false);
    dash();
    const end = await slot();
    const edit = await screen.findByRole('button', { name: 'Edit Layout' });
    expect(end.contains(edit)).toBe(false);
    expect(edit.closest('[data-space-dash] [data-space-layout-bar]')).toBeTruthy();
    expect(end.childElementCount).toBe(0);
  });
});

describe('LayoutBar in its own row', () => {
  it('says the full hint, and gives focus to the first arranging control and back', async () => {
    const props = {
      isDefault: false,
      hint: 'Drag a widget by its grip. Escape leaves without saving.',
      onStart: vi.fn(),
      onReset: vi.fn(),
      onAdd: vi.fn(),
      onCancel: vi.fn(),
      onDone: vi.fn(),
      className: 'flex',
      marker: 'data-home-layout-bar',
    };
    const view = render(<LayoutBar {...props} editing={false} />);
    const edit = screen.getByRole('button', { name: 'Edit Layout' });
    fireEvent.click(edit);
    expect(props.onStart).toHaveBeenCalled();
    edit.blur();
    view.rerender(<LayoutBar {...props} editing />);
    expect(screen.getByText(props.hint)).toBeTruthy();
    // Reset can put the default back, so it is first.
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Reset' })),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(props.onReset).toHaveBeenCalled();
    // Done pressed and gone: Edit Layout takes focus back.
    screen.getByRole('button', { name: 'Done' }).focus();
    view.rerender(<LayoutBar {...props} editing={false} />);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Edit Layout' }));
    // Focus somewhere else on the page stays where it is.
    view.rerender(<LayoutBar {...props} editing={true} />);
    const outside = document.createElement('button');
    document.body.append(outside);
    outside.focus();
    view.rerender(<LayoutBar {...props} editing={false} />);
    expect(document.activeElement).toBe(outside);
    outside.remove();
  });
});
