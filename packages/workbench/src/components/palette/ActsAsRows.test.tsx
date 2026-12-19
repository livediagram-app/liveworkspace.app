// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ActsAsRows } from './ActsAsRows';
import { PaletteCategoryRail } from './PaletteCategoryRail';

afterEach(cleanup);

// livediagram/docs/specs/004-interface-design/iconography.md "Acts as a shape".
describe('ActsAsRows', () => {
  it('is a Shape switch with its hint, flipping either way', () => {
    const onSetShape = vi.fn();
    render(<ActsAsRows shape={false} onSetShape={onSetShape} />);
    const sw = screen.getByRole('switch', { name: 'Shape' });
    expect(sw.getAttribute('aria-checked')).toBe('false');
    expect(sw.getAttribute('aria-describedby')).toBe(
      screen.getByText('Edge to edge, takes fill').id,
    );
    fireEvent.click(sw);
    expect(onSetShape).toHaveBeenCalledWith(true);
    expect(screen.queryByRole('switch', { name: 'Container' })).toBeNull();
  });

  // livediagram/docs/specs/009-elements/container-shapes.md "Choosing it".
  it('puts Container under Shape, each with its own hint', () => {
    const onSetContainer = vi.fn();
    render(
      <ActsAsRows
        shape={true}
        onSetShape={vi.fn()}
        container={true}
        onSetContainer={onSetContainer}
      />,
    );
    const [first, second] = screen.getAllByRole('switch');
    expect(first!.getAttribute('aria-label')).toBe('Shape');
    expect(second!.getAttribute('aria-label')).toBe('Container');
    expect(second!.getAttribute('aria-checked')).toBe('true');
    expect(second!.getAttribute('aria-describedby')).toBe(
      screen.getByText('Holds what sits inside').id,
    );
    fireEvent.click(second!);
    expect(onSetContainer).toHaveBeenCalledWith(false);
  });

  it('shows Container alone for a closed shape that is no icon', () => {
    render(<ActsAsRows container={false} onSetContainer={vi.fn()} />);
    expect(screen.getAllByRole('switch')).toHaveLength(1);
    expect(screen.queryByRole('switch', { name: 'Shape' })).toBeNull();
  });
});

describe('PaletteCategoryRail items footer', () => {
  it('sits at the bottom of the right pane, under the entries, leaving the rail alone', () => {
    render(
      <PaletteCategoryRail
        categories={[
          { id: 'a', label: 'A', icon: null, items: ['x'] },
          { id: 'b', label: 'B', icon: null, items: ['y'] },
        ]}
        openId={null}
        onOpen={vi.fn()}
        renderItems={(items) => <p>{items.join()}</p>}
        query=""
        onQueryChange={vi.fn()}
        matches={null}
        search={{
          placeholder: 'Search…',
          ariaLabel: 's',
          clearAriaLabel: 'c',
          clearDescription: 'd',
        }}
        things="things"
        loading={false}
        loadingMessage=""
        itemsFooter={<div data-testid="footer" />}
      />,
    );
    const footer = screen.getByTestId('footer');
    const rail = screen.getByRole('navigation', { name: 'things groups' });
    expect(rail.contains(footer)).toBe(false);
    // The footer follows the scrolling entries inside the right pane.
    const pane = footer.parentElement!;
    expect(pane.contains(screen.getByText('x'))).toBe(true);
    expect(pane.lastElementChild).toBe(footer);
  });
});

// canvas-and-palette.md "Icons category": while a search is typed, the rail lists the results' groups as jump links.
describe('PaletteCategoryRail during a search', () => {
  const rail = (over: { matches: string[] | null; groups?: boolean }) =>
    render(
      <PaletteCategoryRail
        categories={[
          { id: 'chat', label: 'Chat', icon: null, items: ['slack'] },
          { id: 'docs', label: 'Docs', icon: null, items: ['notion', 'confluence'] },
        ]}
        openId={null}
        onOpen={vi.fn()}
        renderItems={(items) => (
          <>
            <section data-result-group="icons">{items[0]}</section>
            <section data-result-group="tech">{items.slice(1).join()}</section>
          </>
        )}
        query={over.matches ? 'cloud' : ''}
        onQueryChange={vi.fn()}
        matches={over.matches}
        search={{
          placeholder: 'Search…',
          ariaLabel: 's',
          clearAriaLabel: 'c',
          clearDescription: 'd',
        }}
        things="things"
        loading={false}
        loadingMessage=""
        matchGroups={
          over.groups === false
            ? undefined
            : (m) => [
                { id: 'icons', label: 'Icons', count: 1 },
                { id: 'tech', label: 'Tech', count: m.length - 1 },
                { id: 'gone', label: 'Gone', count: 1 },
              ]
        }
      />,
    );
  const names = () =>
    Array.from(
      screen.getByRole('navigation', { name: 'things groups' }).querySelectorAll('button'),
    ).map((b) => b.textContent);

  it("lists the results' groups, not the side's own, and jumps to one without clearing the search", () => {
    rail({ matches: ['cloud', 'aws-s3', 'r2'] });
    expect(names()).toEqual(['Icons1', 'Tech2', 'Gone1']);
    const pane = screen.getByText('aws-s3,r2').closest('[class*="overflow-y-auto"]') as HTMLElement;
    const at = (el: Element, top: number) =>
      vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({ top } as DOMRect);
    at(pane, 100);
    at(screen.getByText('aws-s3,r2'), 340);
    fireEvent.click(screen.getByRole('button', { name: /^Tech/ }));
    expect(pane.scrollTop).toBe(240);
    // A group the results do not hold moves nothing.
    fireEvent.click(screen.getByRole('button', { name: /^Gone/ }));
    expect(pane.scrollTop).toBe(240);
  });

  it("keeps the side's own groups with no search, no hits, or no labelled groups", () => {
    rail({ matches: null });
    expect(names()).toEqual(['Chat1', 'Docs2']);
    cleanup();
    rail({ matches: [] });
    expect(names()).toEqual(['Chat1', 'Docs2']);
    cleanup();
    rail({ matches: ['cloud'], groups: false });
    expect(names()).toEqual(['Chat1', 'Docs2']);
  });
});

// canvas-and-palette.md "Shapes category": a browse of one group (a Shapes side) has nothing to pick between.
describe('PaletteCategoryRail with one group', () => {
  const one = (categories: { id: string; label: string; icon: null; items: string[] }[]) =>
    render(
      <PaletteCategoryRail
        categories={categories}
        openId={null}
        onOpen={vi.fn()}
        renderItems={(items) => <p>{items.join()}</p>}
        query=""
        onQueryChange={vi.fn()}
        matches={null}
        search={{
          placeholder: 'Search…',
          ariaLabel: 's',
          clearAriaLabel: 'c',
          clearDescription: 'd',
        }}
        things="shapes"
        loading={false}
        loadingMessage="Loading…"
      />,
    );

  it('shows its entries the full width, under their heading, with no rail', () => {
    one([{ id: 'basic', label: 'Basic', icon: null, items: ['square', 'circle'] }]);
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(screen.getByText('square,circle')).toBeTruthy();
    expect(screen.getByText('Basic')).toBeTruthy();
  });

  it('hugs its entries between a floor and the cap, easing to each new height unless motion is reduced', () => {
    // The entries' height as the layout would measure it, and the observer that reports each change.
    let height = 130;
    const seen: (() => void)[] = [];
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(() => height);
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: () => void) {
          seen.push(cb);
        }
        observe() {}
        disconnect() {}
      },
    );
    try {
      const { container } = one([
        { id: 'basic', label: 'Basic', icon: null, items: ['square', 'circle'] },
      ]);
      const pane = container.querySelector<HTMLElement>('[data-rail-pane="fit"]')!;
      expect(pane.style.height).toBe('130px');
      // Capped at the catalogue's height and floored, by CSS; the height eases, and holds still with reduced motion.
      for (const c of [
        'max-h-[min(272px,calc(100dvh-20rem))]',
        'min-h-[120px]',
        'transition-[height]',
        'motion-reduce:transition-none',
      ])
        expect(pane.className).toContain(c);
      // A side with more shapes (or a search) grows it.
      height = 210;
      act(() => seen.forEach((cb) => cb()));
      expect(pane.style.height).toBe('210px');
    } finally {
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    }
  });

  it('keeps the rail and its height while a catalogue has no groups yet (its chunk in flight)', () => {
    const { container } = one([]);
    expect(container.querySelector('[data-rail-pane="fixed"]')).not.toBeNull();
    expect(screen.getByRole('navigation', { name: 'shapes groups' })).toBeTruthy();
    expect(container.querySelector('[class*="h-[min(360px"]')).not.toBeNull();
  });
});
