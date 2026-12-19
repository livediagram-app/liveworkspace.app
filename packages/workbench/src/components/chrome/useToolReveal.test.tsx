// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { TOOL_REVEAL_MAX_MS, toolViewLoading, useToolReveal } from './useToolReveal';

// liveworkspace/docs/specs/004-index/footer-tools-menu.md "Opens at its final size" (Work Tracker 1959): Tools opened
// straight at a tool stays out of sight until the tool's body has drawn, so it never shows a skeleton and then shrinks.

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

type Body = 'busy' | 'empty-slot' | 'drawn' | 'field';

function Host({ open, view, body }: { open: boolean; view: string | null; body: Body }) {
  const [node, setNode] = useState<HTMLDivElement | null>(null);
  const held = useToolReveal(open, view, node);
  if (!open) return null;
  return (
    <div ref={setNode} data-held={held ? '' : undefined}>
      <button type="button" data-dialog-hero-back="">
        Back
      </button>
      {view ? (
        <div data-tools-view={view}>
          {body === 'busy' ? <div aria-busy="true">Loading</div> : null}
          {body === 'empty-slot' ? <div data-tool-view-slot={view} /> : null}
          {body === 'field' ? (
            <input aria-label="Find" defaultValue="pay" data-tool-initial-focus="" />
          ) : null}
          {body === 'drawn' ? (
            <div data-tool-view-slot={view}>
              <p>Layers body</p>
            </div>
          ) : null}
        </div>
      ) : (
        <p>The list</p>
      )}
    </div>
  );
}

const held = () => document.querySelector('[data-held]') !== null;

describe('useToolReveal', () => {
  it('opens a tool whose body is already in at once, holding nothing', () => {
    const { rerender } = render(<Host open={false} view="layers" body="drawn" />);
    rerender(<Host open view="layers" body="drawn" />);
    expect(screen.getByText('Layers body')).toBeTruthy();
    expect(held()).toBe(false);
  });

  it('holds a tool opened straight at while its skeleton shows, and shows it once the body is drawn', async () => {
    const { rerender } = render(<Host open={false} view="layers" body="busy" />);
    rerender(<Host open view="layers" body="busy" />);
    expect(held()).toBe(true);
    rerender(<Host open view="layers" body="drawn" />);
    await act(async () => {});
    expect(held()).toBe(false);
    // Shown after the hold: focus on the band's back button.
    expect(document.activeElement?.textContent).toBe('Back');
  });

  it('puts focus, with its text selected, on the control the tool marked as its first once shown', async () => {
    const { rerender } = render(<Host open={false} view="find" body="busy" />);
    rerender(<Host open view="find" body="busy" />);
    expect(held()).toBe(true);
    rerender(<Host open view="find" body="field" />);
    await act(async () => {});
    const field = screen.getByRole<HTMLInputElement>('textbox', { name: 'Find' });
    expect(document.activeElement).toBe(field);
    expect([field.selectionStart, field.selectionEnd]).toEqual([0, 3]);
  });

  it('holds while an editor-drawn view’s slot is still empty', async () => {
    const { rerender } = render(<Host open={false} view="tidy-up" body="empty-slot" />);
    rerender(<Host open view="tidy-up" body="empty-slot" />);
    expect(held()).toBe(true);
    rerender(<Host open view="tidy-up" body="drawn" />);
    await act(async () => {});
    expect(held()).toBe(false);
  });

  it('shows the skeleton after the longest wait (a slow network)', () => {
    vi.useFakeTimers();
    const { rerender } = render(<Host open={false} view="layers" body="busy" />);
    rerender(<Host open view="layers" body="busy" />);
    expect(held()).toBe(true);
    act(() => {
      vi.advanceTimersByTime(TOOL_REVEAL_MAX_MS - 1);
    });
    expect(held()).toBe(true);
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(held()).toBe(false);
    expect(screen.getByText('Loading')).toBeTruthy();
  });

  it('never holds Tools opened on its list', () => {
    const { rerender } = render(<Host open={false} view={null} body="busy" />);
    rerender(<Host open view={null} body="busy" />);
    expect(screen.getByText('The list')).toBeTruthy();
    expect(held()).toBe(false);
    expect(TOOL_REVEAL_MAX_MS).toBeLessThanOrEqual(600);
  });

  it('reads a view as loading by its skeleton or its empty slot, not by anything outside it', () => {
    const root = document.createElement('div');
    root.innerHTML = '<div aria-busy="true"></div><div data-tools-view="x"><p>Body</p></div>';
    expect(toolViewLoading(root)).toBe(false);
    root.innerHTML = '<div data-tools-view="x"><div data-tool-view-slot="x"></div></div>';
    expect(toolViewLoading(root)).toBe(true);
  });
});
