// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HelpClientProvider } from '../client';
import { CLIENT } from '../test/fixture';
import { AppSwitch } from './AppSwitch';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock('next/navigation', () => ({ usePathname: () => '/' }));

// liveworkspace/docs/specs/017-help/blueprints/help-centre.md "The app switch": on a phone its menu is a bottom sheet
// under the shared grab handle (Work Tracker 2244).
describe('AppSwitch as a phone’s sheet', () => {
  let host: HTMLElement;
  let root: Root;
  beforeEach(() => {
    vi.useFakeTimers();
    host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
    act(() =>
      root.render(
        <HelpClientProvider value={{ ...CLIENT, facts: { ...CLIENT.facts, scope: 'livediagram' } }}>
          <AppSwitch />
        </HelpClientProvider>,
      ),
    );
    act(() => host.querySelector('button')!.click());
  });
  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    vi.useRealTimers();
  });

  const menu = () => host.querySelector<HTMLElement>('[role="menu"]');
  const dragBar = (dy: number) => {
    const bar = host.querySelector('[data-sheet-handle]')!;
    const send = (type: string, clientY: number) =>
      act(() => {
        bar.dispatchEvent(new PointerEvent(type, { bubbles: true, clientY, pointerId: 1 }));
      });
    send('pointerdown', 300);
    send('pointermove', 300 + dy);
    send('pointerup', 300 + dy);
    act(() => {
      vi.advanceTimersByTime(600);
    });
  };

  it('closes dragged down by its handle, its button focused again', () => {
    dragBar(200);
    expect(menu()).toBeNull();
    expect(document.activeElement).toBe(host.querySelector('button'));
  });

  it('stays open after a short drag or a drag up', () => {
    dragBar(5);
    dragBar(-200);
    expect(menu()).not.toBeNull();
  });

  it('keeps the handle out of the rows, which scroll under it', () => {
    expect(menu()!.querySelector('[data-sheet-handle]')).toBeNull();
    expect(menu()!.className).toContain('overflow-y-auto');
  });
});
