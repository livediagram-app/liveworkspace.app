// The first load's fan-in (one-explorer.md "The first load fans in", Work Tracker 1830): the first view the Explorer
// opens on is marked `data-fan-in` as its content first draws, once a page session, never again; reduced motion marks
// nothing.
import { act, cleanup, render } from '@testing-library/react';
import { StrictMode, useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DASHBOARD_FAN,
  FAN_IN_ATTR,
  FAN_IN_MS,
  fanIndex,
  noteExplorerView,
  resetFirstLoadForTests,
  useEndFanInOnChange,
  useFirstLoadFanIn,
} from './first-load';

function View({ ready, id = 'view' }: { ready: boolean; id?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useFirstLoadFanIn(ref, ready);
  return <div ref={ref} data-testid={id} />;
}

const fanning = (id = 'view') =>
  document.querySelector(`[data-testid="${id}"]`)!.hasAttribute(FAN_IN_ATTR);

beforeEach(() => {
  resetFirstLoadForTests();
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  document.documentElement.classList.remove('reduce-motion');
});

describe('useFirstLoadFanIn', () => {
  it('marks the view as its content first draws, then takes the mark off once the cascade has landed', () => {
    const { rerender } = render(<View ready={false} />);
    // Its loading placeholders never fan in.
    expect(fanning()).toBe(false);
    rerender(<View ready />);
    expect(fanning()).toBe(true);
    act(() => {
      vi.advanceTimersByTime(FAN_IN_MS);
    });
    expect(fanning()).toBe(false);
  });

  it('plays once a page session: a list read again, a view mounted later, all show at once', () => {
    const { rerender, unmount } = render(<View ready />);
    act(() => {
      vi.advanceTimersByTime(FAN_IN_MS);
    });
    // The same list read again (loading, then drawn).
    rerender(<View ready={false} />);
    rerender(<View ready />);
    expect(fanning()).toBe(false);
    unmount();
    // Another view (a folder opened, a tab switched, the Explorer opened again from an item).
    render(<View ready id="later" />);
    expect(fanning('later')).toBe(false);
  });

  it('still marks the view under Strict Mode, which runs each effect twice', () => {
    render(
      <StrictMode>
        <View ready />
      </StrictMode>,
    );
    expect(fanning()).toBe(true);
    act(() => {
      vi.advanceTimersByTime(FAN_IN_MS);
    });
    expect(fanning()).toBe(false);
  });

  it('is used up by a move to another view before the first list arrives', () => {
    noteExplorerView('/explorer/all');
    noteExplorerView('/explorer/all');
    const { rerender } = render(<View ready={false} />);
    noteExplorerView('/explorer/folder?id=f1');
    rerender(<View ready />);
    expect(fanning()).toBe(false);
  });

  it('keeps it for the view it opened on, however often that view draws', () => {
    noteExplorerView('/explorer');
    noteExplorerView('/explorer');
    render(<View ready />);
    expect(fanning()).toBe(true);
  });

  it('marks nothing under reduced motion, and the fan-in is used up', () => {
    document.documentElement.classList.add('reduce-motion');
    const { unmount } = render(<View ready />);
    expect(fanning()).toBe(false);
    unmount();
    document.documentElement.classList.remove('reduce-motion');
    render(<View ready id="after" />);
    expect(fanning('after')).toBe(false);
  });

  it('takes the mark off a view that leaves before it lands', () => {
    const { container, unmount } = render(<View ready />);
    const el = container.firstElementChild!;
    unmount();
    expect(el.hasAttribute(FAN_IN_ATTR)).toBe(false);
  });
});

// A list whose layout, sort or filter is `look`: the same view drawn another way.
function List({ look }: { look: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useFirstLoadFanIn(ref, true);
  useEndFanInOnChange(look);
  return <div ref={ref} data-testid="list" data-look={look} />;
}

describe('useEndFanInOnChange', () => {
  it('drops the mark when the same view’s list is drawn another way within the cascade’s window', () => {
    const { rerender } = render(<List look="card" />);
    expect(fanning('list')).toBe(true);
    // A layout switch, a sort or a filter about 200 ms after the first draw.
    act(() => {
      vi.advanceTimersByTime(200);
    });
    rerender(<List look="list" />);
    expect(fanning('list')).toBe(false);
    // And nothing marks it again later.
    rerender(<List look="details" />);
    act(() => {
      vi.advanceTimersByTime(FAN_IN_MS);
    });
    expect(fanning('list')).toBe(false);
  });

  it('keeps the mark while the look stays the same, also under Strict Mode', () => {
    const { rerender } = render(
      <StrictMode>
        <List look="card" />
      </StrictMode>,
    );
    rerender(
      <StrictMode>
        <List look="card" />
      </StrictMode>,
    );
    expect(fanning('list')).toBe(true);
  });

  it('uses the fan-in up when the look changes before the list first draws', () => {
    function Late({ look, ready }: { look: string; ready: boolean }) {
      const ref = useRef<HTMLDivElement>(null);
      useFirstLoadFanIn(ref, ready);
      useEndFanInOnChange(look);
      return <div ref={ref} data-testid="late" />;
    }
    const { rerender } = render(<Late look="card" ready={false} />);
    rerender(<Late look="list" ready={false} />);
    rerender(<Late look="list" ready />);
    expect(fanning('late')).toBe(false);
  });
});

describe('the fan’s places', () => {
  it('sets a piece’s index and a Dashboard’s 25 ms beat', () => {
    expect(fanIndex(3)).toEqual({ '--stagger-i': 3 });
    expect(DASHBOARD_FAN).toEqual({ '--motion-cascade-step': '25ms' });
  });
});
