// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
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
        categories={[{ id: 'a', label: 'A', icon: null, items: ['x'] }]}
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
