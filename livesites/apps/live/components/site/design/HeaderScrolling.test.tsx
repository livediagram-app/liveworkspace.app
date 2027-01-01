// @vitest-environment jsdom
// A header's When Scrolling (docs/specs/004-interface-design/site-editor.md "Right panel").
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { NodeProps } from '@livesites/design/site';
import { blankSite } from '@livesites/templates/site';
import type { PropEditor } from '../SiteDesignPanel';

const preview = { open: vi.fn(), disabled: false, empty: false };
vi.mock('../preview/PreviewButton', () => ({ usePreview: () => preview }));
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
const { HeaderScrolling } = await import('./HeaderScrolling');

const set = vi.fn();
const draw = (props: NodeProps) =>
  render(
    <HeaderScrolling
      editor={
        {
          node: { id: 'h', type: 'section', props },
          props,
          bp: 'desktop',
          overridden: new Set(),
          set,
          site: blankSite('Shop'),
        } as unknown as PropEditor
      }
    />,
  );
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  preview.disabled = false;
});

describe('HeaderScrolling', () => {
  it('shows which it does and turns it on', () => {
    draw({});
    expect(screen.getByRole('radio', { name: 'Scrolls Away' }).ariaChecked).toBe('true');
    expect(screen.getByText(/^Leaves with the page/)).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: 'Stays in View' }));
    expect(set).toHaveBeenCalledWith({ sticky: true });
  });

  it('turns it off, and opens Preview to see it', () => {
    draw({ sticky: true });
    expect(screen.getByText(/^Slims as visitors scroll/)).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: 'Scrolls Away' }));
    expect(set).toHaveBeenCalledWith({ sticky: undefined });
    fireEvent.click(screen.getByRole('button', { name: 'See It in Preview' }));
    expect(preview.open).toHaveBeenCalled();
  });

  it('greys See It in Preview where there is nothing to preview', () => {
    preview.disabled = true;
    draw({ sticky: true });
    const see = screen.getByRole('button', { name: 'See It in Preview' });
    expect(see.getAttribute('aria-disabled')).toBe('true');
  });
});
