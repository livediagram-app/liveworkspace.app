// Home's columns follow its pane's width (liveworkspace/docs/specs/004-index/one-explorer.md "Home"), measured again
// when the dashboard comes back after Home had nothing to show.
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeIndex, makeItem } from '../../test/fakeClient';
import { pressWhenReady } from '../../test/press-when-ready';
import { Explorer, type ExplorerProps } from '../Explorer';

// The pane's width decides the layout; jsdom has none, so every box answers a laptop's.
beforeEach(() => {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
    width: 1366,
    height: 900,
    top: 0,
    left: 0,
    right: 1366,
    bottom: 900,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
});

const section = (id: string) => document.querySelector(`[data-home-section="${id}"]`);

describe('the pane’s width', () => {
  it('is measured again when the dashboard comes back after Home had nothing to show', async () => {
    // As a browser reports it: an element's own width while it is on the page, none once it is gone.
    const watching = new Set<() => void>();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        els = new Set<Element>();
        cb: (entries: { contentRect: { width: number } }[]) => void;
        constructor(cb: (entries: { contentRect: { width: number } }[]) => void) {
          this.cb = cb;
        }
        tell = () =>
          this.els.forEach((el) =>
            this.cb([{ contentRect: { width: el.isConnected ? 1366 : 0 } }]),
          );
        observe(el: Element) {
          this.els.add(el);
          watching.add(this.tell);
        }
        unobserve(el: Element) {
          this.els.delete(el);
        }
        disconnect() {
          this.els.clear();
        }
      },
    );
    const layoutTold = () => act(() => watching.forEach((tell) => tell()));
    const index = createFakeIndex({
      items: [1, 2, 3].map((n) => makeItem(n, { lastOpenedAt: Date.now() - n * 60_000 })),
    });
    const props: ExplorerProps = {
      app: 'liveplanner',
      client: index.client,
      view: { kind: 'home' },
      onNavigate: vi.fn(),
      itemHref: (i) => `/p/${i.id}`,
      onCreate: vi.fn(),
      viewerId: 'user_me',
      heroHidden: true,
    };
    render(<Explorer {...props} inApp={false} />);
    await waitFor(() => expect(section('continue')).toBeTruthy());
    expect(screen.getByRole('button', { name: 'Edit Layout' })).toBeTruthy();
    // An app they have nothing in, then every app again.
    const pick = async (app: RegExp) => {
      if (!screen.queryByRole('checkbox', { name: app }))
        fireEvent.click(screen.getByRole('button', { name: /^Which apps:/ }));
      fireEvent.click(await screen.findByRole('checkbox', { name: app }));
    };
    await pick(/livedesign/);
    await waitFor(() => expect(document.querySelector('[data-home-nothing]')).toBeTruthy());
    layoutTold();
    await pick(/livedesign/);
    await waitFor(() => expect(section('continue')).toBeTruthy());
    layoutTold();
    // Two columns, as before: one column has no Edit Layout.
    expect(screen.getByRole('button', { name: 'Edit Layout' })).toBeTruthy();
  });

  it('ends a drag under way as it narrows to one column, and says nothing moved', async () => {
    const observers: ((width: number) => void)[] = [];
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
    render(
      <Explorer
        app="liveplanner"
        client={createFakeIndex({ items: [makeItem(1, { lastOpenedAt: Date.now() })] }).client}
        view={{ kind: 'home' }}
        onNavigate={vi.fn()}
        itemHref={(i) => `/p/${i.id}`}
        onCreate={vi.fn()}
        viewerId="user_me"
        heroHidden
      />,
    );
    await pressWhenReady('Edit Layout');
    const at = (type: string) =>
      new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, clientX: 5, clientY: 5 });
    fireEvent(await screen.findByRole('button', { name: 'Drag Inbox' }), at('pointerdown'));
    const piece = document.querySelector<HTMLElement>('[data-dragging]')!;
    expect(piece).toBeTruthy();
    act(() => observers.forEach((o) => o(800)));
    expect(piece.dataset.dragging).toBeUndefined();
    fireEvent(window, at('pointerup'));
    expect(screen.queryByText(/moved to place/)).toBeNull();
  });
});
